// Offline history fixture only. Paused intentionally: never contact the demo Sepolia environment.
// The real init-watcher handoff is covered separately, with provider stand-ins until #244 lands.
import type { RegistryEntryId, Address, WatcherId } from "@chainops/contracts";
import { and, eq, sql } from "drizzle-orm";
import { toEventSignature, type AbiEvent } from "viem";
import type { DemoSeedStep } from "../../../scripts/demo-seed/provision.js";
import { watchers } from "../../../src/modules/m3-monitoring/infra/tables/watchers.table.js";
import { watcherContexts } from "../../../src/modules/m3-monitoring/infra/tables/watcher-contexts.table.js";
import { watcherSubscriptions } from "../../../src/modules/m3-monitoring/infra/tables/watcher-subscriptions.table.js";
import { demoDeploymentIds } from "../m2/demo-deployments.js";
import { demoEnvironments } from "../m1/demo-release.js";
import { escrowAbi } from "../stand-ins/m1/artifact-read.stand-in.js";
import { escrowArtifactRef } from "../stand-ins/m1/run-read.stand-in.js";
import { fx } from "../fixtures/index.js";

export const demoWatcherId = "019ae000-0000-7000-8000-000000310001" as WatcherId;
const signatures = escrowAbi
  .filter((item) => item.type === "event")
  .map((item) => toEventSignature(item as AbiEvent));
export const demoWatchersStep: DemoSeedStep = {
  async inspect(tx) {
    const rows = await tx.select().from(watchers).where(eq(watchers.id, demoWatcherId));
    const contexts = await tx
      .select()
      .from(watcherContexts)
      .where(eq(watcherContexts.watcherId, demoWatcherId));
    const subscriptions = await tx
      .select()
      .from(watcherSubscriptions)
      .where(eq(watcherSubscriptions.watcherId, demoWatcherId));
    if (!rows.length && !contexts.length && !subscriptions.length) return "empty";
    return rows.length === 1 &&
      rows[0]!.projectId === fx.project.chainVault.id &&
      rows[0]!.environmentId === demoEnvironments.sepolia.id &&
      contexts.length === 1 &&
      contexts[0]!.organizationId === fx.org.chainOpsTeam.id &&
      contexts[0]!.artifactId === escrowArtifactRef.artifactId &&
      signatures.every((signature) => subscriptions.some((row) => row.eventSignature === signature))
      ? "complete"
      : "conflict";
  },
  async insert(tx) {
    const target = await tx.execute<{
      id: RegistryEntryId;
      address: Address;
      deploy_block_number: string;
    }>(
      sql`select id, address, deploy_block_number::text from deploy.registry_entries where deployment_id = ${demoDeploymentIds.confirmed} and project_id = ${fx.project.chainVault.id}`,
    );
    const entry = target.rows[0];
    if (!entry) throw new Error("Demo registered deployment is required before watcher history.");
    const existing = await tx
      .select()
      .from(watchers)
      .where(
        and(
          eq(watchers.registryEntryId, entry.id),
          eq(watchers.projectId, fx.project.chainVault.id),
        ),
      );
    if (existing.length) throw new Error("A watcher already exists for the demo registry entry.");
    await tx.insert(watchers).values({
      id: demoWatcherId,
      projectId: fx.project.chainVault.id,
      registryEntryId: entry.id,
      environmentId: demoEnvironments.sepolia.id,
      chainId: demoEnvironments.sepolia.chainId,
      contractAddress: entry.address,
      state: "paused",
      pauseReason: "user",
      startBlock: BigInt(entry.deploy_block_number),
      confirmations: 2,
      pollIntervalMs: 12000,
      lagThresholdBlocks: 10,
    });
    await tx.insert(watcherContexts).values({
      watcherId: demoWatcherId,
      organizationId: fx.org.chainOpsTeam.id,
      artifactId: escrowArtifactRef.artifactId,
      contractName: escrowArtifactRef.contractName,
    });
    if (signatures.length)
      await tx
        .insert(watcherSubscriptions)
        .values(signatures.map((eventSignature) => ({ watcherId: demoWatcherId, eventSignature })));
  },
};
