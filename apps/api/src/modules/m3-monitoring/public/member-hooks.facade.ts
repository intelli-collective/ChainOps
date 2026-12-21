// C-030 facade (contracts.d.ts §14, DI token MONITORING_MEMBER_HOOKS). No logic here
// (Repository-Structure §public rule 1): the call goes to the application service.
import { Injectable } from "@nestjs/common";
import type { m3 } from "@chainops/contracts";
import { MemberHooksService } from "../application/member-hooks.service.js";

@Injectable()
export class MonitoringMemberHooksFacade implements m3.MonitoringMemberHooks {
  constructor(private readonly hooks: MemberHooksService) {}

  removeRecipientInTx(...args: Parameters<m3.MonitoringMemberHooks["removeRecipientInTx"]>) {
    return this.hooks.removeRecipientInTx(...args);
  }
}
