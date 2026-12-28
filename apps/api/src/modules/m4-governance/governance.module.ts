import { Module } from "@nestjs/common";
import { m4 } from "@chainops/contracts";
import { DecideApprovalService } from "./application/decide-approval.service.js";
import { GovernanceService } from "./application/governance.service.js";
import { GovernanceRepository } from "./infra/governance.repository.js";
import { DeploymentGateService } from "./application/deployment-gate.service.js";
import { PolicyEvaluationRepository } from "./infra/policy-evaluation.repository.js";
import { ReevaluatePendingService } from "./application/reevaluate-pending.service.js";
import { PolicyService } from "./application/policy.service.js";
import { ScanReadService } from "./application/scan-read.service.js";

@Module({
  providers: [
    GovernanceRepository,
    PolicyEvaluationRepository,
    ReevaluatePendingService,
    { provide: m4.APPROVAL_SERVICE, useClass: DecideApprovalService },
    { provide: m4.GOVERNANCE_SERVICE, useClass: GovernanceService },
    { provide: m4.POLICY_SERVICE, useClass: PolicyService },
    { provide: m4.DEPLOYMENT_GATE, useClass: DeploymentGateService },
    { provide: m4.SCAN_READ_SERVICE, useClass: ScanReadService },
  ],
  exports: [
    m4.SCAN_READ_SERVICE,
    m4.APPROVAL_SERVICE,
    m4.DEPLOYMENT_GATE,
    m4.POLICY_SERVICE,
    m4.GOVERNANCE_SERVICE,
    GovernanceRepository,
  ],
})
export class GovernanceModule {}
