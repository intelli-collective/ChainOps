import { Injectable } from "@nestjs/common";
import type { GitHubInstallationId, OrganizationId, ProjectId } from "@chainops/contracts";
import { and, count, eq, isNull } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { githubInstallations } from "./tables/github-installations.table.js";
import { repositories } from "./tables/repositories.table.js";

export type GithubInstallationRecord = typeof githubInstallations.$inferSelect;
export type RepositoryRecord = typeof repositories.$inferSelect;

export interface ProjectSourceRow {
  readonly repository: RepositoryRecord;
  readonly installationStatus: GithubInstallationRecord["status"];
}

@Injectable()
export class GithubRepositoriesRepository {
  async findActiveInstallationForOrgInTx(
    tx: Tx,
    organizationId: OrganizationId,
  ): Promise<GithubInstallationRecord | undefined> {
    try {
      const [row] = await tx
        .select()
        .from(githubInstallations)
        .where(
          and(
            eq(githubInstallations.organizationId, organizationId),
            isNull(githubInstallations.unlinkedAt),
          ),
        )
        .limit(1);
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async countConnectedRepositoriesInTx(
    tx: Tx,
    installationId: GitHubInstallationId,
  ): Promise<number> {
    try {
      const [row] = await tx
        .select({ total: count() })
        .from(repositories)
        .where(
          and(
            eq(repositories.installationId, installationId),
            eq(repositories.status, "connected"),
          ),
        );
      return Number(row?.total ?? 0);
    } catch {
      throw new UnavailableError("database");
    }
  }

  async listLinkedByInstallationInTx(
    tx: Tx,
    installationId: GitHubInstallationId,
  ): Promise<ReadonlyArray<{ readonly githubRepoId: bigint; readonly projectId: ProjectId }>> {
    try {
      return await tx
        .select({
          githubRepoId: repositories.githubRepoId,
          projectId: repositories.projectId,
        })
        .from(repositories)
        .where(eq(repositories.installationId, installationId));
    } catch {
      throw new UnavailableError("database");
    }
  }

  async findProjectSourceInTx(tx: Tx, projectId: ProjectId): Promise<ProjectSourceRow | undefined> {
    try {
      const [row] = await tx
        .select({
          repository: repositories,
          installationStatus: githubInstallations.status,
        })
        .from(repositories)
        .innerJoin(githubInstallations, eq(repositories.installationId, githubInstallations.id))
        .where(eq(repositories.projectId, projectId))
        .limit(1);
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }
}
