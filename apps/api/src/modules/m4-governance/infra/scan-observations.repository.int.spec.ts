// Real, committed transactions (no rollback wrapper) for the atomic finish of a scan (#207, R11):
// counts that match the rows, refusal of counts that do not, rollback of a half-written finish,
// concurrent and repeated finishers, and failed scans without observations.
import type { FindingSeverity } from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { seedGovernanceRuns } from "../../../../test/support/m1/governance-runs.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import type { ScanObservation } from "../domain/finding-normalization.js";
import { finishSucceededScanInTx } from "./scan-observations.repository.js";
import { findingObservations } from "./tables/finding-observations.table.js";
import { securityScans } from "./tables/security-scans.table.js";

const observation = (ordinal: number, severity: FindingSeverity): ScanObservation => ({
  ordinal,
  detector: "reentrancy-eth",
  severity,
  confidence: "medium",
  title: "Reentrancy eth",
  description: "Reentrancy in Escrow.release()",
  file: "contracts/Escrow.sol",
  line: 47,
  contract: "Escrow",
  functionSignature: "release()",
  origin: "project",
  fingerprintVersion: 1,
  fingerprint: "a".repeat(64),
  evidence: [],
});

describe("atomic scan finish on PostgreSQL", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let db: DatabaseService;
  let runs: Awaited<ReturnType<typeof seedGovernanceRuns>>;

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

  async function runningScan(run: (typeof runs)[keyof typeof runs]) {
    const [scan] = await db.db
      .insert(securityScans)
      .values({
        runId: run.runId,
        projectId: run.projectId,
        commitSha: run.commitSha,
        branch: run.branch,
      })
      .returning();
    if (!scan) throw new Error("Expected a scan");
    return scan;
  }
  const stored = (scanId: string) =>
    db.db
      .select()
      .from(findingObservations)
      .where(eq(findingObservations.scanId, scanId as never));
  const current = async (scanId: string) =>
    (
      await db.db
        .select()
        .from(securityScans)
        .where(eq(securityScans.id, scanId as never))
    )[0];

  it("[AC-M4.1.F02-02] stores counts for several non-zero severities that equal the stored rows", async () => {
    const scan = await runningScan(runs.first);
    const plan: [FindingSeverity, number][] = [
      ["high", 1],
      ["medium", 2],
      ["low", 3],
      ["informational", 4],
      ["optimization", 5],
    ];
    let ordinal = 0;
    const observations = plan.flatMap(([severity, count]) =>
      Array.from({ length: count }, () => observation(++ordinal, severity)),
    );
    const finished = await db.withTransaction((tx) =>
      finishSucceededScanInTx(tx, scan, observations, "0.11.6"),
    );
    expect(finished?.findingCounts).toEqual({
      high: 1,
      medium: 2,
      low: 3,
      informational: 4,
      optimization: 5,
    });
    expect(await stored(scan.id)).toHaveLength(15);
    expect(await current(scan.id)).toMatchObject({ status: "succeeded", toolVersion: "0.11.6" });
  });

  it("[AC-M4.1.F02-02] refuses counts that disagree with the persisted observations, leaving the scan running", async () => {
    const scan = await runningScan(runs.next);
    await db.db.insert(findingObservations).values(
      [observation(1, "high"), observation(2, "medium")].map((o) => ({
        ...o,
        scanId: scan.id,
        projectId: scan.projectId,
      })),
    );
    const zero = { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 };
    for (const findingCounts of [
      zero,
      { ...zero, high: 2 },
      { ...zero, high: 1 },
      { ...zero, high: 1, medium: 1, low: 1 },
      { ...zero, high: 1, medium: 2 },
    ]) {
      await expect(
        db.db
          .update(securityScans)
          .set({ status: "succeeded", findingCounts, finishedAt: new Date() })
          .where(eq(securityScans.id, scan.id)),
      ).rejects.toThrow();
      expect(await current(scan.id)).toMatchObject({ status: "running", finishedAt: null });
    }
    // The matching counts are accepted.
    await db.db
      .update(securityScans)
      .set({
        status: "succeeded",
        findingCounts: { ...zero, high: 1, medium: 1 },
        finishedAt: new Date(),
      })
      .where(eq(securityScans.id, scan.id));
    expect(await current(scan.id)).toMatchObject({ status: "succeeded" });
  });

  it("[AC-M4.1.F02-02] rolls back every row and the status when a later insert fails", async () => {
    const scan = await runningScan(runs.fix);
    // 500 rows fill the first insert; the 501st repeats an ordinal, so the second insert fails.
    const observations = Array.from({ length: 500 }, (_, i) => observation(i + 1, "low"));
    observations.push(observation(1, "low"));
    await expect(
      db.withTransaction((tx) => finishSucceededScanInTx(tx, scan, observations, "0.11.6")),
    ).rejects.toThrow();
    expect(await stored(scan.id)).toHaveLength(0);
    expect(await current(scan.id)).toMatchObject({
      status: "running",
      finishedAt: null,
      findingCounts: { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 },
    });
  });

  it("[AC-M4.1.F02-02] lets one of several concurrent or repeated finishers write, once", async () => {
    const scan = await runningScan(runs.reappearance);
    const observations = [observation(1, "high"), observation(2, "informational")];
    const results = await Promise.all(
      [1, 2, 3, 4].map(() =>
        db.withTransaction((tx) => finishSucceededScanInTx(tx, scan, observations, "0.11.6")),
      ),
    );
    expect(results.filter((result) => result !== undefined)).toHaveLength(1);
    expect(await stored(scan.id)).toHaveLength(2);
    // A later delivery finds nothing running and writes nothing.
    expect(
      await db.withTransaction((tx) => finishSucceededScanInTx(tx, scan, observations, "0.11.6")),
    ).toBeUndefined();
    expect(await stored(scan.id)).toHaveLength(2);
    expect((await current(scan.id))?.findingCounts).toEqual({
      high: 1,
      medium: 0,
      low: 0,
      informational: 1,
      optimization: 0,
    });
  });

  it("[AC-M4.1.F02-02] a failed scan has no observations and cannot gain any", async () => {
    const scan = await runningScan(runs.other);
    await db.db
      .update(securityScans)
      .set({ status: "failed", failureReason: "unreadable_output", finishedAt: new Date() })
      .where(eq(securityScans.id, scan.id));
    expect(await stored(scan.id)).toHaveLength(0);
    await expect(
      db.db
        .insert(findingObservations)
        .values({ ...observation(1, "high"), scanId: scan.id, projectId: scan.projectId }),
    ).rejects.toThrow();
    expect(await stored(scan.id)).toHaveLength(0);
    // A succeeded finish of a failed scan writes nothing either.
    expect(
      await db.withTransaction((tx) =>
        finishSucceededScanInTx(tx, scan, [observation(1, "high")], "0.11.6"),
      ),
    ).toBeUndefined();
    expect(await stored(scan.id)).toHaveLength(0);
  });
});
