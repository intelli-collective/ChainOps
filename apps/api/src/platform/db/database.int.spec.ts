import { execFile, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { QUEUE_PAYLOAD_SCHEMAS, type JobId } from "@chainops/contracts";
import { Controller, Get, Logger, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate as runMigrations } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import drizzleConfig from "../../../drizzle.config.js";
import { migrate } from "../../migrate.js";
import { ProcessGitHubEventHandler } from "../../modules/m1-pipeline/jobs/process-github-event.handler.js";
import { WorkerModule } from "../../worker.module.js";
import { createDatabasePool } from "./database.pool.js";
import { DatabaseService, type Tx } from "./database.service.js";
import { PlatformModule } from "../platform.module.js";
import { QueueService, queueCorrelation } from "../queue/queue.service.js";
import { NonRetryableJobError } from "../errors/platform.error.js";
import { assertDeliveredTwice } from "../../../test/support/queue/assert-delivered-twice.js";

// The worker's config requires a wallet key and the api refuses one (CFG-04): placeholder only.
const WORKER_KEY_PLACEHOLDER = Buffer.alloc(32, 1).toString("base64");

const exec = promisify(execFile);
const root = fileURLToPath(new URL("../../../../../", import.meta.url));
const api = join(root, "apps/api");
let container: StartedPostgreSqlContainer | undefined;
let admin: pg.Client;
let app: pg.Client;
let appUrl: string;
let migratorUrl: string;
let migrationRows: unknown[];
let rerunRows: unknown[];

beforeAll(async () => {
  const bootstrapPassword = randomBytes(24).toString("hex");
  container = await new PostgreSqlContainer("postgres:18-alpine")
    .withDatabase("chainops")
    .withPassword(bootstrapPassword)
    .start();
  admin = new pg.Client({ connectionString: container.getConnectionUri() });
  await admin.connect();

  const appPassword = randomBytes(24).toString("hex");
  const migratorPassword = randomBytes(24).toString("hex");
  // Hex comes from the local random generator. CREATE ROLE does not support bind parameters.
  await admin.query(`
    CREATE ROLE chainops_app LOGIN PASSWORD '${appPassword}';
    CREATE ROLE chainops_migrator LOGIN PASSWORD '${migratorPassword}';
    REVOKE CREATE, TEMPORARY ON DATABASE chainops FROM PUBLIC;
    GRANT CREATE ON DATABASE chainops TO chainops_migrator;
  `);

  const appConnection = new URL(container.getConnectionUri());
  appConnection.username = "chainops_app";
  appConnection.password = appPassword;
  appUrl = appConnection.href;

  const migratorConnection = new URL(container.getConnectionUri());
  migratorConnection.username = "chainops_migrator";
  migratorConnection.password = migratorPassword;
  migratorUrl = migratorConnection.href;

  app = new pg.Client({ connectionString: appUrl });
  await app.connect();

  const run = () =>
    exec("pnpm", ["db:migrate"], {
      cwd: root,
      env: { ...process.env, DATABASE_MIGRATOR_URL: migratorUrl },
    });
  const queryJournal = () =>
    admin.query("SELECT id, hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id");

  await run();
  migrationRows = (await queryJournal()).rows;
  await run();
  rerunRows = (await queryJournal()).rows;
});

afterAll(async () => {
  try {
    await Promise.all([app?.end(), admin?.end()]);
  } finally {
    await container?.stop();
  }
});

it("[#87 AC1] applies the five schemas and leaves the journal unchanged on rerun", async () => {
  const { rows } = await admin.query<{ name: string; owner: string }>(`
    SELECT nspname AS name, pg_get_userbyid(nspowner) AS owner
    FROM pg_namespace WHERE nspname IN ('platform', 'pipeline', 'governance', 'deploy', 'monitor')
    ORDER BY nspname
  `);
  expect(rows).toEqual(
    ["deploy", "governance", "monitor", "pipeline", "platform"].map((name) => ({
      name,
      owner: "chainops_migrator",
    })),
  );
  const expected = readMigrationFiles({ migrationsFolder: join(api, "db/migrations") });
  expect(migrationRows).toEqual(
    expected.map(({ hash, folderMillis }, index) => ({
      id: index + 1,
      hash,
      created_at: String(folderMillis),
    })),
  );
  expect(rerunRows).toEqual(migrationRows);
});

it("[#87 AC2] grants the app role DML on future tables and denies DDL", async () => {
  const migrator = new pg.Client({ connectionString: migratorUrl });
  await migrator.connect();
  try {
    await migrator.query("CREATE TABLE pipeline.grant_check (id integer PRIMARY KEY)");
    await app.query("INSERT INTO pipeline.grant_check VALUES (1)");
    await app.query("UPDATE pipeline.grant_check SET id = 2");
    expect((await app.query("SELECT id FROM pipeline.grant_check")).rows).toEqual([{ id: 2 }]);
    await app.query("DELETE FROM pipeline.grant_check WHERE id = 2");

    for (const statement of [
      "CREATE SCHEMA grant_check",
      "CREATE TABLE public.grant_check (id integer)",
      "CREATE TABLE pipeline.other_table (id integer)",
      "CREATE TEMP TABLE grant_check (id integer)",
      "ALTER TABLE pipeline.grant_check ADD COLUMN other integer",
      "TRUNCATE TABLE pipeline.grant_check",
      "DROP TABLE pipeline.grant_check",
    ]) {
      await expect(app.query(statement)).rejects.toMatchObject({ code: "42501" });
    }
    await expect(migrate(appUrl)).rejects.toThrow("must use chainops_migrator");
  } finally {
    await migrator.end();
  }
});

it("[DB-16] rolls back writes when a transaction fails", async () => {
  await admin.query(
    "SET ROLE chainops_migrator; CREATE TABLE pipeline.rollback_check (id integer); RESET ROLE",
  );
  vi.stubEnv("DATABASE_URL", appUrl);
  const database = new DatabaseService("worker");
  try {
    await database.connect();
    const failure = new Error("Roll back the test write");
    await expect(
      database.withTransaction(async (tx) => {
        await tx.execute(sql`INSERT INTO pipeline.rollback_check VALUES (3)`);
        throw failure;
      }),
    ).rejects.toBe(failure);
    expect((await database.db.execute(sql`SELECT id FROM pipeline.rollback_check`)).rows).toEqual(
      [],
    );
  } finally {
    vi.unstubAllEnvs();
    await database.onApplicationShutdown();
  }
});

it("[#87] generates and applies a new table on top of the current migrations", async () => {
  // Under node_modules so that the probe table file can resolve drizzle-orm.
  await mkdir(join(api, "node_modules/.cache"), { recursive: true });
  const directory = await mkdtemp(join(api, "node_modules/.cache/migration-probe-"));
  const pool = createDatabasePool("migrate", migratorUrl);
  try {
    const migrations = join(directory, "migrations");
    await cp(join(api, "db/migrations"), migrations, { recursive: true });
    if (!drizzleConfig.schema) throw new Error("Missing API Drizzle schema paths");
    await writeFile(
      join(directory, "probe.table.ts"),
      `import { integer, pgSchema } from "drizzle-orm/pg-core";
export const pipeline = pgSchema("pipeline");
export const probeRows = pipeline.table("probe_rows", { id: integer().primaryKey() });
`,
    );
    await writeFile(
      join(directory, "drizzle.config.json"),
      JSON.stringify({
        ...drizzleConfig,
        schema: [
          ...[drizzleConfig.schema].flat().map((path) => resolve(api, path)),
          "./probe.table.ts",
        ],
        out: "./migrations",
      }),
    );
    const { stdout } = await exec(
      join(api, "node_modules/.bin/drizzle-kit"),
      ["generate", "--config", "drizzle.config.json", "--name", "m1_probe"],
      { cwd: directory },
    );
    const file = (await readdir(migrations)).find((name) => name.endsWith("_m1_probe.sql"));
    if (!file) throw new Error(`Drizzle Kit generated no probe migration:\n${stdout}`);
    expect(await readFile(join(migrations, file), "utf8")).toMatch(
      /^\s*CREATE TABLE "pipeline"\."probe_rows" \(\s*"id" integer PRIMARY KEY NOT NULL\s*\);\s*$/,
    );

    await runMigrations(drizzle({ client: pool }), {
      migrationsFolder: migrations,
      migrationsSchema: "drizzle",
      migrationsTable: "__drizzle_migrations",
    });
    expect((await app.query("SELECT id FROM pipeline.probe_rows")).rows).toEqual([]);
  } finally {
    await pool.end();
    await rm(directory, { recursive: true, force: true });
  }
});

it.each([
  ["api", "30s"],
  ["worker", "5min"],
] as const)("[DB-46] sets the %s session timeouts", async (runtime, statementTimeout) => {
  const pool = createDatabasePool(runtime, appUrl);
  try {
    const { rows } = await pool.query(`
      SELECT current_setting('statement_timeout') AS statement,
             current_setting('idle_in_transaction_session_timeout') AS idle
    `);
    expect(rows).toEqual([{ statement: statementTimeout, idle: "1min" }]);
  } finally {
    await pool.end();
  }
});

function githubEventPayload() {
  return QUEUE_PAYLOAD_SCHEMAS["m1.process-github-event"].parse({
    v: 1,
    actor: { kind: "system", component: "m1.github-webhook" },
    orgId: randomUUID(),
    correlationId: randomUUID(),
    webhookDeliveryId: randomUUID(),
  });
}

it("[#99 AC1, AC2, AC4] commits a business write and job together, then handles as the app role", async () => {
  await admin.query(
    "SET ROLE chainops_migrator; CREATE TABLE pipeline.queue_probe (id uuid PRIMARY KEY); RESET ROLE",
  );
  vi.stubEnv("DATABASE_URL", appUrl);
  vi.stubEnv("DB_PROFILE", "standard");
  vi.stubEnv("CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS", "1");
  const producer = new QueueService("api");
  const worker = new QueueService("worker");
  const database = new DatabaseService("worker");
  const queue = "m1.process-github-event";
  const handle = async (job: Parameters<Parameters<QueueService["register"]>[1]>[0]) => {
    const payload = QUEUE_PAYLOAD_SCHEMAS[queue].parse(job.data);
    expect(queueCorrelation.getStore()).toBe(payload.correlationId);
    const result = await database.db.execute(sql`SELECT current_user`);
    expect(result.rows).toEqual([{ current_user: "chainops_app" }]);
    if (payload.webhookDeliveryId === refusal.webhookDeliveryId) {
      throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED");
    }
  };
  const refusal = githubEventPayload();
  worker.register(queue, handle);
  const failure = new Error("Intentional rollback");
  try {
    for (const statement of [
      "CREATE TABLE pgboss.no_ddl (id integer)",
      "TRUNCATE pgboss.queue",
      "SELECT pgboss.create_queue('probe.denied', '{}'::jsonb)",
    ]) {
      await expect(app.query(statement)).rejects.toMatchObject({ code: "42501" });
    }
    await producer.start();
    let rolledBackId: JobId | undefined;
    const rollbackPayload = githubEventPayload();
    await expect(
      database.withTransaction(async (tx) => {
        await tx.execute(
          sql`INSERT INTO pipeline.queue_probe VALUES (${rollbackPayload.webhookDeliveryId})`,
        );
        rolledBackId = await producer.sendInTx(tx, queue, rollbackPayload);
        throw failure;
      }),
    ).rejects.toBe(failure);
    if (!rolledBackId) throw new Error("The rollback test did not send a job");
    expect(await producer.findJobState(queue, rolledBackId)).toBeUndefined();
    expect((await app.query("SELECT id FROM pipeline.queue_probe")).rows).toEqual([]);

    const payload = githubEventPayload();
    const committed = await database.withTransaction(async (tx) => {
      await tx.execute(sql`INSERT INTO pipeline.queue_probe VALUES (${payload.webhookDeliveryId})`);
      const id = await producer.sendInTx(tx, queue, payload);
      expect(await producer.findJobState(queue, id)).toBeUndefined();
      return id;
    });
    expect((await app.query("SELECT id FROM pipeline.queue_probe")).rows).toEqual([
      { id: payload.webhookDeliveryId },
    ]);
    const terminal = await database.withTransaction((tx) => producer.sendInTx(tx, queue, refusal));
    await worker.start();
    await expect
      .poll(() => producer.findJobState(queue, committed), { timeout: 5_000 })
      .toBe("completed");
    await expect
      .poll(() => producer.listDeadLetterSources(queue, 10), { timeout: 5_000 })
      .toContain(terminal);
  } finally {
    await worker.stop();
    await producer.stop();
    await database.onApplicationShutdown();
    vi.unstubAllEnvs();
  }
}, 20_000);

it("[TST-08] a repeated job can be checked against the real persisted effect", async () => {
  const payload = githubEventPayload();
  const queue = "m1.process-github-event" as const;
  const inserted = await admin.query(
    "SET ROLE chainops_migrator; CREATE TABLE pipeline.queue_replay (id uuid PRIMARY KEY); RESET ROLE",
  );
  expect(inserted).toBeDefined();
  await assertDeliveredTwice(
    async ({ data }) => {
      await app.query("INSERT INTO pipeline.queue_replay VALUES ($1) ON CONFLICT DO NOTHING", [
        data.webhookDeliveryId,
      ]);
    },
    { id: randomUUID() as JobId, queue, data: payload, retryCount: 0 },
    async () =>
      (await app.query<{ n: string }>("SELECT count(*) AS n FROM pipeline.queue_replay")).rows,
  );
});

it("[#99 AC3] SIGTERM lets the real worker entry point finish an active job", async () => {
  // Register a fixture handler in the real Nest worker so production modules remain untouched.
  const worker = spawn(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import { setTimeout } from "node:timers/promises";
    import { startWorker } from "./dist/worker.js";
    import { QueueService } from "./dist/platform/queue/queue.service.js";
    import { ProcessGitHubEventHandler } from "./dist/modules/m1-pipeline/jobs/process-github-event.handler.js";
    // This test drives the queue with its own handler.
    ProcessGitHubEventHandler.prototype.onModuleInit = () => {};
    const { app, stopped } = await startWorker(process);
    const queue = app.get(QueueService);
    queue.register("m1.process-github-event", async () => {
      process.send("active");
      await setTimeout(600);
      process.send("finished");
    });
    await queue.start();
    process.send("ready");
    await stopped;
    process.disconnect();
  `,
    ],
    {
      cwd: api,
      env: {
        ...process.env,
        DATABASE_URL: appUrl,
        DB_PROFILE: "standard",
        CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS: "1",
        CHAINOPS_WALLET_KEY: WORKER_KEY_PLACEHOLDER,
      },
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    },
  );
  const messages: unknown[] = [];
  worker.on("message", (message) => {
    messages.push(message);
    if (message === "active") worker.kill("SIGTERM");
  });
  const exited = once(worker, "exit");
  const producer = new QueueService("api");
  vi.stubEnv("DATABASE_URL", appUrl);
  vi.stubEnv("DB_PROFILE", "standard");
  const database = new DatabaseService("api");
  try {
    await expect.poll(() => messages.includes("ready"), { timeout: 5_000 }).toBe(true);
    await producer.start();
    const id = await database.withTransaction((tx) =>
      producer.sendInTx(tx, "m1.process-github-event", githubEventPayload()),
    );
    await expect.poll(() => worker.exitCode, { timeout: 5_000 }).toBe(0);
    expect(await exited).toEqual([0, null]);
    expect(messages).toEqual(["ready", "active", "finished"]);
    expect(await producer.findJobState("m1.process-github-event", id)).toBe("completed");
  } finally {
    if (worker.exitCode === null && worker.signalCode === null) worker.kill("SIGKILL");
    await exited;
    await producer.stop();
    await database.onApplicationShutdown();
    vi.unstubAllEnvs();
  }
}, 20_000);

it.each([
  ["main.js", "API startup failed"],
  ["worker.js", "Worker failed"],
])("[DB-37] %s exits with the cause when it is given the migrator role", async (entry, prefix) => {
  const started = exec(process.execPath, [join(api, "dist", entry)], {
    env: {
      ...process.env,
      DATABASE_URL: migratorUrl,
      // No port setting: start-up fails on the role check before the api listens.
      ...(entry === "worker.js" ? { CHAINOPS_WALLET_KEY: WORKER_KEY_PLACEHOLDER } : {}),
    },
    timeout: 30_000,
  });

  await expect(started).rejects.toMatchObject({
    code: 1,
    stderr: expect.stringContaining(
      `${prefix}: DatabaseRoleError: The database connection must use chainops_app`,
    ) as string,
  });
});

it("[JOB-14] dispatches periodic work for each provided tenant through the worker", async () => {
  vi.stubEnv("DB_PROFILE", "standard");
  vi.stubEnv("CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS", "60");
  const worker = new QueueService("worker");
  const queue = "m3.recover-watchers";
  const seen: string[] = [];
  const orgs = [randomUUID(), randomUUID()];
  try {
    expect(() => worker.every(queue, 3_600, async () => {})).toThrow(
      "No tenant-scoped payload provider",
    );
    worker.providePeriodicPayloads(queue, (scheduledAt) =>
      Promise.resolve(
        [...orgs, orgs[0]].map((orgId) =>
          QUEUE_PAYLOAD_SCHEMAS[queue].parse({
            v: 1,
            orgId,
            correlationId: randomUUID(),
            actor: { kind: "system", component: "m3.watcher-recovery" },
            sweepAt: scheduledAt.toISOString(),
          }),
        ),
      ),
    );
    worker.every(queue, 3_600, async ({ data }) => {
      seen.push(data.orgId);
      await Promise.resolve();
    });
    await worker.start(appUrl);
    await expect.poll(() => [...seen].sort(), { timeout: 5_000 }).toEqual([...orgs].sort());
  } finally {
    await worker.stop();
    vi.unstubAllEnvs();
  }
}, 20_000);

it("[JOB-14] runs at every start and isolates a failing tenant", async () => {
  vi.stubEnv("DB_PROFILE", "standard");
  vi.stubEnv("CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS", "1");
  const log = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
  const queue = "m1.sweep-orphan-containers";
  const org = randomUUID();
  const startAndWait = async () => {
    const worker = new QueueService("worker");
    const seen: string[] = [];
    worker.providePeriodicPayloads(queue, (scheduledAt) =>
      Promise.resolve(
        ["not-a-uuid", org].map((orgId) => ({
          ...QUEUE_PAYLOAD_SCHEMAS[queue].parse({
            v: 1,
            orgId: org,
            correlationId: randomUUID(),
            actor: { kind: "system", component: "m1.orphan-sweeper" },
            sweepAt: scheduledAt.toISOString(),
          }),
          orgId: orgId as typeof org,
        })) as never,
      ),
    );
    worker.every(queue, 3_600, async ({ data }) => {
      seen.push(data.orgId);
      await Promise.resolve();
    });
    try {
      await worker.start(appUrl);
      await expect.poll(() => seen, { timeout: 5_000 }).toEqual([org]);
    } finally {
      await worker.stop();
    }
  };
  try {
    await startAndWait();
    await startAndWait();
    expect(log).toHaveBeenCalledWith({
      event: "queue.periodic_dispatch_failed",
      queue,
      reason: "PLATFORM_VALIDATION_FAILED",
    });
  } finally {
    log.mockRestore();
    vi.unstubAllEnvs();
  }
}, 20_000);

it("[JOB-08] keeps the commit and warns when the worker cannot be nudged", async () => {
  vi.stubEnv("DATABASE_URL", appUrl);
  vi.stubEnv("DB_PROFILE", "standard");
  vi.stubEnv("CHAINOPS_WORKER_INTERNAL_URL", "http://127.0.0.1:1");
  const warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
  const producer = new QueueService("api");
  const database = new DatabaseService("api");
  const queue = "m1.process-github-event";
  try {
    await producer.start();
    const id = await database.withTransaction((tx) =>
      producer.sendInTx(tx, queue, githubEventPayload()),
    );
    expect(await producer.findJobState(queue, id)).toBe("created");
    expect(warn).toHaveBeenCalledWith({ event: "queue.nudge_failed", queue });

    await database.db.transaction((tx) => producer.sendInTx(tx as Tx, queue, githubEventPayload()));
    expect(warn).toHaveBeenCalledWith({
      event: "queue.nudge_skipped",
      queue,
      reason: "use withTransaction",
    });
  } finally {
    warn.mockRestore();
    await producer.stop();
    await database.onApplicationShutdown();
    vi.unstubAllEnvs();
  }
}, 20_000);

it("[JOB-08] wakes the internal worker over HTTP only after commit", async () => {
  vi.stubEnv("DATABASE_URL", appUrl);
  vi.stubEnv("DB_PROFILE", "standard");
  vi.stubEnv("CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS", "60");
  vi.stubEnv("CHAINOPS_WALLET_KEY", WORKER_KEY_PLACEHOLDER);
  // This test drives the queue with its own handler.
  const production = vi
    .spyOn(ProcessGitHubEventHandler.prototype, "onModuleInit")
    .mockImplementation(() => {});
  const workerApp = await NestFactory.create(WorkerModule, { logger: false });
  const worker = workerApp.get(QueueService);
  const producer = new QueueService("api");
  const database = new DatabaseService("api");
  const queue = "m1.process-github-event";
  const seen: JobId[] = [];
  const requested = vi.spyOn(globalThis, "fetch");
  try {
    worker.register(queue, async ({ id }) => {
      seen.push(id);
      await Promise.resolve();
    });
    await workerApp.init();
    await worker.start();
    await workerApp.listen(0, "127.0.0.1");
    const server = workerApp.getHttpServer() as { address(): AddressInfo };
    const url = `http://127.0.0.1:${server.address().port}`;
    vi.stubEnv("CHAINOPS_WORKER_INTERNAL_URL", url);
    await producer.start();

    const rolledBack = new Error("rollback the HTTP notification");
    await expect(
      database.withTransaction(async (tx) => {
        await producer.sendInTx(tx, queue, githubEventPayload());
        throw rolledBack;
      }),
    ).rejects.toBe(rolledBack);
    expect(requested).not.toHaveBeenCalled();

    const id = await database.withTransaction(async (tx) => {
      const id = await producer.sendInTx(tx, queue, githubEventPayload());
      expect(requested).not.toHaveBeenCalled();
      return id;
    });
    expect(requested).toHaveBeenCalledOnce();
    await expect.poll(() => seen, { timeout: 5_000 }).toContain(id);
    const invalid = await fetch(`${url}/internal/queue/nudge`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ queue: `${queue}.dead` }),
    });
    expect(invalid.status).toBe(400);
    await invalid.body?.cancel();
  } finally {
    requested.mockRestore();
    production.mockRestore();
    await workerApp.close();
    await producer.stop();
    await database.onApplicationShutdown();
    vi.unstubAllEnvs();
  }
}, 20_000);

