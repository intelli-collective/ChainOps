// Atomic finish of a scan (#207, R11, BE-12): observations, counts and running -> succeeded in the
// caller's transaction. The database triggers in migration 0033 re-check the same rules.
import type { m4 } from "@chainops/contracts";
import { and, eq, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import type { ScanObservation } from "../domain/finding-normalization.js";
import { findingObservations } from "./tables/finding-observations.table.js";
import { securityScans } from "./tables/security-scans.table.js";

type Scan = typeof securityScans.$inferSelect;

const INSERT_CHUNK = 500;

export function countObservations(observations: readonly ScanObservation[]): m4.FindingCounts {
  const counts = { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 };
  for (const observation of observations) counts[observation.severity] += 1;
  return counts;
}

/**
 * Inserts every observation and moves the scan to succeeded. Returns undefined when the scan is
 * no longer this project's running scan (a lost compare-and-set): the caller rolls back by
 * throwing nothing here, so it must not have written anything yet when it sees undefined.
 */
export async function finishSucceededScanInTx(
  tx: Tx,
  scan: Pick<Scan, "id" | "projectId">,
  observations: readonly ScanObservation[],
  toolVersion: string | null,
): Promise<Scan | undefined> {
  // The row lock serializes finishers; the loser sees a non-running scan and writes nothing.
  const [locked] = await tx
    .select({ id: securityScans.id })
    .from(securityScans)
    .where(
      and(
        eq(securityScans.id, scan.id),
        eq(securityScans.projectId, scan.projectId),
        eq(securityScans.status, "running"),
      ),
    )
    .for("update");
  if (!locked) return undefined;

  for (let start = 0; start < observations.length; start += INSERT_CHUNK) {
    await tx.insert(findingObservations).values(
      observations.slice(start, start + INSERT_CHUNK).map((observation) => ({
        scanId: scan.id,
        projectId: scan.projectId,
        ordinal: observation.ordinal,
        detector: observation.detector,
        severity: observation.severity,
        confidence: observation.confidence,
        title: observation.title,
        description: observation.description,
        file: observation.file,
        line: observation.line,
        contract: observation.contract,
        functionSignature: observation.functionSignature,
        origin: observation.origin,
        fingerprintVersion: observation.fingerprintVersion,
        fingerprint: observation.fingerprint,
        evidence: observation.evidence,
      })),
    );
  }

  const [finished] = await tx
    .update(securityScans)
    .set({
      status: "succeeded",
      findingCounts: countObservations(observations),
      toolVersion,
      finishedAt: sql`now()`,
      updatedAt: sql`now()`,
    })
    .where(and(eq(securityScans.id, scan.id), eq(securityScans.status, "running")))
    .returning();
  return finished;
}
