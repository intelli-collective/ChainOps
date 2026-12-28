import type { CallContext, CorrelationId, GitHubInstallationId } from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { GitHubSyncService } from "../application/github-sync.service.js";
import { GithubInstallationsRepository } from "../infra/github-installations.repository.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { INVALID_SIGNATURE_LIMIT } from "../application/invalid-signature-limiter.js";
import { githubInstallations } from "../infra/tables/github-installations.table.js";
import { pipelineConfigs } from "../infra/tables/pipeline-configs.table.js";
import { pipelineRuns } from "../infra/tables/pipeline-runs.table.js";
import { repositories } from "../infra/tables/repositories.table.js";
import { webhookDeliveries } from "../infra/tables/webhook-deliveries.table.js";

describe("GitHub webhook ingress on the configured API", () => {
  let app: INestApplication | undefined;
  let config: ConfigService;
  let db: DatabaseService;
  let queue: QueueService;
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let origin: string;
  const secret = randomBytes(32).toString("hex");
  const pushPayload = {
    installation: { id: 10001 },
    repository: { id: 20001 },
    ref: "refs/heads/example",
    after: "b".repeat(40),
  };
  const push = JSON.stringify(pushPayload);

  function releasePush(email: string) {
    return JSON.stringify({
      ...pushPayload,
      ref: "refs/heads/main",
      pusher: { name: "fixture-pusher", email },
    });
  }

  async function executeJobs() {
    const { rows } = await db.db.execute(
      sql`select data from pgboss.job where name = ${"m1.execute-run"}`,
    );
    return rows.map((row) => row.data);
  }

  function sign(body: string): string {
    return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  }

  function send(body: string, signature: string, delivery: string, event = "push") {
    return fetch(`${origin}/api/v1/github/webhook`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-github-event": event,
        "x-github-delivery": delivery,
        "x-hub-signature-256": signature,
      },
      body,
    });
  }

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_RUNS_PER_ORG_PER_DAY", "1");
    vi.stubEnv("CHAINOPS_RUNS_ENABLED", "true");
    vi.stubEnv("CHAINOPS_GITHUB_APP_WEBHOOK_SECRET", secret);
    app = await createApi();
    config = app.get(ConfigService);
    db = app.get(DatabaseService);
    queue = app.get(QueueService);
    await queue.start();
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await tx.insert(pipelineConfigs).values(
        [1, 2].map((version) => ({
          projectId: fx.project.chainVault.id,
          version,
          rootDirectory: ".",
          installCommand: "npm ci",
          buildCommand: "npm run build",
          testCommand: "npm test",
          createdByUserId: fx.user.pm.id,
        })),
      );
      const [installation] = await tx
        .insert(githubInstallations)
        .values({
          organizationId: fx.org.chainOpsTeam.id,
          githubInstallationId: 10001n,
          githubAccountLogin: "fixture-account",
          repoAccess: "all",
          connectedByUserId: fx.user.owner.id,
        })
        .returning();
      if (!installation) throw new Error("Fixture installation missing");
      await tx.insert(repositories).values({
        projectId: fx.project.chainVault.id,
        installationId: installation.id as GitHubInstallationId,
        githubRepoId: 20001n,
        fullName: "fixture-account/example",
        defaultBranch: "main",
        status: "connected",
      });
    });
    await app.listen(0, "127.0.0.1");
    origin = await app.getUrl();
  }, 30_000);

  beforeEach(async () => {
    await db.db.delete(webhookDeliveries);
    await db.db.delete(pipelineRuns);
    await db.db.execute(sql`delete from pgboss.job where name = ${"m1.execute-run"}`);
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      vi.unstubAllEnvs();
      await database?.stop();
    }
  });

  it("[AC-M1.3.F02] rejects one changed byte and keeps only metadata", async () => {
    const id = randomUUID();
    const changed = push.replace("heads/example", "heads/examplf");
    const response = await send(changed, sign(push), id);
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: "M1_WEBHOOK_SIGNATURE_INVALID" });
    expect(await db.db.select().from(webhookDeliveries)).toMatchObject([
      {
        deliveryId: null,
        claimedDeliveryId: id,
        result: "invalid_signature",
        branch: null,
        commitSha: null,
        repositoryId: null,
      },
    ]);
    expect((await send(push, sign(push), id)).status).toBe(200);
  });

  it("[AC-M1.3.F02] increments the original row once when replayed", async () => {
    const id = randomUUID();
    const responses = await Promise.all([send(push, sign(push), id), send(push, sign(push), id)]);
    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    const rows = await db.db.select().from(webhookDeliveries);
    expect(rows).toMatchObject([
      {
        deliveryId: id,
        result: "not_trigger_branch",
        duplicateCount: 1,
      },
    ]);
    expect(rows[0]?.lastDuplicateAt).toBeInstanceOf(Date);
  });

  it("[AC-M1.3.F02] accepts a signed body over 100 KiB only at the webhook", async () => {
    const body = `${push.slice(0, -1)},"padding":"${"x".repeat(150 * 1024)}"}`;
    expect((await send(body, sign(body), randomUUID())).status).toBe(200);
    const adjacent = await fetch(`${origin}/api/v1/github/webhook/other`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    expect(adjacent.status).toBe(413);
  });

  it("[ADR-018 r2.2] verifies the signature before parsing malformed JSON", async () => {
    expect((await send("{", sign(push), randomUUID())).status).toBe(401);
    expect((await send("{", sign("{"), randomUUID())).status).toBe(400);
  });

  it("[ADR-018 r3.7] caps invalid metadata under concurrent requests", async () => {
    await db.db.insert(webhookDeliveries).values(
      Array.from({ length: 99 }, () => ({
        event: "unknown",
        result: "invalid_signature" as const,
      })),
    );
    const responses = await Promise.all([
      send(push, "invalid", randomUUID()),
      send(push, "invalid", randomUUID()),
    ]);
    expect(responses.map((response) => response.status)).toEqual([401, 401]);
    expect(await db.db.select().from(webhookDeliveries)).toHaveLength(100);
  });

  it("[ADR-018 r3.2] enqueues one linked installation event and rolls back on queue failure", async () => {
    const body = JSON.stringify({ installation: { id: 10001 } });
    const id = randomUUID();
    const enqueue = vi
      .spyOn(queue, "sendInTx")
      .mockRejectedValueOnce(new Error("Queue unavailable"));
    try {
      expect((await send(body, sign(body), id, "installation")).status).toBe(500);
      expect(await db.db.select().from(webhookDeliveries)).toHaveLength(0);
      expect((await send(body, sign(body), id, "installation")).status).toBe(200);
      expect((await send(body, sign(body), id, "installation")).status).toBe(200);
      const [delivery] = await db.db
        .select()
        .from(webhookDeliveries)
        .where(eq(webhookDeliveries.deliveryId, id));
      expect(delivery).toMatchObject({ result: "accepted", duplicateCount: 1 });
      expect(enqueue).toHaveBeenCalledTimes(2);
      expect(enqueue).toHaveBeenLastCalledWith(
        expect.anything(),
        "m1.process-github-event",
        expect.objectContaining({ webhookDeliveryId: delivery?.id, orgId: fx.org.chainOpsTeam.id }),
        { singletonKey: delivery?.id },
      );
    } finally {
      enqueue.mockRestore();
    }
  });

  it("[AC-M1.3.F02] queues the exact commit once for concurrent copies of a release push", async () => {
    const body = releasePush(fx.user.pm.email.toUpperCase());
    const id = randomUUID();
    const results = await Promise.all([send(body, sign(body), id), send(body, sign(body), id)]);
    expect(results.map((response) => response.status)).toEqual([200, 200]);
    expect(await db.db.select().from(webhookDeliveries)).toMatchObject([
      { deliveryId: id, result: "accepted", duplicateCount: 1 },
    ]);
    const [latest] = await db.db
      .select()
      .from(pipelineConfigs)
      .where(eq(pipelineConfigs.version, 2));
    const runs = await db.db.select().from(pipelineRuns);
    expect(runs).toMatchObject([
      {
        projectId: fx.project.chainVault.id,
        branch: "main",
        commitSha: pushPayload.after,
        configVersionId: latest?.id,
        runNumber: 1,
        status: "queued",
        trigger: "push",
        triggeredByUserId: fx.user.pm.id,
        githubPusherLogin: "fixture-pusher",
      },
    ]);
    expect(await executeJobs()).toMatchObject([
      {
        v: 1,
        runId: runs[0]?.id,
        projectId: fx.project.chainVault.id,
        orgId: fx.org.chainOpsTeam.id,
        correlationId: runs[0]?.correlationId,
        actor: { kind: "system", component: "m1.run-executor" },
      },
    ]);
  });

  it("[AC-#159] starts no run after an uninstall and starts one again after reconnecting", async () => {
    const store = app!.get(GithubRepositoriesRepository, { strict: false });
    const installations = app!.get(GithubInstallationsRepository, { strict: false });
    const sync = app!.get(GitHubSyncService, { strict: false });
    const orgId = fx.org.chainOpsTeam.id;
    const ctx: CallContext = {
      actor: { kind: "system", component: "m1.github-webhook" },
      organizationId: orgId,
      correlationId: randomUUID() as CorrelationId,
    };
    const pushFrom = async (installationId: number) => {
      const body = releasePush(fx.user.pm.email).replace(
        '"installation":{"id":10001}',
        `"installation":{"id":${installationId}}`,
      );
      expect((await send(body, sign(body), randomUUID())).status).toBe(200);
      return (await db.db.select().from(pipelineRuns)).length;
    };

    await db.withTransaction(async (tx) => {
      const current = await store.lockActiveInstallationForOrgInTx(tx, orgId);
      await sync.applyInTx(tx, ctx, orgId, current!, { kind: "removed" });
    });
    expect(await pushFrom(10001)).toBe(0);

    await db.withTransaction(async (tx) => {
      const row = await installations.linkForOrgInTx(tx, {
        organizationId: orgId,
        githubInstallationId: 10002n,
        githubAccountLogin: "fixture-account",
        repoAccess: "all",
        connectedByUserId: fx.user.owner.id,
      });
      await sync.applyInTx(tx, ctx, orgId, row!, {
        kind: "granted",
        githubRepoIds: new Set([20001n]),
      });
    });
    expect(await pushFrom(10002)).toBe(1);

    // Put the shared fixture installation back for the other tests.
    await db.db.update(githubInstallations).set({ githubInstallationId: 10001n });
  });

  it("[AC-M1.3.F02] stores a null run author when the pusher does not match a member", async () => {
    const body = releasePush("external@example.test");
    expect((await send(body, sign(body), randomUUID())).status).toBe(200);
    expect(await db.db.select().from(pipelineRuns)).toMatchObject([
      { triggeredByUserId: null, githubPusherLogin: "fixture-pusher" },
    ]);
  });

  it("[AC-M1.3.F02] rolls back the delivery, run and real queue insert together", async () => {
    const body = releasePush(fx.user.pm.email);
    const id = randomUUID();
    const sendInTx = queue.sendInTx.bind(queue);
    const enqueue = vi.spyOn(queue, "sendInTx").mockImplementationOnce(async (...args) => {
      await sendInTx(...args);
      throw new Error("Rollback after job insert");
    });
    try {
      expect((await send(body, sign(body), id)).status).toBe(500);
      expect(await db.db.select().from(webhookDeliveries)).toHaveLength(0);
      expect(await db.db.select().from(pipelineRuns)).toHaveLength(0);
      expect(await executeJobs()).toHaveLength(0);
      expect((await send(body, sign(body), id)).status).toBe(200);
      expect(await db.db.select().from(pipelineRuns)).toHaveLength(1);
      expect(await executeJobs()).toHaveLength(1);
    } finally {
      enqueue.mockRestore();
    }
  });

  it.each([
    { state: "archived", deleted: false, result: "project_archived" },
    { state: "deleted", deleted: true, result: "project_deleted" },
  ])(
    "[ADR-018 r3.5, C-033] records a $state project delivery without creating work",
    async ({ deleted, result }) => {
      const projectId = fx.project.chainVault.id;
      await db.db.execute(sql`
      update platform.projects
      set archived_at = now(), deleted_at = case when ${deleted} then now() else null end
      where id = ${projectId}
    `);
      try {
        const body = releasePush(fx.user.pm.email);
        const id = randomUUID();
        expect((await send(body, sign(body), id)).status).toBe(200);
        expect(await db.db.select().from(webhookDeliveries)).toMatchObject([
          { deliveryId: id, result },
        ]);
        expect(await db.db.select().from(pipelineRuns)).toHaveLength(0);
        expect(await executeJobs()).toHaveLength(0);
      } finally {
        await db.db.execute(sql`
        update platform.projects set archived_at = null, deleted_at = null where id = ${projectId}
      `);
      }
    },
  );

  it("[ADR-019 r8.2] records a disabled-runs delivery without creating work", async () => {
    config.set("CHAINOPS_RUNS_ENABLED", false);
    try {
      const body = releasePush(fx.user.pm.email);
      const id = randomUUID();
      expect((await send(body, sign(body), id)).status).toBe(200);
      expect(await db.db.select().from(webhookDeliveries)).toMatchObject([
        { deliveryId: id, result: "runs_disabled" },
      ]);
      expect(await db.db.select().from(pipelineRuns)).toHaveLength(0);
      expect(await executeJobs()).toHaveLength(0);
    } finally {
      config.set("CHAINOPS_RUNS_ENABLED", true);
    }
  });

  it("[ADR-019 r8.2] records quota refusal under concurrent release pushes", async () => {
    const body = releasePush(fx.user.pm.email);
    const results = await Promise.all(
      Array.from({ length: 2 }, () => send(body, sign(body), randomUUID())),
    );
    expect(results.map((response) => response.status)).toEqual([200, 200]);
    const deliveries = await db.db.select().from(webhookDeliveries);
    expect(deliveries.map((delivery) => delivery.result).sort()).toEqual([
      "accepted",
      "quota_exceeded",
    ]);
    expect(await db.db.select().from(pipelineRuns)).toHaveLength(1);
    expect(await executeJobs()).toHaveLength(1);
  });

  it.each([0, 1000])(
    "[R154-01] admits all 25 concurrent release pushes with daily quota %i",
    async (limit) => {
      config.set("CHAINOPS_RUNS_PER_ORG_PER_DAY", limit);
      try {
        const body = releasePush(fx.user.pm.email);
        const signature = sign(body);
        const results = await Promise.all(
          Array.from({ length: 25 }, () => send(body, signature, randomUUID())),
        );
        expect(results.map((response) => response.status)).toEqual(Array(25).fill(200));

        const deliveries = await db.db.select().from(webhookDeliveries);
        expect(deliveries.map((delivery) => delivery.result)).toEqual(Array(25).fill("accepted"));
        const runs = await db.db.select().from(pipelineRuns).orderBy(pipelineRuns.runNumber);
        expect(runs.map((run) => run.runNumber)).toEqual(
          Array.from({ length: 25 }, (_, i) => i + 1),
        );
        expect(runs.map((run) => run.triggeredByUserId)).toEqual(Array(25).fill(fx.user.pm.id));
        expect(await executeJobs()).toHaveLength(25);
      } finally {
        config.set("CHAINOPS_RUNS_PER_ORG_PER_DAY", 1);
      }
    },
    30_000,
  );

  it("[R154-03] keeps a release delivery retryable when its project has no config", async () => {
    const projectId = fx.project.chainVault.id;
    const configs = await db.db
      .delete(pipelineConfigs)
      .where(eq(pipelineConfigs.projectId, projectId))
      .returning();
    const body = releasePush(fx.user.pm.email);
    const id = randomUUID();
    try {
      expect((await send(body, sign(body), id)).status).toBe(503);
      expect(await db.db.select().from(webhookDeliveries)).toHaveLength(0);
      expect(await db.db.select().from(pipelineRuns)).toHaveLength(0);
      expect(await executeJobs()).toHaveLength(0);
    } finally {
      await db.db.insert(pipelineConfigs).values(configs);
    }
    expect((await send(body, sign(body), id)).status).toBe(200);
    expect(await executeJobs()).toHaveLength(1);
  });

  // Kept last: it fills this IP's in-memory failure counter for the rest of the file.
  it("[ADR-018 r2.4, ADR-007 r13] limits failed signatures per IP but never valid deliveries", async () => {
    let last: Response | undefined;
    for (let sent = 0; sent <= INVALID_SIGNATURE_LIMIT.limit; sent += 25) {
      const batch = await Promise.all(
        Array.from({ length: 25 }, () => send(push, "invalid", randomUUID())),
      );
      last = batch.at(-1);
    }
    expect(last?.status).toBe(429);
    expect(await last?.json()).toMatchObject({ code: "PLATFORM_RATE_LIMITED" });
    expect(Number(last?.headers.get("retry-after"))).toBeGreaterThanOrEqual(1);
    expect(
      await db.db
        .select()
        .from(webhookDeliveries)
        .where(eq(webhookDeliveries.result, "invalid_signature")),
    ).toHaveLength(100);

    const valid = await Promise.all(
      Array.from({ length: 5 }, () => {
        const id = randomUUID();
        return send(push, sign(push), id);
      }),
    );
    expect(valid.map((response) => response.status)).toEqual([200, 200, 200, 200, 200]);
  });
});
