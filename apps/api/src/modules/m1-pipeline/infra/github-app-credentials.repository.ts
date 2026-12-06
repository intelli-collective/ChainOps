import { Injectable } from "@nestjs/common";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import {
  githubAppCredentials,
  githubSetupSessions,
} from "./tables/github-app-credentials.table.js";

export type GithubAppCredentialsRow = typeof githubAppCredentials.$inferSelect;
export type NewGithubAppCredentialsRow = Pick<
  GithubAppCredentialsRow,
  "id" | "appId" | "appSlug" | "clientId" | "clientSecretEnc" | "webhookSecretEnc" | "privateKeyEnc"
>;
export type GithubSetupSessionRow = typeof githubSetupSessions.$inferSelect;

@Injectable()
export class GithubAppCredentialsRepository {
  async findAppInTx(tx: Tx): Promise<GithubAppCredentialsRow | undefined> {
    try {
      const [row] = await tx
        .select()
        .from(githubAppCredentials)
        .where(eq(githubAppCredentials.singletonKey, "default"))
        .limit(1);
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async hasAppInTx(tx: Tx): Promise<boolean> {
    const row = await this.findAppInTx(tx);
    return row !== undefined;
  }

  async insertAppInTx(
    tx: Tx,
    input: NewGithubAppCredentialsRow,
  ): Promise<GithubAppCredentialsRow | undefined> {
    try {
      const [row] = await tx
        .insert(githubAppCredentials)
        .values({
          id: input.id,
          singletonKey: "default",
          appId: input.appId,
          appSlug: input.appSlug,
          clientId: input.clientId,
          clientSecretEnc: input.clientSecretEnc,
          webhookSecretEnc: input.webhookSecretEnc,
          privateKeyEnc: input.privateKeyEnc,
        })
        .onConflictDoNothing({ target: githubAppCredentials.singletonKey })
        .returning();
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async createSetupSessionInTx(
    tx: Tx,
    stateHash: string,
    expiresAt: Date,
  ): Promise<GithubSetupSessionRow | undefined> {
    try {
      const [row] = await tx
        .insert(githubSetupSessions)
        .values({
          singletonKey: "default",
          stateHash,
          expiresAt,
        })
        .onConflictDoUpdate({
          target: githubSetupSessions.singletonKey,
          set: {
            stateHash,
            expiresAt,
            consumedAt: null,
          },
        })
        .returning();
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async consumeSetupSessionInTx(
    tx: Tx,
    stateHash: string,
    now: Date,
  ): Promise<GithubSetupSessionRow | undefined> {
    try {
      const [row] = await tx
        .update(githubSetupSessions)
        .set({ consumedAt: now })
        .where(
          and(
            eq(githubSetupSessions.stateHash, stateHash),
            isNull(githubSetupSessions.consumedAt),
            gt(githubSetupSessions.expiresAt, now),
          ),
        )
        .returning();
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }
}
