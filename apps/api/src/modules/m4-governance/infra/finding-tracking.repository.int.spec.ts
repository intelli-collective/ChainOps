// T-23 reconciliation on PostgreSQL (#222): the three-run reappearance, scans that must change
// nothing, late and concurrent finishers, duplicates, findings without a location and replay.
import type { ProjectId, RunId } from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedGovernanceRuns } from "../../../../test/support/m1/governance-runs.js";
import { createApi } from "../../../main.js";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import type { ScanObservation } from "../domain/finding-normalization.js";
import { finishSucceededScanInTx } from "./scan-observations.repository.js";
import { findings } from "./tables/findings.table.js";
import { securityScans } from "./tables/security-scans.table.js";

const observation = (ordinal: number, key: string): ScanObservation => ({
  ordinal,
  detector: "reentrancy-eth",
  severity: "high",
  confidence: "medium",
  title: "Reentrancy eth",
  description: "Reentrancy in Escrow.release()",
  file: "contracts/Escrow.sol",
  line: 47,
  contract: "Escrow",
  functionSignature: "release()",
  origin: "project",
  fingerprintVersion: 1,
  fingerprint: key.repeat(64),
  evidence: [],
});

/** Runs a test inside a transaction that is always rolled back. */
const ROLLBACK = new Error("rollback");