it("[ADR-008 rule 18] logs every failed job and names the ones that reach the dead letter", async () => {
  vi.stubEnv("DATABASE_URL", appUrl);
  vi.stubEnv("DB_PROFILE", "standard");
  vi.stubEnv("CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS", "1");
  vi.stubEnv("CHAINOPS_WORKER_INTERNAL_URL", "http://127.0.0.1:1");
  const warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
  const worker = new QueueService("worker");
  const producer = new QueueService("api");
  const database = new DatabaseService("api");
  const noRetry = "m5.cleanup-sessions";
  const retried = "m1.process-github-event";
  const fail = async () => {
    await Promise.resolve();
    throw new TypeError("secret detail");
  };
  try {
    worker.register(noRetry, fail);
    worker.register(retried, fail);
    await producer.start();
    const dead = await database.withTransaction((tx) =>
      producer.sendInTx(
        tx,
        noRetry,
        QUEUE_PAYLOAD_SCHEMAS[noRetry].parse({
          v: 1,
          orgId: randomUUID(),
          correlationId: randomUUID(),
          actor: { kind: "system", component: "platform.maintenance" },
          sweepAt: new Date().toISOString(),
        }),
      ),
    );
    const retry = await database.withTransaction((tx) =>
      producer.sendInTx(tx, retried, githubEventPayload()),
    );
    await worker.start();
    await expect
      .poll((): unknown[] => warn.mock.calls.flat(), { timeout: 5_000 })
      .toEqual(
        expect.arrayContaining([
          { event: "job.dead_lettered", queue: noRetry, id: dead, code: "TypeError" },
          { event: "job.failed", queue: retried, id: retry, code: "TypeError", retry: 0 },
        ]),
      );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret detail");
  } finally {
    await worker.stop();
    await producer.stop();
    await database.onApplicationShutdown();
    warn.mockRestore();
    vi.unstubAllEnvs();
  }
}, 20_000);

