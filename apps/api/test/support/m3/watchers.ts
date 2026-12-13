// Test-only provider fixtures; SQL across modules is confined to test support (TST-06).
import type { RegistryEntryId, Address, BlockHash, TxHash } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { seedTenancy } from "../m5/permission-real.js";
import { demoReleaseStep, demoEnvironmentsStep, demoEnvironments } from "../m1/demo-release.js";
import { demoDeploymentsStep, demoDeploymentIds } from "../m2/demo-deployments.js";
import { fx } from "../fixtures/index.js";
import { m1Ids } from "../stand-ins/m1/ids.js";

export async function seedWatcherTarget(tx: Tx) {
  await seedTenancy(tx);
  await demoReleaseStep.insert(tx);
  await demoEnvironmentsStep.insert(tx);
  await demoDeploymentsStep.insert(tx);
  const result = await tx.execute<{
    id: RegistryEntryId;
    address: Address;
    deploy_block_number: string;
    deploy_block_hash: BlockHash;
    tx_hash: TxHash;
  }>(
    sql`select id, address, deploy_block_number::text, deploy_block_hash, tx_hash from deploy.registry_entries where deployment_id = ${demoDeploymentIds.confirmed}`,
  );
  const entry = result.rows[0]!;
  return {
    entry,
    projectId: fx.project.chainVault.id,
    artifactId: m1Ids.escrowArtifact,
    runId: m1Ids.run128,
    environment: demoEnvironments.sepolia,
    deploymentId: demoDeploymentIds.confirmed,
  };
}
