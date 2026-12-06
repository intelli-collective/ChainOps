// Stand-in for M1's C-027 / C-028 / C-029 lifecycle hooks (TST-10, TST-11; ADR-024).
// For M5's archive, project-delete and org-delete tests. In memory only; `tx` is ignored.
// Delivered twice (TST-08): the second call finds nothing left and changes nothing.
import type {
  CallContext,
  GitHubInstallationId,
  m1,
  OrganizationId,
  ProjectId,
  RunId,
  Tx,
} from "@chainops/contracts";
import { fx } from "../../fixtures/index.js";
import { m1Ids } from "./ids.js";

type PipelineLifecycleHooks = m1.PipelineLifecycleHooks;

export interface LifecycleHooksSeed {
  /** Queued runs per project; default ChainVault → run #129. */
  readonly queuedRuns?: ReadonlyMap<ProjectId, ReadonlyArray<RunId>>;
  /** Wallet key ciphertexts (active and retired) per project; default ChainVault → 2. */
  readonly walletKeys?: ReadonlyMap<ProjectId, number>;
  /** Linked installation per organization; default ChainOps Team → its installation. */
  readonly installations?: ReadonlyMap<OrganizationId, GitHubInstallationId>;
}

export class PipelineLifecycleHooksStandIn implements PipelineLifecycleHooks {
  readonly queuedRuns: Map<ProjectId, ReadonlyArray<RunId>>;
  readonly walletKeys: Map<ProjectId, number>;
  readonly installations: Map<OrganizationId, GitHubInstallationId>;

  constructor(seed: LifecycleHooksSeed = {}) {
    this.queuedRuns = new Map(seed.queuedRuns ?? [[fx.project.chainVault.id, [m1Ids.run129]]]);
    this.walletKeys = new Map(seed.walletKeys ?? [[fx.project.chainVault.id, 2]]);
    this.installations = new Map(
      seed.installations ?? [[fx.org.chainOpsTeam.id, m1Ids.installation]],
    );
  }

  cancelQueuedForArchiveInTx(
    _tx: Tx,
    _ctx: CallContext,
    projectId: ProjectId,
  ): Promise<{ readonly cancelledRunIds: ReadonlyArray<RunId> }> {
    const cancelledRunIds = this.queuedRuns.get(projectId) ?? [];
    this.queuedRuns.delete(projectId);
    return Promise.resolve({ cancelledRunIds });
  }

  destroyKeysForProjectInTx(
    _tx: Tx,
    _ctx: CallContext,
    projectId: ProjectId,
  ): Promise<{ readonly destroyedKeyCount: number }> {
    const destroyedKeyCount = this.walletKeys.get(projectId) ?? 0;
    this.walletKeys.delete(projectId);
    return Promise.resolve({ destroyedKeyCount });
  }

  unlinkOrgInstallationInTx(
    _tx: Tx,
    _ctx: CallContext,
    organizationId: OrganizationId,
  ): Promise<{ readonly installationId: GitHubInstallationId | null }> {
    const installationId = this.installations.get(organizationId) ?? null;
    this.installations.delete(organizationId);
    return Promise.resolve({ installationId });
  }
}
