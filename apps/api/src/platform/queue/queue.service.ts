import { AsyncLocalStorage } from "node:async_hooks";
import { Logger, type BeforeApplicationShutdown, type OnApplicationShutdown } from "@nestjs/common";
import {
  QUEUE_NAME_VALUES,
  QUEUE_PAYLOAD_SCHEMAS,
  deadLetterOf,
  type CorrelationId,
  type DeadLetterQueueName,
  type JobId,
  type QueueName,
  type QueuePayloads,
  type Tx as ContractTx,
  type m1,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import type pg from "pg";
import { PgBoss, fromDrizzle, type JobResult, type JobWithMetadata } from "pg-boss";
import { createDatabasePool } from "../db/database.pool.js";
import { DatabaseService, type Tx } from "../db/database.service.js";
import { NonRetryableJobError, PlatformError } from "../errors/platform.error.js";
import {
  pollSeconds,
  queueSchema,
  queueTimers,
  readQueueProfile,
  type QueueProfile,
} from "./queue-profile.js";
import { deadLetterRetries, queueRegistry } from "./queue-registry.js";
import {
  PeriodicQueue,
  assertPeriodicActor,
  isPeriodicQueue,
  periodicJobId,
} from "./periodic-queue.js";
import { requestQueueNudge } from "./queue-nudge.client.js";

const logger = new Logger("QueueService");

type Handler<Q extends QueueName> = (job: m1.JobContext<Q>) => Promise<void>;
type DeadLetterHandler<Q extends QueueName> = (job: m1.DeadLetterContext<Q>) => Promise<void>;
type WorkerName = QueueName | DeadLetterQueueName;

export const queueCorrelation = new AsyncLocalStorage<CorrelationId>();

// A code or error name only: messages can carry payload values or URLs (LOG-05).
function failureCode(error: unknown): string {
  if (error instanceof PlatformError) return error.code;
  return error instanceof Error ? error.name : "unknown";
}

function readPayload<Q extends QueueName>(queue: Q, payload: unknown): QueuePayloads[Q] {
  if (!QUEUE_NAME_VALUES.includes(queue)) {
    throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Unknown queue");
  }
  const parsed = QUEUE_PAYLOAD_SCHEMAS[queue].safeParse(payload);
  if (!parsed.success) {
    throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid job payload");
  }
  return parsed.data as QueuePayloads[Q];
}

export class QueueService
  implements m1.QueueService, BeforeApplicationShutdown, OnApplicationShutdown
{
  private pool?: pg.Pool;
  private boss?: PgBoss;
  private readonly registrations = new Map<
    WorkerName,
    (boss: PgBoss, profile: QueueProfile) => Promise<string>
  >();
  private readonly workerIds = new Map<WorkerName, string>();
  private readonly periodic = new PeriodicQueue();
  private readonly payloadProviders = new Map<
    m1.PeriodicQueueName,
    m1.PeriodicPayloadProvider<m1.PeriodicQueueName>
  >();

  private running = false;

  constructor(private readonly runtime: "api" | "worker") {}

  /** True between a successful start() and stop(); read by readiness (ADR-009 rules 13-14). */
  get isRunning(): boolean {
    return this.running;
  }

  static async provision(pool: pg.Pool, runTimeoutMinutes: number): Promise<void> {
    const boss = QueueService.createBoss(pool, "standard", "migrate");
    try {
      await boss.start();
      const existing = new Map((await boss.getQueues()).map((queue) => [queue.name, queue]));
      for (const definition of queueRegistry(runTimeoutMinutes)) {
        const deadLetterOptions = {
          ...deadLetterRetries(definition.name),
          deleteAfterSeconds: definition.deleteAfterSeconds,
        };
        if (existing.has(definition.deadLetter)) {
          await boss.updateQueue(definition.deadLetter, deadLetterOptions);
        } else {
          await boss.createQueue(definition.deadLetter, deadLetterOptions);
        }
        const options = {
          retryLimit: definition.retryLimit,
          retryDelay: definition.retryDelaySeconds,
          retryDelayMax: definition.retryDelayMaxSeconds,
          retryBackoff: definition.retryBackoff,
          expireInSeconds: definition.expireInSeconds,
          deleteAfterSeconds: definition.deleteAfterSeconds,
          ...(definition.heartbeatSeconds === undefined
            ? {}
            : { heartbeatSeconds: definition.heartbeatSeconds }),
          deadLetter: definition.deadLetter,
        };
        const installed = existing.get(definition.name);
        if (installed) {
          if (installed.policy !== definition.policy || installed.partition) {
            throw new Error(`Incompatible installed queue: ${definition.name}`);
          }
          await boss.updateQueue(definition.name, options);
        } else {
          await boss.createQueue(definition.name, {
            ...options,
            policy: definition.policy,
            partition: false,
          });
        }
      }
    } finally {
      await boss.stop();
    }
  }

  private static createBoss(
    pool: pg.Pool,
    profile: QueueProfile,
    runtime: "api" | "worker" | "migrate",
  ): PgBoss {
    const boss = new PgBoss({
      ...queueTimers(profile),
      db: { executeSql: (text, values) => pool.query(text, values) },
      schema: queueSchema,
      migrate: runtime === "migrate",
      createSchema: runtime === "migrate",
      supervise: runtime === "worker",
      schedule: false,
      useListenNotify: false,
      persistQueueStats: false,
      reindex: false,
    });
    boss.on("error", (error) =>
      logger.error({ event: "queue.pg_boss_error", code: failureCode(error) }),
    );
    return boss;
  }

  async start(connectionString = process.env.DATABASE_URL): Promise<void> {
    if (this.boss) throw new Error("Queue service already started");
    if (!connectionString) throw new Error("DATABASE_URL is required");
    const profile = readQueueProfile(connectionString);
    this.pool = createDatabasePool(this.runtime, connectionString, 5);
    const boss = QueueService.createBoss(this.pool, profile, this.runtime);
    this.boss = boss;
    try {
      await boss.start();
      if (this.runtime === "worker") {
        const names = new Set((await boss.getQueues()).map(({ name }) => name));
        const missing = QUEUE_NAME_VALUES.filter(
          (queue) => !names.has(queue) || !names.has(deadLetterOf(queue)),
        );
        if (missing.length)
          throw new Error(`Queue provisioning missing for ${missing.join(", ")}; run the migrator`);
        for (const [queue, register] of this.registrations) {
          this.workerIds.set(queue, await register(boss, profile));
        }
        this.periodic.start(profile, () => {
          for (const queue of this.workerIds.keys()) this.nudge(queue);
        });
      }
      this.running = true;
    } catch (error) {
      await this.stop();
      throw error;
    }
  }

  async sendInTx<Q extends QueueName>(
    tx: ContractTx,
    queue: Q,
    payload: QueuePayloads[Q],
    options: m1.SendOptions = {},
  ): Promise<JobId> {
    const data = readPayload(queue, payload);
    if (!this.boss) throw new Error("Queue service has not started");
    // C-006 exposes the brand. Only DatabaseService issues the Drizzle transaction carrying it.
    const id = await this.boss.send(queue, data, {
      db: fromDrizzle(tx as Tx, sql),
      ...(options.singletonKey === undefined ? {} : { singletonKey: options.singletonKey }),
      ...(options.startAfterSeconds === undefined ? {} : { startAfter: options.startAfterSeconds }),
    });
    if (!id) throw new Error(`No job was inserted for ${queue}`);
    const scheduled = DatabaseService.afterCommit(tx, queue, async () => {
      if (this.runtime === "worker") return this.nudge(queue);
      await requestQueueNudge(queue).catch(() =>
        logger.warn({ event: "queue.nudge_failed", queue }),
      );
    });
    if (!scheduled)
      logger.warn({ event: "queue.nudge_skipped", queue, reason: "use withTransaction" });
    return id as JobId;
  }

  register<Q extends QueueName>(queue: Q, handler: Handler<Q>): void {
    this.registerWorker(queue, queue, (job) =>
      handler({ id: job.id as JobId, queue, data: job.data, retryCount: job.retryCount }),
    );
  }

  onDeadLetter<Q extends QueueName>(queue: Q, handler: DeadLetterHandler<Q>): void {
    this.registerWorker(deadLetterOf(queue), queue, (job) => {
      // pg-boss records the source on every job it dead-letters; one sent by hand has none.
      if (!job.sourceId) {
        throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Dead letter has no source");
      }
      return handler({
        id: job.id as JobId,
        queue,
        data: job.data,
        retryCount: job.retryCount,
        sourceJobId: job.sourceId as JobId,
      });
    });
  }

  async deleteJob(queue: QueueName, id: JobId): Promise<void> {
    if (this.runtime !== "worker") throw new Error("Only the worker deletes jobs");
    if (!this.boss) throw new Error("Queue service has not started");
    await this.boss.deleteJob(queue, id);
    // Deleting a failed job can release a waiting job on the same key.
    this.nudge(queue);
  }

  private registerWorker<Q extends QueueName>(
    name: WorkerName,
    queue: Q,
    run: (job: JobWithMetadata<unknown> & { data: QueuePayloads[Q] }) => Promise<void>,
  ): void {
    if (this.runtime !== "worker") throw new Error("Only the worker registers job handlers");
    if (this.boss) throw new Error("Register job handlers before starting the queue service");
    if (!QUEUE_NAME_VALUES.includes(queue)) throw new Error("Unknown queue");
    if (this.registrations.has(name)) throw new Error(`Handler already registered for ${name}`);
    this.registrations.set(name, (boss, profile) =>
      boss.work(
        name,
        {
          batchSize: 1,
          perJobResults: true,
          includeMetadata: true,
          pollingIntervalSeconds: pollSeconds(queue, profile),
        },
        async (jobs) => {
          const results = await Promise.all(jobs.map((job) => this.handle(queue, run, job)));
          // A wake-up drains ready work one job at a time even with Neon's long idle backstop.
          this.nudge(name);
          return results;
        },
      ),
    );
  }

  providePeriodicPayloads<Q extends m1.PeriodicQueueName>(
    queue: Q,
    provider: m1.PeriodicPayloadProvider<Q>,
  ): void {
    if (this.runtime !== "worker" || this.boss) {
      throw new Error("Configure periodic payload providers before starting the worker");
    }
    if (this.payloadProviders.has(queue))
      throw new Error(`Payload provider already registered for ${queue}`);
    this.payloadProviders.set(queue, provider);
  }

  every<Q extends QueueName>(queue: Q, intervalSeconds: number, handler: Handler<Q>): void {
    if (!isPeriodicQueue(queue)) throw new Error("Queue is not declared periodic");
    if (
      !Number.isSafeInteger(intervalSeconds) ||
      intervalSeconds < 1 ||
      intervalSeconds * 1_000 > 2_147_483_647
    ) {
      throw new Error("Invalid periodic queue interval");
    }
    const provider = this.payloadProviders.get(queue);
    if (!provider) throw new Error(`No tenant-scoped payload provider for ${queue}`);
    this.register(queue, handler);
    this.periodic.register(queue, {
      intervalSeconds,
      enqueue: (scheduledAt, startId) => this.dispatch(queue, provider, scheduledAt, startId),
    });
  }

  /** One tenant's failure does not stop the others. The first failure is rethrown for a retry. */
  private async dispatch(
    queue: m1.PeriodicQueueName,
    provider: m1.PeriodicPayloadProvider<m1.PeriodicQueueName>,
    scheduledAt: Date,
    startId?: string,
  ): Promise<void> {
    const payloads = await provider(scheduledAt);
    const failures: unknown[] = [];
    for (const provided of payloads) {
      const boss = this.boss;
      if (!boss || this.periodic.isStopping) return;
      try {
        const payload = readPayload(queue, provided);
        assertPeriodicActor(queue, payload);
        const id = periodicJobId(queue, payload.orgId, scheduledAt, startId);
        await boss.send(queue, payload, { id });
      } catch (error) {
        failures.push(error);
      }
    }
    this.nudge(queue);
    if (failures.length) throw failures[0];
  }

  nudge(queue: WorkerName): void {
    const id = this.workerIds.get(queue);
    if (id) this.boss?.notifyWorker(id);
  }

  async findJobState(queue: QueueName, id: JobId) {
    if (!this.boss) throw new Error("Queue service has not started");
    const [job] = await this.boss.findJobs(queue, { id });
    return job?.state;
  }

  async listDeadLetterSources(queue: QueueName, limit: number) {
    if (!this.boss) throw new Error("Queue service has not started");
    const jobs = await this.boss.findJobs(deadLetterOf(queue), { limit });
    return jobs.map(({ sourceId }) => sourceId);
  }

  private async handle<Q extends QueueName>(
    queue: Q,
    run: (job: JobWithMetadata<unknown> & { data: QueuePayloads[Q] }) => Promise<void>,
    job: JobWithMetadata<unknown>,
  ): Promise<JobResult> {
    try {
      const data = readPayload(queue, job.data);
      // Business handlers re-authorize the actor and scope with permissions.forJob (JOB-10).
      await queueCorrelation.run(data.correlationId, () => run({ ...job, data }));
      return { id: job.id, status: "completed" };
    } catch (error) {
      const terminal = error instanceof NonRetryableJobError;
      const detail = { queue, id: job.id, code: failureCode(error) };
      if (terminal || job.retryCount >= job.retryLimit) {
        logger.warn({ event: "job.dead_lettered", ...detail });
      } else {
        logger.warn({ event: "job.failed", ...detail, retry: job.retryCount });
      }
      return {
        id: job.id,
        status: terminal ? "deadletter" : "failed",
        output: error instanceof PlatformError ? { code: error.code } : undefined,
      };
    }
  }

  // The worker stops claiming jobs as early as possible. The API keeps the queue until Nest has
  // closed HTTP intake, so a request in flight can still send (ADR-008 rule 6).
  async beforeApplicationShutdown(): Promise<void> {
    if (this.runtime === "worker") await this.stop();
  }

  async onApplicationShutdown(): Promise<void> {
    await this.stop();
  }

  async stop(): Promise<void> {
    this.running = false;
    // Not awaited yet: a slow provider must not delay the point where workers stop claiming jobs.
    const periodicStopped = this.periodic.stop();
    this.workerIds.clear();
    const boss = this.boss;
    const pool = this.pool;
    try {
      await Promise.all([periodicStopped, boss?.stop({ graceful: true, timeout: 30_000 })]);
    } finally {
      this.boss = undefined;
      this.pool = undefined;
      await pool?.end();
    }
  }
}
