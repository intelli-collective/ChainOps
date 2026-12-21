// C-030 facade (contracts.d.ts §18, DI token MEMBERSHIP_COMMANDS). No logic here
// (Repository-Structure §public rule 1): every call goes to an application service.
// TEMP-STAND-IN (#114): `setRunApprovers` still fails closed until #151 replaces it.
import { Injectable } from "@nestjs/common";
import type { CallContext, m5, ProjectId, Result } from "@chainops/contracts";
import { MembershipService } from "../application/membership.service.js";
import { SelfApprovalService } from "../application/self-approval.service.js";
import { notReady } from "../application/temp-stand-in.providers.js";

const notImplemented = notReady<m5.MembershipCommands>("MembershipCommands", ["setRunApprovers"]);

@Injectable()
export class MembershipCommandsFacade implements m5.MembershipCommands {
  constructor(
    private readonly memberships: MembershipService,
    private readonly selfApproval: SelfApprovalService,
  ) {}

  removeProjectMember(...args: Parameters<m5.MembershipCommands["removeProjectMember"]>) {
    return this.memberships.removeProjectMember(...args);
  }
  removeOrgMember(...args: Parameters<m5.MembershipCommands["removeOrgMember"]>) {
    return this.memberships.removeOrgMember(...args);
  }
  leaveOrganization(...args: Parameters<m5.MembershipCommands["leaveOrganization"]>) {
    return this.memberships.leaveOrganization(...args);
  }
  changeProjectRole(...args: Parameters<m5.MembershipCommands["changeProjectRole"]>) {
    return this.memberships.changeProjectRole(...args);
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
