// TEMP-STAND-IN (T-M1-001, #109): fail-closed placeholders for the M1 facade tokens in this ticket,
// so modules that inject them can boot before the real M1 services merge. Each real-service ticket
// removes its own binding; T-INT-009 checks that no TEMP-STAND-IN remains.
// They are NOT the test stand-ins (test/support/stand-ins/m1/): src must not import test code.
// Fail-closed (R1): every call rejects, so nothing reads, deploys or deletes through a fake.
// Not bound here: SIGNER (worker only, exported only from signer-internal, ADR-017 rule 1 / R8)
// and RunSandbox (C-008 is passed as an argument and has no token).
import type { Provider } from "@nestjs/common";
import { m1 } from "@chainops/contracts";

/** A facade whose every listed method returns a rejected Promise. Nothing else is defined. */
function notReady<T extends object>(facade: string, methods: ReadonlyArray<keyof T & string>): T {
  const stub: Record<string, () => Promise<never>> = {};
  for (const method of methods) {
    stub[method] = () =>
      Promise.reject(new Error(`TEMP-STAND-IN: M1 ${facade}.${method} is not implemented yet`));
  }
  return stub as T;
}

/** TEMP-STAND-IN bindings, one per M1 token in T-M1-001 (contracts.d.ts §18). */
export const tempStandInProviders: Provider[] = [
  {
    provide: m1.RUN_READ_SERVICE,
    useValue: notReady<m1.RunReadService>("RunReadService", ["getEvidence", "getRunSummaries"]),
  },
  {
    provide: m1.ARTIFACT_READ_SERVICE,
    useValue: notReady<m1.ArtifactReadService>("ArtifactReadService", [
      "listForRun",
      "get",
      "getDeployableArtifact",
    ]),
  },
  {
    provide: m1.ENVIRONMENT_READ_SERVICE,
    useValue: notReady<m1.EnvironmentReadService>("EnvironmentReadService", [
      "getDescriptor",
      "listForProject",
      "getBalance",
    ]),
  },
  {
    provide: m1.RPC_CLIENT_FACTORY,
    useValue: notReady<m1.RpcClientFactory>("RpcClientFactory", ["clientFor"]),
  },
  {
    provide: m1.GITHUB_STATUS_SERVICE,
    useValue: notReady<m1.GitHubStatusService>("GitHubStatusService", [
      "getProjectSourceStatus",
      "getOrgInstallation",
    ]),
  },
  {
    provide: m1.PROJECT_SETUP_SERVICE,
    useValue: notReady<m1.ProjectSetupService>("ProjectSetupService", [
      "listGrantedRepositories",
      "checkReleaseBranch",
      "validatePipelineConfig",
      "linkRepositoryInTx",
      "createInitialConfigInTx",
      "createFirstRunInTx",
    ]),
  },
  {
    provide: m1.PIPELINE_LIFECYCLE_HOOKS,
    useValue: notReady<m1.PipelineLifecycleHooks>("PipelineLifecycleHooks", [
      "cancelQueuedForArchiveInTx",
      "destroyKeysForProjectInTx",
      "unlinkOrgInstallationInTx",
    ]),
  },
];

/** The tokens above, for `exports`. */
export const tempStandInTokens = [
  m1.RUN_READ_SERVICE,
  m1.ARTIFACT_READ_SERVICE,
  m1.ENVIRONMENT_READ_SERVICE,
  m1.RPC_CLIENT_FACTORY,
  m1.GITHUB_STATUS_SERVICE,
  m1.PROJECT_SETUP_SERVICE,
  m1.PIPELINE_LIFECYCLE_HOOKS,
] as const;
