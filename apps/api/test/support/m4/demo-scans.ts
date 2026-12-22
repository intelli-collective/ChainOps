// Seeded scans for the Security Scans pages (#220): run #131 holds the real ChainVault Slither
// findings (one high, so its policy blocked it) and run #128 holds a clean scan (it was approved).
// ASSUMPTION (M4 owner to confirm): scans are written through the same finisher the Slither stage
// uses, so counts and observations match; no audit event or job is created.
import { eq } from "drizzle-orm";
import type { DemoSeedStep } from "../../../scripts/demo-seed/provision.js";
import { normalizeDetectors } from "../../../src/modules/m4-governance/domain/finding-normalization.js";
import { finishSucceededScanInTx } from "../../../src/modules/m4-governance/infra/scan-observations.repository.js";
import { securityScans } from "../../../src/modules/m4-governance/infra/tables/security-scans.table.js";
import golden from "../../fixtures/slither/chainvault-slither-0.11.6.json" with { type: "json" };
import { fx } from "../fixtures/index.js";
import { m1Ids } from "../stand-ins/m1/ids.js";
import { run128Evidence } from "../stand-ins/m1/run-read.stand-in.js";
import { demoRunId } from "../m1/demo-runs.js";

const projectId = fx.project.chainVault.id;
const blockedRunId = demoRunId(131);

function chainVaultObservations() {
  // Imported, not read from disk: the compiled seed image has no fixtures folder.
  const raw = golden as { results: { detectors: unknown[] } };
  const observations = normalizeDetectors(raw.results.detectors);
  if (!observations) throw new Error("Expected the golden Slither output to normalize");
  return observations;
}

export const demoScansStep: DemoSeedStep = {
  async inspect(tx) {
    const rows = await tx
      .select({ runId: securityScans.runId })
      .from(securityScans)
      .where(eq(securityScans.projectId, projectId));
    return rows.length ? "complete" : "empty";
  },
  async insert(tx) {
    for (const [runId, observations] of [
      [blockedRunId, chainVaultObservations()],
      [m1Ids.run128, []],
    ] as const) {
      const [scan] = await tx
        .insert(securityScans)
        .values({ runId, projectId, commitSha: run128Evidence.commitSha, branch: "main" })
        .returning();
      if (!scan) throw new Error("Expected a demo scan");
      await finishSucceededScanInTx(tx, scan, observations, "0.11.6");
    }
  },
};
