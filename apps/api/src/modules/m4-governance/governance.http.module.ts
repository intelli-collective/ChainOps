import { Module } from "@nestjs/common";
import { ApprovalsQueryService } from "./application/approvals-query.service.js";
import { RunPolicyQueryService } from "./application/run-policy-query.service.js";
import { PolicyEvaluationRepository } from "./infra/policy-evaluation.repository.js";
import { RunPolicyController } from "./http/run-policy.controller.js";
import { RunScanQueryService } from "./application/run-scan-query.service.js";
import { GovernanceModule } from "./governance.module.js";
import { ApprovalDecisionController } from "./http/approval-decision.controller.js";
import { ApprovalsController } from "./http/approvals.controller.js";
import { RunScanController } from "./http/run-scan.controller.js";

@Module({
  imports: [GovernanceModule],
  controllers: [
    ApprovalsController,
    ApprovalDecisionController,
    RunScanController,
    RunPolicyController,
  ],
  providers: [
    ApprovalsQueryService,
    RunScanQueryService,
    PolicyEvaluationRepository,
    RunPolicyQueryService,
  ],
})
export class GovernanceHttpModule {}
