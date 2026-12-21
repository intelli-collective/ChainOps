// Cross-module fixtures live in test support, never M3 production repositories (TST-06/10).
import type {
  Address,
  CallContext,
  CorrelationId,
  IsoUtcString,
  ProjectId,
  RegistryEntryId,
  TxHash,
  m2,
  m5,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import type { DatabaseService, Tx } from "../../../src/platform/db/database.service.js";
import { AlertRulesService } from "../../../src/modules/m3-monitoring/application/alert-rules.service.js";
import { AlertRulesRepository } from "../../../src/modules/m3-monitoring/infra/alert-rules.repository.js";
import { MembersDirectoryService } from "../../../src/modules/m5-platform/application/members-directory.service.js";
import { MembersRepository } from "../../../src/modules/m5-platform/infra/members.repository.js";
import { projects } from "../../../src/modules/m5-platform/infra/tables/projects.table.js";
import { MembersDirectoryFacade } from "../../../src/modules/m5-platform/public/members-directory.facade.js";
import { realAudit } from "../m5/audit-real.js";
import { realLifecycle } from "../m5/lifecycle-real.js";
import { realPermissions, seedTenancy } from "../m5/permission-real.js";
import { demoReleaseStep, demoEnvironmentsStep } from "../m1/demo-release.js";
import { demoDeploymentsStep, demoDeploymentIds } from "../m2/demo-deployments.js";
import { ArtifactReadServiceStandIn } from "../stand-ins/m1/artifact-read.stand-in.js";
import { RegistryReadStandIn } from "../stand-ins/m2/registry-read.stand-in.js";
import { m1Ids } from "../stand-ins/m1/ids.js";
import { fx } from "../fixtures/index.js";

export const ruleContext: CallContext = {
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  actor: { kind: "user", userId: fx.user.pm.id },
  correlationId: "019ae000-0000-7000-8000-000000000c06" as CorrelationId,
};
export async function seedRuleTarget(tx: Tx) {
  await seedTenancy(tx);
  await demoReleaseStep.insert(tx);
  await demoEnvironmentsStep.insert(tx);
  await demoDeploymentsStep.insert(tx);
  const result = await tx.execute<{ id: RegistryEntryId }>(
    sql`select id from deploy.registry_entries where deployment_id=${demoDeploymentIds.confirmed}`,
  );
  return result.rows[0]!.id;
}
/** A second project of the fixture organization, for "other projects stay untouched" cases. */
export async function seedSecondProject(tx: Tx, projectId: ProjectId): Promise<void> {
  await tx.insert(projects).values({
    id: projectId,
    organizationId: fx.org.chainOpsTeam.id,
    name: "Second project",
    framework: "hardhat",
    createdByUserId: fx.user.owner.id,
  });
}
export function ruleProviders(
  tx: Tx,
  registryEntryId: RegistryEntryId,
): {
  service: AlertRulesService;
  registry: RegistryReadStandIn;
  artifacts: ArtifactReadServiceStandIn;
  audit: m5.AuditService;
  permissions: m5.PermissionService;
  lifecycle: m5.ProjectLifecycleService;
  members: m5.MembersDirectory;
  evidence: m2.ReleaseEvidence;
} {
  const database = {
    db: tx,
    withTransaction: <T>(operation: (inner: Tx) => Promise<T>) =>
      tx.transaction((inner) => operation(inner as Tx)),
  } as unknown as DatabaseService;
  const evidence: m2.ReleaseEvidence = {
    registryEntryId,
    deploymentAttemptId: demoDeploymentIds.confirmed,
    runId: m1Ids.run128,
    artifactId: m1Ids.escrowArtifact,
    environmentId: m1Ids.sepoliaEnvironment,
    network: "sepolia",
    contractName: "Escrow",
    txHash: `0x${"11".repeat(32)}` as TxHash,
    contractAddress: `0x${"c0".repeat(20)}` as Address,
    deployBlockNumber: 100n,
    confirmedAt: "2026-12-13T10:00:00.000Z" as IsoUtcString,
    version: 1,
    lifecycle: "active",
    requestedByUserId: fx.user.pm.id,
  };
  const registry = new RegistryReadStandIn({
    entries: [{ projectId: fx.project.chainVault.id, evidence }],
  });
  const artifacts = new ArtifactReadServiceStandIn();
  const audit = realAudit(tx);
  const permissions = realPermissions(tx);
  const lifecycle = realLifecycle(tx);
  const members = new MembersDirectoryFacade(
    new MembersDirectoryService(database, new MembersRepository()),
  );
  const service = new AlertRulesService(
    database,
    new AlertRulesRepository(),
    registry,
    artifacts,
    members,
    permissions,
    lifecycle,
    audit,
  );
  return { service, registry, artifacts, audit, permissions, lifecycle, members, evidence };
}
