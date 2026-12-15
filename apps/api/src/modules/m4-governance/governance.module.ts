import { Module } from "@nestjs/common";
import { m4 } from "@chainops/contracts";
import { DecideApprovalService } from "./application/decide-approval.service.js";
import { GovernanceService } from "./application/governance.service.js";
import { GovernanceRepository } from "./infra/governance.repository.js";
import { DeploymentGateService } from "./application/deployment-gate.service.js";
import { PolicyService } from "./application/policy.service.js";
import { tempStandInProviders, tempStandInTokens } from "./application/temp-stand-in.providers.js";

// TEMP-STAND-IN (#113): every real-service ticket replaces its token's binding here.
@Module({
  providers: [
    ...tempStandInProviders,
    GovernanceRepository,
    { provide: m4.APPROVAL_SERVICE, useClass: DecideApprovalService },
    { provide: m4.GOVERNANCE_SERVICE, useClass: GovernanceService },
    { provide: m4.POLICY_SERVICE, useClass: PolicyService },
    { provide: m4.DEPLOYMENT_GATE, useClass: DeploymentGateService },
  ],
  exports: [
    ...tempStandInTokens,
    m4.APPROVAL_SERVICE,
    m4.DEPLOYMENT_GATE,
    m4.POLICY_SERVICE,
    m4.GOVERNANCE_SERVICE,
    GovernanceRepository,
  ],
})
export class GovernanceModule {}
