// C-030 facade (contracts.d.ts §18, DI token MEMBERSHIP_COMMANDS). No logic here
// (Repository-Structure §public rule 1): every call goes to an application service.
// TEMP-STAND-IN (#114): only `setSelfApproval` is real (#414). The other five methods still fail
// closed until the membership ticket (#151 and the T-M5 member tickets) replaces them.
import { Injectable } from "@nestjs/common";
import type { CallContext, m5, ProjectId, Result } from "@chainops/contracts";
import { SelfApprovalService } from "../application/self-approval.service.js";
import { notReady } from "../application/temp-stand-in.providers.js";

const notImplemented = notReady<m5.MembershipCommands>("MembershipCommands", [
  "removeProjectMember",
  "removeOrgMember",
  "leaveOrganization",
  "changeProjectRole",
  "setRunApprovers",
]);

@Injectable()
export class MembershipCommandsFacade implements m5.MembershipCommands {
  constructor(private readonly selfApproval: SelfApprovalService) {}

  removeProjectMember(...args: Parameters<m5.MembershipCommands["removeProjectMember"]>) {
    return notImplemented.removeProjectMember(...args);
  }
  removeOrgMember(...args: Parameters<m5.MembershipCommands["removeOrgMember"]>) {
    return notImplemented.removeOrgMember(...args);
  }
  leaveOrganization(...args: Parameters<m5.MembershipCommands["leaveOrganization"]>) {
    return notImplemented.leaveOrganization(...args);
  }
  changeProjectRole(...args: Parameters<m5.MembershipCommands["changeProjectRole"]>) {
    return notImplemented.changeProjectRole(...args);
  }
  setRunApprovers(...args: Parameters<m5.MembershipCommands["setRunApprovers"]>) {
    return notImplemented.setRunApprovers(...args);
  }

  setSelfApproval(
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly allow: boolean },
  ): Promise<Result<void>> {
    return this.selfApproval.setSelfApproval(ctx, input);
  }
}