it("[ADR-008 rule 6] the API finishes an in-flight send before it stops the queue", async () => {
  vi.stubEnv("DATABASE_URL", appUrl);
  vi.stubEnv("DB_PROFILE", "standard");
  vi.stubEnv("CHAINOPS_WORKER_INTERNAL_URL", "http://127.0.0.1:1");
  const warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
  const entered = Promise.withResolvers<void>();
  const released = Promise.withResolvers<void>();
  let send = (): Promise<JobId> => Promise.reject(new Error("The fixture is not ready"));
  class SendController {
    async post() {
      entered.resolve();
      await released.promise;
      return { id: await send() };
    }
  }
  Controller("probe")(SendController);
  Get()(
    SendController.prototype,
    "post",
    Object.getOwnPropertyDescriptor(SendController.prototype, "post")!,
  );
  class SendModule {}
  Module({ imports: [PlatformModule.forRuntime("api")], controllers: [SendController] })(
    SendModule,
  );
  const nest = await NestFactory.create(SendModule, { logger: false });
  let closing: Promise<void> | undefined;
  try {
    const queue = nest.get(QueueService);
    const database = nest.get(DatabaseService);
    send = () =>
      database.withTransaction((tx) =>
        queue.sendInTx(tx, "m1.process-github-event", githubEventPayload()),
      );
    await queue.start();
    await nest.listen(0, "127.0.0.1");
    const server = nest.getHttpServer() as { address(): AddressInfo };
    const response = fetch(`http://127.0.0.1:${server.address().port}/probe`);
    await entered.promise;
    closing = nest.close();
    // Long enough for a queue stopped before HTTP intake to be gone.
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    released.resolve();
    expect((await response).status).toBe(200);
  } finally {
    released.resolve();
    await (closing ?? nest.close());
    warn.mockRestore();
    vi.unstubAllEnvs();
  }
}, 20_000);