describe("finding tracking on PostgreSQL", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let db: DatabaseService;
  let runs: Awaited<ReturnType<typeof seedGovernanceRuns>>;
  const projectId = fx.project.chainVault.id;

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
    app = await createApi();
    db = app.get(DatabaseService);
    runs = await db.withTransaction(seedGovernanceRuns);
  });
  afterAll(async () => {
    await app?.close();
    await database?.stop();
    vi.unstubAllEnvs();
  });

  const inRollback = async (body: (tx: Tx) => Promise<void>) => {
    await expect(
      db.withTransaction(async (tx) => {
        await body(tx);
        throw ROLLBACK;
      }),
    ).rejects.toBe(ROLLBACK);
  };

  /** A finished scan of the run holding one observation per key. */
  async function scan(
    tx: Tx,
    run: { runId: RunId; projectId: ProjectId; commitSha: string; branch: string },
    keys: string,
    branch = "main",
  ) {
    const [claimed] = await tx
      .insert(securityScans)
      .values({
        runId: run.runId,
        projectId: run.projectId,
        commitSha: run.commitSha as never,
        branch,
      })
      .returning();
    if (!claimed) throw new Error("Expected a scan");
    await finishSucceededScanInTx(
      tx,
      claimed,
      [...keys].map((key, i) => observation(i + 1, key)),
      "0.11.6",
    );
  }
  const stored = async (tx: Tx) =>
    new Map(
      (await tx.select().from(findings).where(eq(findings.projectId, projectId))).map((row) => [
        row.identityHash.charAt(0),
        row,
      ]),
    );

  // seedGovernanceRuns creates first, next, fix, reappearance in this run order.
  it("[AC-#222] follows one finding through new, still present, fixed and reappeared", async () => {
    await inRollback(async (tx) => {
      await scan(tx, runs.first, "a");
      expect((await stored(tx)).get("a")).toMatchObject({
        presence: "new",
        firstSeenRunId: runs.first.runId,
      });
      await scan(tx, runs.next, "a");
      expect((await stored(tx)).get("a")?.presence).toBe("still_present");
      await scan(tx, runs.fix, "");
      expect((await stored(tx)).get("a")).toMatchObject({
        presence: "fixed",
        lastSeenRunId: runs.next.runId,
        fixedInRunId: runs.fix.runId,
      });
      await scan(tx, runs.reappearance, "a");
      expect((await stored(tx)).get("a")).toMatchObject({
        presence: "new",
        firstSeenRunId: runs.first.runId,
        lastSeenRunId: runs.reappearance.runId,
        fixedInRunId: null,
      });
    });
  });

  it("[AC-#222] ignores scans of other branches", async () => {
    await inRollback(async (tx) => {
      await scan(tx, runs.first, "a");
      await scan(tx, runs.next, "b", "feature/x");
      const rows = await stored(tx);
      expect([...rows.keys()]).toEqual(["a"]);
      expect(rows.get("a")?.presence).toBe("new");
    });
  });

  it("[AC-#222] orders by run, so an older run that finishes late does not undo a newer one", async () => {
    await inRollback(async (tx) => {
      await scan(tx, runs.next, "");
      await scan(tx, runs.first, "a");
      expect((await stored(tx)).get("a")).toMatchObject({
        presence: "fixed",
        fixedInRunId: runs.next.runId,
      });
    });
  });

  it("[AC-#222] stores one row for duplicate fingerprints and keeps a finding without a location", async () => {
    await inRollback(async (tx) => {
      const [claimed] = await tx
        .insert(securityScans)
        .values({ ...runs.first, commitSha: runs.first.commitSha as never })
        .returning();
      if (!claimed) throw new Error("Expected a scan");
      const pragma = { ...observation(3, "b"), file: null, line: null, contract: null };
      await finishSucceededScanInTx(
        tx,
        claimed,
        [observation(1, "a"), observation(2, "a"), pragma],
        "0.11.6",
      );
      const rows = await stored(tx);
      expect(rows.size).toBe(2);
      expect(rows.get("b")).toMatchObject({ file: null, line: null, contract: null });
    });
  });

  it("[AC-#222] keeps an acknowledgement while present and clears it when fixed", async () => {
    await inRollback(async (tx) => {
      await scan(tx, runs.first, "a");
      await tx.update(findings).set({
        acknowledgedAt: new Date(),
        acknowledgedByUserId: fx.user.pm.id,
        acknowledgementNote: "accepted",
      });
      await scan(tx, runs.next, "a");
      expect((await stored(tx)).get("a")?.acknowledgementNote).toBe("accepted");
      await scan(tx, runs.fix, "");
      expect((await stored(tx)).get("a")).toMatchObject({
        acknowledgedAt: null,
        acknowledgedByUserId: null,
        acknowledgementNote: null,
      });
    });
  });

  describe("committed", () => {
    beforeEach(() => vi.useRealTimers());

    it("[AC-#222] two scans finishing together both count", async () => {
      await Promise.all([
        db.withTransaction((tx) => scan(tx, runs.first, "a")),
        db.withTransaction((tx) => scan(tx, runs.next, "a")),
      ]);
      const rows = await db.withTransaction(stored);
      // Either may take the lock first, so first-recorded is not asserted.
      expect(rows.get("a")).toMatchObject({
        presence: "still_present",
        lastSeenRunId: runs.next.runId,
      });
    });

    it("[AC-#222] a failed reconcile keeps the scan, and the next scan repairs presence", async () => {
      let release = () => {};
      let locked = () => {};
      const isLocked = new Promise<void>((resolve) => (locked = resolve));
      const holder = db.withTransaction(async (tx) => {
        const key = `chainops.m4.findings:${projectId}`;
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
        locked();
        await new Promise<void>((resolve) => (release = resolve));
      });
      await isLocked;
      try {
        await db.withTransaction(async (tx) => {
          await tx.execute(sql`set local lock_timeout = '100ms'`);
          await scan(tx, runs.fix, "c");
        });
      } finally {
        release();
        await holder;
      }
      const [saved] = await db.db
        .select()
        .from(securityScans)
        .where(eq(securityScans.runId, runs.fix.runId));
      expect(saved?.status).toBe("succeeded");
      expect((await db.withTransaction(stored)).has("c")).toBe(false);

      await db.withTransaction((tx) => scan(tx, runs.reappearance, "c"));
      expect((await db.withTransaction(stored)).get("c")?.presence).toBe("still_present");
    });
  });
});
