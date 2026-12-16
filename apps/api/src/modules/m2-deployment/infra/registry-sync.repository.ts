// M2 repository for registering confirmed deployments into deploy.registry_entries (T-30, ADR-025 rules 6-7).
import { Injectable } from "@nestjs/common";
import type {
  Address,
  ArtifactId,
  BlockHash,
  DeploymentAttemptId,
  EnvironmentId,
  Network,
  ProjectId,
  RegistryEntryId,
  RunId,
  TxHash,
} from "@chainops/contracts";
import { and, eq, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { type DeploymentRow } from "./deployments.repository.js";
import { deployments } from "./tables/deployments.table.js";
import { registryEntries } from "./tables/registry-entries.table.js";

export type RegistryEntryRow = typeof registryEntries.$inferSelect;

export interface RegisterEntryInput {
  readonly projectId: ProjectId;
  readonly deploymentId: DeploymentAttemptId;
  readonly runId: RunId;
  readonly artifactId: ArtifactId;
  readonly environmentId: EnvironmentId;
  readonly network: Network;
  readonly chainId: bigint;
  readonly contractName: string;
  readonly address: Address;
  readonly txHash: TxHash;
  readonly deployBlockNumber: bigint;
  readonly deployBlockHash: BlockHash;
}

export interface RegisterEntryResult {
  readonly entry: RegistryEntryRow;
  readonly supersededEntryId: RegistryEntryId | null;
}

@Injectable()
export class RegistrySyncRepository {
  async findExistingEntryByDeploymentInTx(
    tx: Tx,
    projectId: ProjectId,
    deploymentId: DeploymentAttemptId,
  ): Promise<RegistryEntryRow | undefined> {
    try {
      const [row] = await tx
        .select()
        .from(registryEntries)
        .where(
          and(
            eq(registryEntries.projectId, projectId),
            eq(registryEntries.deploymentId, deploymentId),
          ),
        )
        .limit(1);
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async markSyncRegisteredInTx(tx: Tx, row: DeploymentRow): Promise<boolean> {
    try {
      const updated = await tx
        .update(deployments)
        .set({
          registrySyncStatus: "registered",
          registrySyncError: null,
          updatedAt: sql`now()`,
        })
        .where(
          and(
            eq(deployments.projectId, row.projectId),
            eq(deployments.id, row.id),
            eq(deployments.status, "confirmed"),
            eq(deployments.registrySyncStatus, "sync_pending"),
          ),
        )
        .returning({ id: deployments.id });
      return updated.length === 1;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async markSyncFailedInTx(
    tx: Tx,
    projectId: ProjectId,
    deploymentId: DeploymentAttemptId,
  ): Promise<boolean> {
    try {
      const updated = await tx
        .update(deployments)
        .set({
          registrySyncStatus: "sync_failed",
          registrySyncError: "Registry sync failed.",
          updatedAt: sql`now()`,
        })
        .where(
          and(
            eq(deployments.projectId, projectId),
            eq(deployments.id, deploymentId),
            eq(deployments.status, "confirmed"),
            eq(deployments.registrySyncStatus, "sync_pending"),
          ),
        )
        .returning({ id: deployments.id });
      return updated.length === 1;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async registerEntryInTx(tx: Tx, input: RegisterEntryInput): Promise<RegisterEntryResult> {
    try {
      // Serialize version assignment and active-entry supersession per (project, environment, contractName).
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`${input.projectId}:${input.environmentId}`}), hashtext(${input.contractName}))`,
      );

      const [maxRow] = await tx
        .select({
          maxVersion: sql<number>`coalesce(max(${registryEntries.version}), 0)::int`,
        })
        .from(registryEntries)
        .where(
          and(
            eq(registryEntries.projectId, input.projectId),
            eq(registryEntries.environmentId, input.environmentId),
            eq(registryEntries.contractName, input.contractName),
          ),
        );
      const nextVersion = (maxRow?.maxVersion ?? 0) + 1;

      // Supersede any existing active entry before inserting the new active entry (unique partial index).
      // Leave local_network_reset entries untouched (ADR-025 rule 7.3).
      const [superseded] = await tx
        .update(registryEntries)
        .set({
          status: "superseded",
          supersededAt: sql`now()`,
          updatedAt: sql`now()`,
        })
        .where(
          and(
            eq(registryEntries.projectId, input.projectId),
            eq(registryEntries.environmentId, input.environmentId),
            eq(registryEntries.contractName, input.contractName),
            eq(registryEntries.status, "active"),
          ),
        )
        .returning({ id: registryEntries.id });

      const [created] = await tx
        .insert(registryEntries)
        .values({
          projectId: input.projectId,
          deploymentId: input.deploymentId,
          runId: input.runId,
          artifactId: input.artifactId,
          environmentId: input.environmentId,
          network: input.network,
          chainId: input.chainId,
          contractName: input.contractName,
          version: nextVersion,
          address: input.address.toLowerCase() as Address,
          txHash: input.txHash,
          deployBlockNumber: input.deployBlockNumber,
          deployBlockHash: input.deployBlockHash,
          status: "active",
        })
        .returning();

      if (!created) {
        throw new UnavailableError("database");
      }

      if (superseded) {
        await tx
          .update(registryEntries)
          .set({
            supersededByEntryId: created.id,
            updatedAt: sql`now()`,
          })
          .where(eq(registryEntries.id, superseded.id));
      }

      return {
        entry: created,
        supersededEntryId: superseded?.id ?? null,
      };
    } catch (error) {
      if (error instanceof UnavailableError) throw error;
      throw new UnavailableError("database");
    }
  }
}
