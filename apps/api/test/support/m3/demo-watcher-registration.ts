// Fixtures for #288 Add Contract / Remove. `monitor.watchers` has real FKs on `registry_entry_id`
// and `environment_id` (0026), so the registry-evidence stand-in must point at real
// `deploy.registry_entries` / `pipeline.environments` rows, not invented IDs.
import type {
  Address,
  BlockHash,
  ChainId,
  IsoUtcString,
  RegistryEntryId,
  TxHash,
  m1,
  m2,
} from "@chainops/contracts";
import { eq } from "drizzle-orm";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { registryEntries } from "../../../src/modules/m2-deployment/infra/tables/registry-entries.table.js";
import { demoDeploymentIds } from "../m2/demo-deployments.js";
import { demoEnvironments } from "../m1/demo-release.js";
import { m1Ids } from "../stand-ins/m1/ids.js";
import { fx } from "../fixtures/index.js";

type EnvironmentDescriptor = m1.EnvironmentDescriptor;
type ReleaseEvidence = m2.ReleaseEvidence;

/**
 * `EnvironmentDescriptor`s for the two real `pipeline.environments` rows `seedRuleTarget` already
 * seeds (`demoEnvironments`), so `m1.ENVIRONMENT_READ_SERVICE` agrees with the FK-checked DB state
 * instead of the stand-in's own default (differently-ID'd) Local/Sepolia pair.
 */
export function registrationEnvironments(): readonly EnvironmentDescriptor[] {
  return [
    {
      id: demoEnvironments.local.id,
      projectId: fx.project.chainVault.id,
      name: demoEnvironments.local.name,
      network: demoEnvironments.local.network,
      chainId: Number(demoEnvironments.local.chainId) as ChainId,
      confirmations: demoEnvironments.local.confirmations,
      explorerUrl: null,
      watcherAutoStart: true,
      walletAddress: demoEnvironments.local.walletAddress as Address,
      walletId: demoEnvironments.local.walletId as EnvironmentDescriptor["walletId"],
      walletGeneration: 1,
      connectionStatus: "reachable",
      deploymentRulesSummary: "System approval allowed",
    },
    {
      id: demoEnvironments.sepolia.id,
      projectId: fx.project.chainVault.id,
      name: demoEnvironments.sepolia.name,
      network: demoEnvironments.sepolia.network,
      chainId: Number(demoEnvironments.sepolia.chainId) as ChainId,
      confirmations: demoEnvironments.sepolia.confirmations,
      explorerUrl: null,
      watcherAutoStart: true,
      walletAddress: demoEnvironments.sepolia.walletAddress as Address,
      walletId: demoEnvironments.sepolia.walletId as EnvironmentDescriptor["walletId"],
      walletGeneration: 1,
      connectionStatus: "reachable",
      deploymentRulesSummary: "Human approval required",
    },
  ];
}

/** Evidence for the demo watcher's own entry (`demoDeploymentIds.confirmed`): already watched. */
export function confirmedReleaseEvidence(registryEntryId: RegistryEntryId): ReleaseEvidence {
  return {
    registryEntryId,
    deploymentAttemptId: demoDeploymentIds.confirmed,
    runId: m1Ids.run128,
    artifactId: m1Ids.escrowArtifact,
    environmentId: demoEnvironments.sepolia.id,
    network: "sepolia",
    contractName: "Escrow",
    txHash: `0x${"a1".repeat(32)}` as TxHash,
    contractAddress: `0x${"c0".repeat(20)}` as Address,
    deployBlockNumber: 7842051n,
    confirmedAt: "2026-12-07T10:00:47.000Z" as IsoUtcString,
    version: 1,
    lifecycle: "active",
    requestedByUserId: fx.user.pm.id,
  };
}

/** A second, not-yet-watched registry entry, for the "fresh Add Contract" test case. */
export const freshRegistryEntryId = "019ae000-0000-7000-8000-000000330001" as RegistryEntryId;

export async function seedFreshRegistryEntry(tx: Tx) {
  const existing = await tx
    .select({ id: registryEntries.id })
    .from(registryEntries)
    .where(eq(registryEntries.id, freshRegistryEntryId));
  if (existing.length) return;
  await tx.insert(registryEntries).values({
    id: freshRegistryEntryId,
    projectId: fx.project.chainVault.id,
    deploymentId: demoDeploymentIds.pending,
    runId: m1Ids.run128,
    artifactId: m1Ids.escrowArtifact,
    environmentId: demoEnvironments.local.id,
    network: "local_hardhat",
    chainId: 31337n,
    contractName: "Escrow",
    version: 1,
    address: `0x${"c1".repeat(20)}` as Address,
    txHash: `0x${"a4".repeat(32)}` as TxHash,
    deployBlockNumber: 100n,
    deployBlockHash: `0x${"bc".repeat(32)}` as BlockHash,
  });
}

export function freshReleaseEvidence(): ReleaseEvidence {
  return {
    registryEntryId: freshRegistryEntryId,
    deploymentAttemptId: demoDeploymentIds.pending,
    runId: m1Ids.run128,
    artifactId: m1Ids.escrowArtifact,
    environmentId: demoEnvironments.local.id,
    network: "local_hardhat",
    contractName: "Escrow",
    txHash: `0x${"a4".repeat(32)}` as TxHash,
    contractAddress: `0x${"c1".repeat(20)}` as Address,
    deployBlockNumber: 100n,
    confirmedAt: "2026-12-10T10:00:00.000Z" as IsoUtcString,
    version: 1,
    lifecycle: "active",
    requestedByUserId: fx.user.pm.id,
  };
}

/**
 * Error-Codes.md M3_REGISTRY_ENTRY_NOT_WATCHABLE: "Add Contract for a Registry entry marked Local
 * network reset." No real `deploy.registry_entries` row needed: `addContract` rejects this
 * before the transaction that would otherwise need the FK.
 */
export const resetRegistryEntryId = "019ae000-0000-7000-8000-000000330099" as RegistryEntryId;

export function resetReleaseEvidence(): ReleaseEvidence {
  return {
    ...freshReleaseEvidence(),
    registryEntryId: resetRegistryEntryId,
    lifecycle: "local_network_reset",
  };
}
