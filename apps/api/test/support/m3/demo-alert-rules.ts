// Development-only offline rule configuration. It is disabled and emits no alert or job.
import type { AlertRuleId, ArtifactId, RegistryEntryId } from "@chainops/contracts";
import { eq, sql } from "drizzle-orm";
import type { DemoSeedStep } from "../../../scripts/demo-seed/provision.js";
import { alertRules } from "../../../src/modules/m3-monitoring/infra/tables/alert-rules.table.js";
import { fx } from "../fixtures/index.js";
import { demoDeploymentIds } from "../m2/demo-deployments.js";

export const demoAlertRuleId = "019ae000-0000-7000-8000-000000030001" as AlertRuleId;
export const demoAlertRulesStep: DemoSeedStep = {
  async inspect(tx) {
    const [row] = await tx
      .select({ projectId: alertRules.projectId })
      .from(alertRules)
      .where(eq(alertRules.id, demoAlertRuleId));
    if (!row) return "empty";
    // Preserve legitimate user edits and status changes on subsequent seed runs.
    return row.projectId === fx.project.chainVault.id ? "complete" : "conflict";
  },
  async insert(tx) {
    const result = await tx.execute<{
      id: RegistryEntryId;
      artifactId: ArtifactId;
      contractName: string;
      address: string;
    }>(
      sql`select id,artifact_id as "artifactId",contract_name as "contractName",address from deploy.registry_entries
        where deployment_id=${demoDeploymentIds.confirmed} and project_id=${fx.project.chainVault.id}`,
    );
    const target = result.rows[0];
    if (!target) throw new Error("Demo Registry history must be provisioned before the demo rule.");
    await tx.insert(alertRules).values({
      id: demoAlertRuleId,
      projectId: fx.project.chainVault.id,
      registryEntryId: target.id,
      artifactId: target.artifactId,
      contractName: target.contractName,
      contractAddress: target.address,
      name: "Released event volume",
      description: "Offline rule configuration for local development.",
      severity: "warning",
      eventSignature: "Released(uint256)",
      threshold: 500n,
      windowMinutes: 60,
      enabled: false,
      defaultRecipients: true,
      version: 1,
      createdByUserId: fx.user.owner.id,
    });
  },
};
