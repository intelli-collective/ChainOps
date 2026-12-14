import { Module } from "@nestjs/common";
import { ApprovalsQueryService } from "./application/approvals-query.service.js";
import { GovernanceModule } from "./governance.module.js";
import { ApprovalDecisionController } from "./http/approval-decision.controller.js";
import { ApprovalsController } from "./http/approvals.controller.js";

@Module({
  imports: [GovernanceModule],
  controllers: [ApprovalsController, ApprovalDecisionController],
  providers: [ApprovalsQueryService],
})
export class GovernanceHttpModule {}
