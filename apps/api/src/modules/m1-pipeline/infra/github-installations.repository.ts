import { Injectable } from "@nestjs/common";
import type { GithubRepoAccess, OrganizationId, UserId } from "@chainops/contracts";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { githubInstallations, githubInstallStates } from "./tables/github-installations.table.js";

export type GithubInstallationRow = typeof githubInstallations.$inferSelect;
export type GithubInstallStateRow = typeof githubInstallStates.$inferSelect;

export interface CreateInstallStateInput {
  readonly organizationId: OrganizationId;
  readonly userId: UserId;
  readonly sessionId: string;
  readonly stateHash: string;
  readonly expiresAt: Date;
}

export interface UpsertInstallationInput {
  readonly organizationId: OrganizationId;
  readonly githubInstallationId: bigint;
  readonly githubAccountLogin: string;
  readonly repoAccess: GithubRepoAccess;
  readonly connectedByUserId: UserId;
}

@Injectable()
export class GithubInstallationsRepository {
  async createStateInTx(tx: Tx, input: CreateInstallStateInput): Promise<GithubInstallStateRow> {
    try {
      const [row] = await tx
        .insert(githubInstallStates)
        .values({
          organizationId: input.organizationId,
          userId: input.userId,
          sessionId: input.sessionId,
          stateHash: input.stateHash,
          expiresAt: input.expiresAt,
        })
        .returning();
      return row!;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async consumeStateInTx(
    tx: Tx,
    input: {
      readonly stateHash: string;
      readonly organizationId: OrganizationId;
      readonly userId: UserId;
      readonly sessionId: string;
      readonly now: Date;
    },
  ): Promise<GithubInstallStateRow | undefined> {
    try {
      const [row] = await tx
        .update(githubInstallStates)
        .set({ consumedAt: input.now })
        .where(
          and(
            eq(githubInstallStates.stateHash, input.stateHash),
            eq(githubInstallStates.organizationId, input.organizationId),
            eq(githubInstallStates.userId, input.userId),
            eq(githubInstallStates.sessionId, input.sessionId),
            isNull(githubInstallStates.consumedAt),
            gt(githubInstallStates.expiresAt, input.now),
          ),
        )
        .returning();
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async findActiveByGithubIdInTx(
    tx: Tx,
    githubInstallationId: bigint,
  ): Promise<GithubInstallationRow | undefined> {
    try {
      const [row] = await tx
        .select()
        .from(githubInstallations)
        .where(
          and(
            eq(githubInstallations.githubInstallationId, githubInstallationId),
            isNull(githubInstallations.unlinkedAt),
          ),
        )
        .limit(1);
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async findActiveForOrgInTx(
    tx: Tx,
    organizationId: OrganizationId,
  ): Promise<GithubInstallationRow | undefined> {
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

  async linkForOrgInTx(
    tx: Tx,
    input: UpsertInstallationInput,
  ): Promise<GithubInstallationRow | undefined> {
    try {
      const existingForOrg = await this.findActiveForOrgInTx(tx, input.organizationId);
      if (existingForOrg) {
        const [updated] = await tx
          .update(githubInstallations)
          .set({
            githubInstallationId: input.githubInstallationId,
            githubAccountLogin: input.githubAccountLogin,
            repoAccess: input.repoAccess,
            status: "connected",
            connectedByUserId: input.connectedByUserId,
            disconnectedAt: null,
            updatedAt: new Date(),
          })
          .where(eq(githubInstallations.id, existingForOrg.id))
          .returning();
        return updated;
      }

      const [inserted] = await tx
        .insert(githubInstallations)
        .values({
          organizationId: input.organizationId,
          githubInstallationId: input.githubInstallationId,
          githubAccountLogin: input.githubAccountLogin,
          repoAccess: input.repoAccess,
          status: "connected",
          connectedByUserId: input.connectedByUserId,
        })
        .onConflictDoNothing()
        .returning();
      return inserted;
    } catch {
      throw new UnavailableError("database");
    }
  }
}
