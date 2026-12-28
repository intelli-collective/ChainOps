// Makes the stored connection match what GitHub says now (#159, ADR-026 rule 11.4).
// It reads live state instead of event contents: deliveries store no payload (ADR-018 rule 3),
// and duplicated or out-of-order events then end in the same state.
import { Inject, Injectable, Optional } from "@nestjs/common";
import {
  type CallContext,
  type GitHubInstallationId,
  m5,
  type OrganizationId,
  type RepositoryId,
} from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import {
  GithubRepositoriesRepository,
  type GithubInstallationRecord,
} from "../infra/github-repositories.repository.js";
import { GithubSetupService } from "./github-setup.service.js";
import {
  FetchGitHubInstallationProbe,
  GITHUB_INSTALLATION_PROBE,
  type GitHubInstallationProbe,
} from "./installation-status.service.js";
import { InstallationTokenService, signAppJwt } from "./installation-token.service.js";
import {
  FetchGitHubRepositoriesClient,
  GITHUB_REPOSITORIES_CLIENT,
  type GitHubRepositoriesClient,
} from "./repositories.service.js";

export const APP_REMOVED_ERROR = "The ChainOps GitHub App was uninstalled.";
export const ACCESS_REMOVED_ERROR = "ChainOps no longer has access to this repository.";
export const LINKED_ELSEWHERE_ERROR = "This repository is now linked to another project.";
/** Only repositories this service disconnected may come back by themselves. */
const RESTORABLE = [APP_REMOVED_ERROR, ACCESS_REMOVED_ERROR, LINKED_ELSEWHERE_ERROR];

export type GitHubSnapshot =
  | { readonly kind: "removed" }
  | { readonly kind: "suspended" }
  | { readonly kind: "granted"; readonly githubRepoIds: ReadonlySet<bigint> };

export interface SyncChange {
  readonly disconnected: ReadonlyArray<RepositoryId>;
  readonly reconnected: ReadonlyArray<RepositoryId>;
}

const NO_CHANGE: SyncChange = { disconnected: [], reconnected: [] };

@Injectable()
export class GitHubSyncService {
  constructor(
    private readonly repo: GithubRepositoriesRepository,
    private readonly setup: GithubSetupService,
    private readonly tokens: InstallationTokenService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Optional()
    @Inject(GITHUB_INSTALLATION_PROBE)
    private readonly probe: GitHubInstallationProbe = new FetchGitHubInstallationProbe(),
    @Optional()
    @Inject(GITHUB_REPOSITORIES_CLIENT)
    private readonly client: GitHubRepositoriesClient = new FetchGitHubRepositoriesClient(),
  ) {}

  /** Network only, so call it outside a transaction (BE-12). Throws when GitHub gives no answer. */
  async readSnapshot(githubInstallationId: bigint): Promise<GitHubSnapshot> {
    const creds = await this.setup.getCredentials();
    if (!creds) throw new UnavailableError("github");
    const live = await this.probe.probe(
      signAppJwt(creds.appId, creds.privateKey),
      githubInstallationId,
    );
    if (live.kind !== "granted") {
      this.tokens.forgetApiToken(githubInstallationId);
      return { kind: live.kind };
    }
    // A cached token can still carry the old repository access.
    this.tokens.forgetApiToken(githubInstallationId);
    const { token } = await this.tokens.getApiToken(githubInstallationId);
    const repos = await this.client.listInstallationRepositories(token);
    return { kind: "granted", githubRepoIds: new Set(repos.map((r) => r.githubRepoId)) };
  }

  /**
   * Applies a snapshot to an installation row the caller has locked, and audits what it took away.
   * A suspension changes nothing stored. ASSUMPTION: the audit catalogue has no `suspended` cause;
   * the screen shows suspension from the live check. Adding one is a contract change.
   */
  async applyInTx(
    tx: Tx,
    ctx: CallContext,
    organizationId: OrganizationId,
    installation: GithubInstallationRecord,
    snapshot: GitHubSnapshot,
  ): Promise<SyncChange> {
    if (snapshot.kind === "suspended") return NO_CHANGE;
    const installationId = installation.id as GitHubInstallationId;
    const linked = await this.repo.listByInstallationInTx(tx, installationId);
    const granted = snapshot.kind === "granted" ? snapshot.githubRepoIds : new Set<bigint>();

    const lost = linked
      .filter((r) => r.status === "connected" && !granted.has(r.githubRepoId))
      .map((r) => r.id);
    await this.repo.disconnectRepositoriesInTx(
      tx,
      lost,
      snapshot.kind === "removed" ? APP_REMOVED_ERROR : ACCESS_REMOVED_ERROR,
    );

    const reconnected: RepositoryId[] = [];
    for (const r of linked) {
      if (r.status !== "disconnected" || !granted.has(r.githubRepoId)) continue;
      if (!r.lastError || !RESTORABLE.includes(r.lastError)) continue;
      if (await this.repo.reconnectRepositoryInTx(tx, r)) reconnected.push(r.id);
      else await this.repo.setRepositoryErrorInTx(tx, r.id, LINKED_ELSEWHERE_ERROR);
    }

    await this.repo.pruneGrantedInTx(tx, installationId, [...granted]);

    const status = snapshot.kind === "removed" ? "disconnected" : "connected";
    const statusChanged = installation.status !== status;
    if (statusChanged || lost.length > 0 || reconnected.length > 0) {
      // Also moves `updatedAt`, which tells an older snapshot that it is stale.
      await this.repo.setInstallationStatusInTx(tx, installationId, status);
    }

    const uninstalled = snapshot.kind === "removed" && statusChanged;
    if (uninstalled || lost.length > 0) {
      await this.audit.recordInTx(tx, ctx, {
        action: "m1.github.disconnected",
        resource: { type: "github_installation", id: installation.id },
        organizationId,
        details: {
          installationId: String(installation.githubInstallationId) as GitHubInstallationId,
          cause: snapshot.kind === "removed" ? "uninstalled" : "repository_access_removed",
          repositoryIds: lost,
        },
        detailsSchemaVersion: 1,
      });
    }
    return { disconnected: lost, reconnected };
  }
}
