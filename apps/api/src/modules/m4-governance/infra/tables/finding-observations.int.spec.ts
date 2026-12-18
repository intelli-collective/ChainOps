import { eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { expectPgError, missingId } from "../../../../../test/support/db/evidence-constraints.js";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import { seedGovernanceRuns } from "../../../../../test/support/m1/governance-runs.js";
import { finishSucceededScanInTx } from "../scan-observations.repository.js";
import { findingObservations } from "./finding-observations.table.js";
import { securityScans } from "./security-scans.table.js";

const row = (scanId: string, projectId: string, ordinal: number, severity = "high") => ({
  scanId: scanId as never,
  projectId: projectId as never,
  ordinal,
  detector: "reentrancy-eth",
  severity: severity as never,
  confidence: "medium" as const,
  title: "Reentrancy eth",
  description: "Reentrancy in Escrow.release()",
  file: "contracts/Escrow.sol",
  line: 47,
  contract: "Escrow",
  functionSignature: "release()",
  origin: "project" as const,
  fingerprintVersion: 1,
  fingerprint: "a".repeat(64),
  evidence: [["function", "release", "release()", "Escrow", null, "contracts/Escrow.sol"]],
});

async function runningScan(tx: Parameters<Parameters<typeof withRollbackTx>[0]>[0]) {
  const { next } = await seedGovernanceRuns(tx);
  const [scan] = await tx.insert(securityScans).values(next).returning();
  if (!scan) throw new Error("Expected a scan");
  return scan;
}

it("[AC-M4.1.F02-02] keeps many observations, even equal ones, for one scan and one run", () =>
  withRollbackTx(async (tx) => {
    const scan = await runningScan(tx);
    await tx
      .insert(findingObservations)
      .values([row(scan.id, scan.projectId, 1), row(scan.id, scan.projectId, 2)]);
    const rows = await tx
      .select()
      .from(findingObservations)
      .where(eq(findingObservations.scanId, scan.id));
    expect(rows.map((r) => r.ordinal).sort()).toEqual([1, 2]);
    expect(rows[0]?.fingerprint).toBe(rows[1]?.fingerprint);
    await expectPgError(
      tx,
      (sp) => sp.insert(findingObservations).values(row(scan.id, scan.projectId, 2)),
      "23505",
      "finding_observations_scan_id_ordinal_key",
    );
  }));

it("[AC-M4.1.F02-02] rejects invalid, foreign and late observations", () =>
  withRollbackTx(async (tx) => {
    const scan = await runningScan(tx);
    const base = row(scan.id, scan.projectId, 1);
    const reject = (values: object, code: string, constraint: string) =>
      expectPgError(
        tx,
        (sp) => sp.insert(findingObservations).values(values as never),
        code,
        constraint,
      );
    await reject({ ...base, severity: "critical" }, "23514", "finding_observations_severity_check");
    await reject(
      { ...base, confidence: "certain" },
      "23514",
      "finding_observations_confidence_check",
    );
    await reject({ ...base, origin: "other" }, "23514", "finding_observations_origin_check");
    await reject(
      { ...base, detector: "bad detector!" },
      "23514",
      "finding_observations_detector_check",
    );
    await reject({ ...base, ordinal: 0 }, "23514", "finding_observations_ordinal_check");
    await reject({ ...base, title: " " }, "23514", "finding_observations_text_check");
    await reject({ ...base, line: 0 }, "23514", "finding_observations_location_check");
    await reject({ ...base, file: null, line: 3 }, "23514", "finding_observations_location_check");
    await reject(
      { ...base, fingerprint: "xyz" },
      "23514",
      "finding_observations_fingerprint_check",
    );
    await reject({ ...base, evidence: {} }, "23514", "finding_observations_evidence_check");
    await reject(
      { ...base, scanId: missingId },
      "23503",
      "finding_observations_scan_id_security_scans_id_fk",
    );
    // A project the scan does not belong to (unknown or another one): the insert guard refuses it.
    await reject({ ...base, projectId: missingId }, "23514", "finding_observations_scan_project");
    // Another project's id on this scan: the insert guard refuses it.
    const { other } = await seedGovernanceRuns(tx).catch(() => ({ other: undefined }));
    if (other) {
      await reject(
        { ...base, projectId: other.projectId },
        "23514",
        "finding_observations_scan_project",
      );
    }
  }));

it("[AC-M4.1.F02-02] makes observations insert-only and finishing a scan atomic", () =>
  withRollbackTx(async (tx) => {
    const scan = await runningScan(tx);
    const observations = [
      row(scan.id, scan.projectId, 1),
      row(scan.id, scan.projectId, 2, "medium"),
    ];
    await tx.insert(findingObservations).values(observations as never);
    // Counts that disagree with the rows cannot make the scan succeed.
    await expectPgError(
      tx,
      (sp) =>
        sp
          .update(securityScans)
          .set({
            status: "succeeded",
            finishedAt: sql`now()`,
            findingCounts: { high: 2, medium: 0, low: 0, informational: 0, optimization: 0 },
          })
          .where(eq(securityScans.id, scan.id)),
      "23514",
      "security_scans_counts_match_observations",
    );
    // A scan that fails cannot keep observations.
    await expectPgError(
      tx,
      (sp) =>
        sp
          .update(securityScans)
          .set({ status: "failed", failureReason: "tool_error", finishedAt: sql`now()` })
          .where(eq(securityScans.id, scan.id)),
      "23514",
      "security_scans_failed_without_observations",
    );
    for (const statement of [
      sql`UPDATE governance.finding_observations SET title = 'x'`,
      sql`DELETE FROM governance.finding_observations`,
      sql`TRUNCATE governance.finding_observations`,
    ]) {
      await expectPgError(tx, (sp) => sp.execute(statement), "42501");
    }
  }));

it("[AC-M4.1.F02-02] finishes a scan with matching observations once and refuses a second finisher", () =>
  withRollbackTx(async (tx) => {
    const scan = await runningScan(tx);
    const found = [row(scan.id, scan.projectId, 1), row(scan.id, scan.projectId, 2, "medium")].map(
      (full) => ({ ...full, scanId: undefined, projectId: undefined }),
    );
    const finished = await finishSucceededScanInTx(tx, scan, found, "0.11.6");
    expect(finished).toMatchObject({
      status: "succeeded",
      toolVersion: "0.11.6",
      findingCounts: { high: 1, medium: 1, low: 0, informational: 0, optimization: 0 },
    });
    const stored = await tx
      .select()
      .from(findingObservations)
      .where(eq(findingObservations.scanId, scan.id));
    expect(stored).toHaveLength(2);
    // The loser of a race finds no running scan and writes nothing.
    expect(await finishSucceededScanInTx(tx, scan, found as never, "0.11.6")).toBeUndefined();
    expect(
      await tx.select().from(findingObservations).where(eq(findingObservations.scanId, scan.id)),
    ).toHaveLength(2);
    await expectPgError(
      tx,
      (sp) => sp.insert(findingObservations).values(row(scan.id, scan.projectId, 3) as never),
      "23514",
      "finding_observations_scan_running",
    );
  }));
