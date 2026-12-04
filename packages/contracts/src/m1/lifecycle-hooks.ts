// @provider m1
// @consumers m5 only (archive, project delete, org delete)
// C-027 / C-028 / C-029 M1 lifecycle hooks (contracts.d.ts §11; ADR-024).
import type {
  CallContext,
  GitHubInstallationId,
  OrganizationId,
  ProjectId,
  RunId,
  Tx,
} from "../common/index.js";

/**
 * C-027 / C-028 / C-029 — M1 lifecycle hooks (archive, project delete, org delete) (ADR-024).
 * @provider m1  @consumers m5 only (system component m5.archive / m5.org-delete)
 * @mode sync inside M5's locked transaction. Never calls Docker or GitHub (BE-12).
 */
export interface PipelineLifecycleHooks {
  /** Compare-and-set Queued → outcome Cancelled; audits `m1.run.cancelled` reason project_archived. */
  cancelQueuedForArchiveInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<{ readonly cancelledRunIds: ReadonlyArray<RunId> }>;
  /** Crypto-shred all wallet key ciphertexts (active and retired) of the project (ADR-024 rule 3.4). */
  destroyKeysForProjectInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<{ readonly destroyedKeyCount: number }>;
  /** Mark installation + repositories Disconnected and unlinked; audits `m1.github.disconnected` (cause org_deleted). */
  unlinkOrgInstallationInTx(
    tx: Tx,
    ctx: CallContext,
    organizationId: OrganizationId,
  ): Promise<{ readonly installationId: GitHubInstallationId | null }>;
}
