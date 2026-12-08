// C-003 members directory (ADR-028 rule 5.3) and C-033 pusher matching (ADR-026 rule 12.2,
// ADR-018 rule 3.5). Read-only. "Not found" is an empty answer, never an error (C-003); only a
// database failure throws UnavailableError.
import { Injectable } from "@nestjs/common";
import type { CallContext, m5, ProjectId, UserId } from "@chainops/contracts";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { normalizeEmail } from "../domain/sign-up.rules.js";
import { MembersRepository } from "../infra/members.repository.js";

@Injectable()
export class MembersDirectoryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly members: MembersRepository,
  ) {}

  /**
   * Matches the pusher's e-mail against CURRENT members of that project only (C-033). An
   * e-mail that belongs to nobody, to a former member, or to a member of another project gives
   * `null`, so the run author stays null and no personal notification goes out (OQ-28).
   * ASSUMPTION: scoped to `ctx.organizationId`; a project of another organization has no match.
   * Archived projects still match: the ingress decides what to do with an archived project.
   */
  findProjectMemberByEmail(
    ctx: CallContext,
    projectId: ProjectId,
    email: string,
  ): Promise<UserId | null> {
    return this.matchProjectMember(ctx, projectId, email);
  }

  findProjectMemberByEmailInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
    email: string,
  ): Promise<UserId | null> {
    return this.matchProjectMember(ctx, projectId, email, tx);
  }

  private async matchProjectMember(
    ctx: CallContext,
    projectId: ProjectId,
    email: string,
    tx?: Tx,
  ): Promise<UserId | null> {
    const normalized = normalizeEmail(email);
    // A blank pusher e-mail can never be a member's e-mail (T-01 forbids it): skip the query.
    if (normalized === "") return null;
    const scope = { organizationId: ctx.organizationId, projectId };
    const userId = await this.read(
      (transaction) => this.members.findMemberByEmailInTx(transaction, scope, normalized),
      tx,
    );
    return userId ?? null;
  }

  /** Keeps the input order (and any repeats), like the stand-in; the query itself is one read. */
  async filterCurrentProjectMembers(
    ctx: CallContext,
    projectId: ProjectId,
    userIds: ReadonlyArray<UserId>,
  ): Promise<ReadonlyArray<UserId>> {
    const scope = { organizationId: ctx.organizationId, projectId };
    const current = await this.read((tx) =>
      this.members.filterMembersInTx(tx, scope, [...new Set(userIds)]),
    );
    return userIds.filter((id) => current.has(id));
  }

  /**
   * ASSUMPTION: not limited to the caller's organization, because a removed user must still
   * resolve for history screens (C-003) and M5 keeps no membership history to check against.
   * It returns only ID, name and e-mail; user IDs are not guessable (UUIDv7) and come from rows
   * the caller already read inside its own tenant.
   */
  async getUserSummaries(
    _ctx: CallContext,
    userIds: ReadonlyArray<UserId>,
  ): Promise<ReadonlyMap<UserId, m5.UserSummary>> {
    const rows = await this.read((tx) => this.members.findSummariesInTx(tx, [...new Set(userIds)]));
    return new Map(
      rows.map((row) => [
        row.id,
        { userId: row.id, displayName: row.fullName, email: row.email } satisfies m5.UserSummary,
      ]),
    );
  }

  /** A caller may reuse its transaction. Read failures surface as unavailable in both cases. */
  private async read<T>(operation: (tx: Tx) => Promise<T>, tx?: Tx): Promise<T> {
    try {
      if (tx) return await operation(tx);
      return await this.database.db.transaction(async (transaction) =>
        operation(transaction as Tx),
      );
    } catch (error) {
      throw new UnavailableError("database", { cause: error });
    }
  }
}
