import type { GitHubInstallationId } from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { INVALID_SIGNATURE_LIMIT } from "../application/invalid-signature-limiter.js";
import { githubInstallations } from "../infra/tables/github-installations.table.js";
import { repositories } from "../infra/tables/repositories.table.js";
import { webhookDeliveries } from "../infra/tables/webhook-deliveries.table.js";

describe("GitHub webhook ingress on the configured API", () => {
  let app: INestApplication | undefined;
  let db: DatabaseService;
  let queue: QueueService;
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let origin: string;
  const secret = randomBytes(32).toString("hex");
  const push = JSON.stringify({
    installation: { id: 10001 },
    repository: { id: 20001 },
    ref: "refs/heads/example",
    after: "b".repeat(40),
  });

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
    vi.stubEnv("CHAINOPS_GITHUB_APP_WEBHOOK_SECRET", secret);
    app = await createApi();
    db = app.get(DatabaseService);
    queue = app.get(QueueService);
    await queue.start();
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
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

  it("[#154] leaves an eligible push retryable until transactional run admission is wired", async () => {
    const body = push.replace("heads/example", "heads/main");
    expect((await send(body, sign(body), randomUUID())).status).toBe(503);
    expect(await db.db.select().from(webhookDeliveries)).toHaveLength(0);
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
