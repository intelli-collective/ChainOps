// m1.process-github-event (Jobs-and-Events): `installation` and `installation_repositories`.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { type GitHubInstallationId, m1, m5, QUEUE_PAYLOAD_SCHEMAS } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { GitHubSyncService } from "../application/github-sync.service.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";

@Injectable()
export class ProcessGitHubEventHandler implements OnModuleInit {
  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly db: DatabaseService,
    private readonly repo: GithubRepositoriesRepository,
    private readonly sync: GitHubSyncService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
  ) {}

  onModuleInit(): void {
    this.queue.register("m1.process-github-event", (job) => this.handle(job));
  }

  async handle(job: m1.JobContext<"m1.process-github-event">): Promise<void> {
    const payload = QUEUE_PAYLOAD_SCHEMAS["m1.process-github-event"].parse(job.data);
    const ctx = await this.permissions.forJob(payload, "system.github.syncStatus");

    const before = await this.db.withTransaction((tx) =>
      this.repo.findActiveInstallationForOrgInTx(tx, payload.orgId),
    );
    if (!before) return;
    const snapshot = await this.sync.readSnapshot(before.githubInstallationId);

    await this.db.withTransaction(async (tx) => {
      const current = await this.repo.lockActiveInstallationForOrgInTx(tx, payload.orgId);
      if (!current) return;
      // Changed while GitHub was answering: throw, so the retry reads the new state.
      if (current.updatedAt.getTime() !== before.updatedAt.getTime()) {
        throw new Error("GitHub installation changed during sync");
      }
      const { reconnected } = await this.sync.applyInTx(tx, ctx, payload.orgId, current, snapshot);
      // Access came back without a reconnect. The callback audits its own restores.
      if (reconnected.length === 0) return;
      await this.audit.recordInTx(tx, ctx, {
        action: "m1.github.connected",
        resource: { type: "github_installation", id: current.id },
        organizationId: payload.orgId,
        details: {
          installationId: String(current.githubInstallationId) as GitHubInstallationId,
          accountLogin: current.githubAccountLogin,
          repositoryIds: reconnected,
        },
        detailsSchemaVersion: 1,
      });
    });
  }
}
