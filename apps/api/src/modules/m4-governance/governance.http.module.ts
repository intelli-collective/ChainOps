import { Module } from "@nestjs/common";
import { ApprovalsQueryService } from "./application/approvals-query.service.js";
import { GovernanceModule } from "./governance.module.js";
import { ApprovalsController } from "./http/approvals.controller.js";

@Module({
  imports: [GovernanceModule],
  controllers: [ApprovalsController],
  providers: [ApprovalsQueryService],
})
export class GovernanceHttpModule {}
