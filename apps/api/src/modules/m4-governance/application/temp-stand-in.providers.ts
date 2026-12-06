// TEMP-STAND-IN (T-M4-001, #113): fail-closed placeholders for the six M4 facade tokens in this
// ticket, so modules that inject them can boot before the real M4 services merge. Each real-service
// ticket removes its own binding; T-INT-009 checks that no TEMP-STAND-IN remains.
// They are NOT the test stand-ins (test/support/stand-ins/m4/): src must not import test code.
// Fail-closed (R1): every call rejects, so no deployment passes the gate and no run is approved
// while M4 is missing. Same pattern as M5's #114 bindings.
import type { Provider } from "@nestjs/common";
import { m4 } from "@chainops/contracts";

/** A facade whose every listed method returns a rejected Promise. Nothing else is defined. */
function notReady<T extends object>(facade: string, methods: ReadonlyArray<keyof T & string>): T {
  const stub: Record<string, () => Promise<never>> = {};
  for (const method of methods) {
    stub[method] = () =>
      Promise.reject(new Error(`TEMP-STAND-IN: M4 ${facade}.${method} is not implemented yet`));
  }
  return stub as T;
}

/** TEMP-STAND-IN bindings, one per M4 token not yet implemented (contracts.d.ts §18). */
export const tempStandInProviders: Provider[] = [
  {
    provide: m4.STAGE_SERVICE,
    useValue: notReady<m4.StageService>("StageService", ["runSlither", "evaluatePolicy"]),
  },
  {
    provide: m4.GOVERNANCE_SERVICE,
    useValue: notReady<m4.GovernanceService>("GovernanceService", [
      "onRunFinalizedInTx",
      "getRunGovernance",
    ]),
  },
  {
    provide: m4.APPROVAL_SERVICE,
    useValue: notReady<m4.ApprovalService>("ApprovalService", ["decideRun"]),
  },
  {
    provide: m4.DEPLOYMENT_GATE,
    useValue: notReady<m4.DeploymentGate>("DeploymentGate", ["checkRunForTarget"]),
  },
  {
    provide: m4.POLICY_SERVICE,
    useValue: notReady<m4.PolicyService>("PolicyService", ["createDefaultInTx", "save"]),
  },
  {
    provide: m4.SCAN_READ_SERVICE,
    useValue: notReady<m4.ScanReadService>("ScanReadService", ["getForRun"]),
  },
];

/** The tokens bound above, exported by GovernanceModule. */
export const tempStandInTokens = [
  m4.STAGE_SERVICE,
  m4.GOVERNANCE_SERVICE,
  m4.APPROVAL_SERVICE,
  m4.DEPLOYMENT_GATE,
  m4.POLICY_SERVICE,
  m4.SCAN_READ_SERVICE,
] as const;
