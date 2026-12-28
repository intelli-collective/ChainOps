import { Injectable } from "@nestjs/common";
import type {
  GitHubInstallationId,
  OrganizationId,
  ProjectId,
  RepositoryId,
} from "@chainops/contracts";
import { and, count, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { githubInstallations } from "./tables/github-installations.table.js";
import { grantedRepositories } from "./tables/granted-repositories.table.js";
import { repositories } from "./tables/repositories.table.js";

export type GithubInstallationRecord = typeof githubInstallations.$inferSelect;
export type RepositoryRecord = typeof repositories.$inferSelect;

export interface ProjectSourceRow {
  readonly repository: RepositoryRecord;
  readonly installationStatus: GithubInstallationRecord["status"];
  readonly githubInstallationId: bigint;
}

export interface LinkedRepository {
  readonly repositoryId: RepositoryId;
  readonly githubRepoId: bigint;
  readonly projectId: ProjectId;
}

export type GrantedRepositoryValues = Pick<
  typeof grantedRepositories.$inferSelect,
  "githubRepoId" | "fullName" | "defaultBranch"
>;

export interface OrgRepository {
  readonly fullName: string;
  readonly defaultBranch: string;
  readonly githubInstallationId: bigint;
  readonly linked: boolean;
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

  /**
   * The same row, locked until the transaction ends. Listing and linking both take it, so a
   * listing can't give a repository a new ID while a project creation is linking it.
   */
  async lockActiveInstallationForOrgInTx(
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
        .limit(1)
        .for("no key update");
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  /** Every repository a project linked through this installation, whatever its status. */
  async listByInstallationInTx(
    tx: Tx,
    installationId: GitHubInstallationId,
  ): Promise<ReadonlyArray<RepositoryRecord>> {
    try {
      return await tx
        .select()
        .from(repositories)
        .where(eq(repositories.installationId, installationId));
    } catch {
      throw new UnavailableError("database");
    }
  }

  async setInstallationStatusInTx(
    tx: Tx,
    installationId: GitHubInstallationId,
    status: GithubInstallationRecord["status"],
  ): Promise<void> {
    try {
      await tx
        .update(githubInstallations)
        .set({
          status,
          disconnectedAt:
            status === "disconnected"
              ? sql`coalesce(${githubInstallations.disconnectedAt}, now())`
              : null,
          updatedAt: new Date(),
        })
        .where(eq(githubInstallations.id, installationId));
    } catch {
      throw new UnavailableError("database");
    }
  }

  async disconnectRepositoriesInTx(
    tx: Tx,
    ids: ReadonlyArray<RepositoryId>,
    lastError: string,
  ): Promise<void> {
    if (ids.length === 0) return;
    try {
      await tx
        .update(repositories)
        .set({ status: "disconnected", lastError, updatedAt: new Date() })
        .where(inArray(repositories.id, [...ids]));
    } catch {
      throw new UnavailableError("database");
    }
  }

  /** `false`: another project connected this GitHub repository in the meantime (T-14). */
  async reconnectRepositoryInTx(tx: Tx, repository: RepositoryRecord): Promise<boolean> {
    try {
      const [taken] = await tx
        .select({ id: repositories.id })
        .from(repositories)
        .where(
          and(
            eq(repositories.githubRepoId, repository.githubRepoId),
            eq(repositories.status, "connected"),
          ),
        )
        .limit(1);
      if (taken) return false;
      await tx
        .update(repositories)
        .set({ status: "connected", lastError: null, updatedAt: new Date() })
        .where(eq(repositories.id, repository.id));
      return true;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async setRepositoryErrorInTx(tx: Tx, id: RepositoryId, lastError: string): Promise<void> {
    try {
      await tx
        .update(repositories)
        .set({ lastError, updatedAt: new Date() })
        .where(eq(repositories.id, id));
    } catch {
      throw new UnavailableError("database");
    }
  }

  /** Forgets listed-but-unlinked repositories GitHub no longer grants. */
  async pruneGrantedInTx(
    tx: Tx,
    installationId: GitHubInstallationId,
    keep: ReadonlyArray<bigint>,
  ): Promise<void> {
    const own = eq(grantedRepositories.installationId, installationId);
    try {
      await tx
        .delete(grantedRepositories)
        .where(
          keep.length === 0
            ? own
            : and(own, notInArray(grantedRepositories.githubRepoId, [...keep])),
        );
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

  /** Connected rows only: a disconnected row does not reserve the GitHub repository (T-14). */
  async listLinkedByInstallationInTx(
    tx: Tx,
    installationId: GitHubInstallationId,
  ): Promise<ReadonlyArray<LinkedRepository>> {
    try {
      return await tx
        .select({
          repositoryId: repositories.id,
          githubRepoId: repositories.githubRepoId,
          projectId: repositories.projectId,
        })
        .from(repositories)
        .where(
          and(
            eq(repositories.installationId, installationId),
            eq(repositories.status, "connected"),
          ),
        );
    } catch {
      throw new UnavailableError("database");
    }
  }

  /** Gives every listed repository a stable ID and refreshes its details. Hold the installation lock. */
  async upsertGrantedInTx(
    tx: Tx,
    installationId: GitHubInstallationId,
    granted: ReadonlyArray<GrantedRepositoryValues>,
  ): Promise<ReadonlyMap<bigint, RepositoryId>> {
    if (granted.length === 0) return new Map();
    try {
      const rows = await tx
        .insert(grantedRepositories)
        .values(
          granted.map(({ githubRepoId, fullName, defaultBranch }) => ({
            installationId,
            githubRepoId,
            fullName,
            defaultBranch,
          })),
        )
        .onConflictDoUpdate({
          target: [grantedRepositories.installationId, grantedRepositories.githubRepoId],
          set: {
            fullName: sql`excluded.full_name`,
            defaultBranch: sql`excluded.default_branch`,
            updatedAt: sql`now()`,
          },
        })
        .returning({ id: grantedRepositories.id, githubRepoId: grantedRepositories.githubRepoId });
      return new Map(rows.map((row) => [row.githubRepoId, row.id]));
    } catch {
      throw new UnavailableError("database");
    }
  }

  /** A repository of this organization's connected installation, linked to a project or not. */
  async findForOrgInTx(
    tx: Tx,
    organizationId: OrganizationId,
    repositoryId: RepositoryId,
  ): Promise<OrgRepository | undefined> {
    const connected = and(
      eq(githubInstallations.organizationId, organizationId),
      eq(githubInstallations.status, "connected"),
      isNull(githubInstallations.unlinkedAt),
    );
    try {
      const [granted] = await tx
        .select({
          fullName: grantedRepositories.fullName,
          defaultBranch: grantedRepositories.defaultBranch,
          githubInstallationId: githubInstallations.githubInstallationId,
        })
        .from(grantedRepositories)
        .innerJoin(
          githubInstallations,
          eq(grantedRepositories.installationId, githubInstallations.id),
        )
        .where(and(eq(grantedRepositories.id, repositoryId), connected));
      if (granted) return { ...granted, linked: false };
      const [linked] = await tx
        .select({
          fullName: repositories.fullName,
          defaultBranch: repositories.defaultBranch,
          githubInstallationId: githubInstallations.githubInstallationId,
        })
        .from(repositories)
        .innerJoin(githubInstallations, eq(repositories.installationId, githubInstallations.id))
        .where(
          and(eq(repositories.id, repositoryId), eq(repositories.status, "connected"), connected),
        );
      return linked && { ...linked, linked: true };
    } catch {
      throw new UnavailableError("database");
    }
  }

  /**
   * Moves a granted repository to the project with the same ID. The installation lock makes a
   * second creation wait, then find the repository linked; the T-14 partial unique index covers
   * the same GitHub repository reached through another installation row.
   */
  async linkGrantedInTx(
    tx: Tx,
    organizationId: OrganizationId,
    projectId: ProjectId,
    repositoryId: RepositoryId,
  ): Promise<"linked" | "already_linked" | "not_granted"> {
    try {
      const installation = await this.lockActiveInstallationForOrgInTx(tx, organizationId);
      if (installation?.status !== "connected") return "not_granted";
      const [granted] = await tx
        .select()
        .from(grantedRepositories)
        .where(
          and(
            eq(grantedRepositories.id, repositoryId),
            eq(grantedRepositories.installationId, installation.id as GitHubInstallationId),
          ),
        );
      if (!granted) {
        const existing = await this.findForOrgInTx(tx, organizationId, repositoryId);
        return existing?.linked ? "already_linked" : "not_granted";
      }
      const { id, installationId, githubRepoId, fullName, defaultBranch } = granted;
      const [linked] = await tx
        .insert(repositories)
        .values({
          id,
          projectId,
          installationId,
          githubRepoId,
          fullName,
          defaultBranch,
          status: "connected",
        })
        .onConflictDoNothing({
          target: repositories.githubRepoId,
          where: sql`${repositories.status} = 'connected'`,
        })
        .returning({ id: repositories.id });
      if (!linked) return "already_linked";
      await tx.delete(grantedRepositories).where(eq(grantedRepositories.id, id));
      return "linked";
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
          githubInstallationId: githubInstallations.githubInstallationId,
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
