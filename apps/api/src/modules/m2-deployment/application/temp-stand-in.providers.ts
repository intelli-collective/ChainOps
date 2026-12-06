// TEMP-STAND-IN (T-M2-001, #111): fail-closed placeholders for the three M2 facade tokens in
// scope, so modules that inject them can boot before the real M2 services merge. Each real-service
// ticket removes its own binding; T-INT-009 checks that no TEMP-STAND-IN remains.
// They are NOT the test stand-ins (test/support/stand-ins/m2/): src must not import test code.
import type { Provider } from "@nestjs/common";
import { m2 } from "@chainops/contracts";

function notReady<T extends object>(facade: string, methods: ReadonlyArray<keyof T & string>): T {
  const stub: Record<string, () => Promise<never>> = {};
  for (const method of methods) {
    stub[method] = () =>
      Promise.reject(new Error(`TEMP-STAND-IN: M2 ${facade}.${method} is not implemented yet`));
  }
  return stub as T;
}

/** TEMP-STAND-IN bindings, one per M2 facade token in T-M2-001 (contracts.d.ts §13, §18). */
export const tempStandInProviders: Provider[] = [
  {
    provide: m2.DEPLOYMENT_ATTEMPT_PORT,
    useValue: notReady<m2.DeploymentAttemptPort>("DeploymentAttemptPort", [
      "isAwaitingSignature",
      "hasUnresolvedForWallet",
    ]),
  },
  {
    provide: m2.DEPLOYMENT_LIFECYCLE_HOOKS,
    useValue: notReady<m2.DeploymentLifecycleHooks>("DeploymentLifecycleHooks", [
      "hasPendingOrUnknownAttemptsInTx",
    ]),
  },
  {
    provide: m2.REGISTRY_READ_SERVICE,
    useValue: notReady<m2.RegistryReadService>("RegistryReadService", [
      "getReleaseEvidence",
      "listLatestReleases",
      "getLatestDeployments",
    ]),
  },
];
