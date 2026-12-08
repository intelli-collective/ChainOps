// C-003 members directory facade (contracts.d.ts §5, DI token MEMBERS_DIRECTORY). No logic here
// (Repository-Structure §public rule 1): every call goes to the application service.
import { Injectable } from "@nestjs/common";
import type { CallContext, m5, ProjectId, Tx, UserId } from "@chainops/contracts";
import type { Tx as DbTx } from "../../../platform/db/database.service.js";
import { MembersDirectoryService } from "../application/members-directory.service.js";

@Injectable()
export class MembersDirectoryFacade implements m5.MembersDirectory {
  constructor(private readonly directory: MembersDirectoryService) {}

  findProjectMemberByEmail(
    ctx: CallContext,
    projectId: ProjectId,
    email: string,
  ): Promise<UserId | null> {
    return this.directory.findProjectMemberByEmail(ctx, projectId, email);
  }

  findProjectMemberByEmailInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
    email: string,
  ): Promise<UserId | null> {
    return this.directory.findProjectMemberByEmailInTx(tx as DbTx, ctx, projectId, email);
  }

  filterCurrentProjectMembers(
    ctx: CallContext,
    projectId: ProjectId,
    userIds: ReadonlyArray<UserId>,
  ): Promise<ReadonlyArray<UserId>> {
    return this.directory.filterCurrentProjectMembers(ctx, projectId, userIds);
  }

  getUserSummaries(
    ctx: CallContext,
    userIds: ReadonlyArray<UserId>,
  ): Promise<ReadonlyMap<UserId, m5.UserSummary>> {
    return this.directory.getUserSummaries(ctx, userIds);
  }
}
