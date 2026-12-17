// TEMP-STAND-IN (T-M2-001, #111): fail-closed placeholders for the three M2 facade tokens in
// scope, so modules that inject them can boot before the real M2 services merge. Each real-service
// ticket removes its own binding; T-INT-009 checks that no TEMP-STAND-IN remains.
// They are NOT the test stand-ins (test/support/stand-ins/m2/): src must not import test code.
import type { Provider } from "@nestjs/common";
import { m2, m3 } from "@chainops/contracts";

function notReady<T extends object>(facade: string, methods: ReadonlyArray<keyof T & string>): T {
  const stub: Record<string, () => Promise<never>> = {};
  for (const method of methods) {
    stub[method] = () =>
      Promise.reject(new Error(`TEMP-STAND-IN: M2 ${facade}.${method} is not implemented yet`));
  }
  return stub as T;
}

// ASSUMPTION: until M3's real WatcherReadService merges (#205), no watcher exists, so every entry reads
// as "no watcher" (the Registry shows "Not monitored"). If M3 binds WATCHER_READ_SERVICE first, remove this.
const noWatchers: m3.WatcherReadService = {
  getStatusForRegistryEntries: (_ctx, ids) => Promise.resolve(new Map(ids.map((id) => [id, null]))),
};

/** TEMP-STAND-IN bindings, remaining M2 facade tokens (DEPLOYMENT_ATTEMPT_PORT real since #181, REGISTRY_READ_SERVICE since #244). */
export const tempStandInProviders: Provider[] = [
  { provide: m3.WATCHER_READ_SERVICE, useValue: noWatchers },
  {
    provide: m2.DEPLOYMENT_LIFECYCLE_HOOKS,
    useValue: notReady<m2.DeploymentLifecycleHooks>("DeploymentLifecycleHooks", [
      "hasPendingOrUnknownAttemptsInTx",
    ]),
  },
];
