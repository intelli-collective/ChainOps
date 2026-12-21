// The C-030 member hook on its own (#218). M5's removal routes need only this, so it does not
// pull in the watcher reads of MonitoringModule and their dependencies.
import { Module } from "@nestjs/common";
import { m3 } from "@chainops/contracts";
import { MemberHooksService } from "./application/member-hooks.service.js";
import { AlertRecipientsRepository } from "./infra/alert-recipients.repository.js";
import { MonitoringMemberHooksFacade } from "./public/member-hooks.facade.js";

@Module({
  providers: [
    AlertRecipientsRepository,
    MemberHooksService,
    { provide: m3.MONITORING_MEMBER_HOOKS, useClass: MonitoringMemberHooksFacade },
  ],
  exports: [m3.MONITORING_MEMBER_HOOKS],
})
export class MonitoringMemberHooksModule {}