it("[C-006] hands a failed job to its dead-letter handler and deleteJob frees its key", async () => {
  vi.stubEnv("DATABASE_URL", appUrl);
  vi.stubEnv("DB_PROFILE", "standard");
  vi.stubEnv("CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS", "1");
  const queue = "m2.submit-deployment";
  const producer = new QueueService("api");
  const worker = new QueueService("worker");
  const database = new DatabaseService("worker");
  const payload = () =>
    QUEUE_PAYLOAD_SCHEMAS[queue].parse({
      v: 1,
      orgId: randomUUID(),
      projectId: randomUUID(),
      correlationId: randomUUID(),
      actor: { kind: "system", component: "m2.deployment-submitter" },
      deploymentAttemptId: randomUUID(),
      requestedByUserId: randomUUID(),
    });
  const crashing = payload();
  const waiting = payload();
  const handled: string[] = [];
  const dead: Array<{ source: JobId; attempt: string }> = [];
  worker.register(queue, ({ data }) => {
    if (data.deploymentAttemptId === crashing.deploymentAttemptId) {
      return Promise.reject(new Error("Intentional failure"));
    }
    handled.push(data.deploymentAttemptId);
    return Promise.resolve();
  });
  worker.onDeadLetter(queue, ({ data, sourceJobId }) => {
    dead.push({ source: sourceJobId, attempt: data.deploymentAttemptId });
    return Promise.resolve();
  });
  try {
    await producer.start();
    const singletonKey = `31337:0x${"1".repeat(40)}`;
    const send = (data: typeof crashing) =>
      database.withTransaction((tx) => producer.sendInTx(tx, queue, data, { singletonKey }));
    const failedId = await send(crashing);
    const waitingId = await send(waiting);
    await worker.start();
    await expect
      .poll(() => dead, { timeout: 10_000 })
      .toEqual([{ source: failedId, attempt: crashing.deploymentAttemptId }]);
    expect(await producer.findJobState(queue, waitingId)).toBe("created");

    await worker.deleteJob(queue, failedId);
    await expect.poll(() => handled, { timeout: 10_000 }).toEqual([waiting.deploymentAttemptId]);
  } finally {
    await worker.stop();
    await producer.stop();
    await database.onApplicationShutdown();
    vi.unstubAllEnvs();
  }
}, 30_000);
