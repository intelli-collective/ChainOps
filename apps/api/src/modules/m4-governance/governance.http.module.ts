import { Module } from "@nestjs/common";
import { ApprovalsQueryService } from "./application/approvals-query.service.js";
import { RunPolicyQueryService } from "./application/run-policy-query.service.js";
import { PolicyEvaluationRepository } from "./infra/policy-evaluation.repository.js";
import { RunPolicyController } from "./http/run-policy.controller.js";
import { RunScanQueryService } from "./application/run-scan-query.service.js";
import { GovernanceModule } from "./governance.module.js";
import { ApprovalDecisionController } from "./http/approval-decision.controller.js";
import { ApprovalsController } from "./http/approvals.controller.js";
import { ProjectScansQueryService } from "./application/project-scans-query.service.js";
import { ScanComparisonQueryService } from "./application/scan-comparison-query.service.js";
import { ScanPolicyQueryService } from "./application/scan-policy-query.service.js";
import { ScanInsightRepository } from "./infra/scan-insight.repository.js";
import { ProjectScansController } from "./http/project-scans.controller.js";
import { RunScanController } from "./http/run-scan.controller.js";
import { ProjectPolicyController } from "./http/project-policy.controller.js";
import { ProjectPolicyQueryService } from "./application/project-policy-query.service.js";

@Module({
  imports: [GovernanceModule],
  controllers: [
    ProjectPolicyController,
    ApprovalsController,
    ApprovalDecisionController,
    RunScanController,
    ProjectScansController,
    RunPolicyController,
  ],
  providers: [
    ProjectPolicyQueryService,
    ApprovalsQueryService,
    RunScanQueryService,
    ProjectScansQueryService,
    ScanPolicyQueryService,
    ScanComparisonQueryService,
    ScanInsightRepository,
    PolicyEvaluationRepository,
    RunPolicyQueryService,
  ],
})
export class GovernanceHttpModule {}
