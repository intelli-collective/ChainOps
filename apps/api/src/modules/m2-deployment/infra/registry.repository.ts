// M2 repository for deploy.registry_entries (T-30) and C-026 release evidence reads.
import { Injectable } from "@nestjs/common";
import type { ProjectId, RegistryEntryId, UserId } from "@chainops/contracts";
import { and, desc, eq, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { type DeploymentRow } from "./deployments.repository.js";
import { deployments } from "./tables/deployments.table.js";
import { registryEntries } from "./tables/registry-entries.table.js";

export type RegistryEntryRow = typeof registryEntries.$inferSelect;

export interface ReleaseEvidenceRow {
  readonly entry: RegistryEntryRow;
  readonly requestedByUserId: UserId;
  readonly confirmedAt: Date;
}

@Injectable()
export class RegistryRepository {
  async findEvidenceByIdInTx(
    tx: Tx,
    registryEntryId: RegistryEntryId,
  ): Promise<ReleaseEvidenceRow | undefined> {
    try {
      const [row] = await tx
        .select({
          entry: registryEntries,
          requestedByUserId: deployments.requestedByUserId,
          confirmedAt: sql<Date>`coalesce(${deployments.confirmedAt}, ${registryEntries.registeredAt})`,
        })
        .from(registryEntries)
        .innerJoin(deployments, eq(registryEntries.deploymentId, deployments.id))
        .where(eq(registryEntries.id, registryEntryId))
        .limit(1);
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async listActiveEvidenceByProjectInTx(
    tx: Tx,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<ReleaseEvidenceRow>> {
    try {
      const effectiveConfirmedAt = sql<Date>`coalesce(${deployments.confirmedAt}, ${registryEntries.registeredAt})`;
      return await tx
        .select({
          entry: registryEntries,
          requestedByUserId: deployments.requestedByUserId,
          confirmedAt: effectiveConfirmedAt,
        })
        .from(registryEntries)
        .innerJoin(deployments, eq(registryEntries.deploymentId, deployments.id))
        .where(and(eq(registryEntries.projectId, projectId), eq(registryEntries.status, "active")))
        .orderBy(
          desc(effectiveConfirmedAt),
          desc(registryEntries.version),
          desc(registryEntries.id),
        );
    } catch {
      throw new UnavailableError("database");
    }
  }

  async listDeploymentsNewestFirstInTx(
    tx: Tx,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<DeploymentRow>> {
    try {
      return await tx
        .select()
        .from(deployments)
        .where(eq(deployments.projectId, projectId))
        .orderBy(desc(deployments.createdAt), desc(deployments.id));
    } catch {
      throw new UnavailableError("database");
    }
  }

  async listEntriesByProjectInTx(
    tx: Tx,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<RegistryEntryRow>> {
    try {
      return await tx
        .select()
        .from(registryEntries)
        .where(eq(registryEntries.projectId, projectId))
        .orderBy(
          desc(registryEntries.registeredAt),
          desc(registryEntries.version),
          desc(registryEntries.id),
        );
    } catch {
      throw new UnavailableError("database");
    }
  }

  async findEntryByIdInProjectInTx(
    tx: Tx,
    projectId: ProjectId,
    entryId: RegistryEntryId,
  ): Promise<RegistryEntryRow | undefined> {
    try {
      const [row] = await tx
        .select()
        .from(registryEntries)
        .where(and(eq(registryEntries.id, entryId), eq(registryEntries.projectId, projectId)))
        .limit(1);
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }
}
