import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type { GitHubInstallationId, m1, OrganizationId, ProjectId } from "@chainops/contracts";
import { eq, sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  seedOtherOrganizationProject,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { AuditStandIn, PermissionStandIn } from "../../../../test/support/stand-ins/m5/index.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { ProcessGitHubEventHandler } from "../jobs/process-github-event.handler.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { githubInstallations } from "../infra/tables/github-installations.table.js";
import { repositories } from "../infra/tables/repositories.table.js";
import {
  ACCESS_REMOVED_ERROR,
  APP_REMOVED_ERROR,
  LINKED_ELSEWHERE_ERROR,
  GitHubSyncService,
  type GitHubSnapshot,
} from "./github-sync.service.js";

const ORG = fx.org.chainOpsTeam.id;
const REPO_ID = 8888n;
const OTHER_PROJECT = "019ae000-0000-7000-8000-000000000903" as ProjectId;

async function setUp(tx: Tx) {
  await seedTenancy(tx);
  const [installation] = await tx
    .insert(githubInstallations)
    .values({
      organizationId: ORG,
      githubInstallationId: 1001n,
      githubAccountLogin: "chainops-team",
      repoAccess: "selected",
      status: "connected",
      connectedByUserId: fx.user.owner.id,
    })
    .returning();
  await tx.insert(repositories).values({
    projectId: fx.project.chainVault.id,
    installationId: installation!.id as GitHubInstallationId,
    githubRepoId: REPO_ID,
    fullName: "chainops-team/chainvault",
    defaultBranch: "main",
    status: "connected",
  });

  const audit = new AuditStandIn();
  const db = {
    withTransaction: <T>(operation: (t: Tx) => Promise<T>) => operation(tx),
  } as unknown as DatabaseService;
  const store = new GithubRepositoriesRepository();
  // `github.answer` is what GitHub says now.
  const github: { answer: () => Promise<GitHubSnapshot> } = {
    answer: () => Promise.resolve({ kind: "removed" }),
  };
  const sync = new GitHubSyncService(store, {} as never, {} as never, audit);
  sync.readSnapshot = () => github.answer();
  const handler = new ProcessGitHubEventHandler(
    {} as m1.QueueService,
    new PermissionStandIn({ allow: ["system.github.syncStatus"] }),
    db,
    store,
    sync,
    audit,
  );
  const run = () =>
    handler.handle({
      data: {
        v: 1,
        correlationId: "019ae000-0000-7000-8000-000000000901",
        actor: { kind: "system", component: "m1.github-webhook" },
        orgId: ORG,
        webhookDeliveryId: "019ae000-0000-7000-8000-000000000902",
      },
    } as unknown as m1.JobContext<"m1.process-github-event">);
  const state = async () => {
    const [row] = await tx.select().from(githubInstallations);
    const [repo] = await tx
      .select()
      .from(repositories)
      .where(eq(repositories.projectId, fx.project.chainVault.id));
    return { status: row!.status, repo: repo!.status, lastError: repo!.lastError };
  };
  const grant = (...ids: bigint[]) => {
    github.answer = () => Promise.resolve({ kind: "granted", githubRepoIds: new Set(ids) });
  };
  return { installation: installation!, audit, github, grant, run, state };
}

describe("GitHub connection sync (#159)", () => {
  it("[AC-#159] records an uninstall once when the same job is delivered twice (TST-08)", () =>
    withRollbackTx(async (tx) => {
      const { audit, run, state } = await setUp(tx);
      await run();
      await run();
      expect(await state()).toEqual({
        status: "disconnected",
        repo: "disconnected",
        lastError: APP_REMOVED_ERROR,
      });
      expect(audit.events).toHaveLength(1);
      expect(audit.events[0]).toMatchObject({
        action: "m1.github.disconnected",
        details: { installationId: "1001", cause: "uninstalled" },
      });
    }));

  it("[AC-#159] disconnects a repository GitHub stops granting and restores it when granted again", () =>
    withRollbackTx(async (tx) => {
      const { audit, grant, run, state } = await setUp(tx);
      grant();
      await run();
      expect(await state()).toEqual({
        status: "connected",
        repo: "disconnected",
        lastError: ACCESS_REMOVED_ERROR,
      });
      expect(audit.events[0]).toMatchObject({ details: { cause: "repository_access_removed" } });
      grant(REPO_ID);
      await run();
      await run();
      expect(await state()).toEqual({ status: "connected", repo: "connected", lastError: null });
      expect(audit.events.map((event) => event.action)).toEqual([
        "m1.github.disconnected",
        "m1.github.connected",
      ]);
    }));

  it("[AC-#159] changes nothing when GitHub gives no answer or reports a suspension", () =>
    withRollbackTx(async (tx) => {
      const { audit, github, run, state } = await setUp(tx);
      github.answer = () => Promise.reject(new UnavailableError("github"));
      await expect(run()).rejects.toThrow(UnavailableError);
      github.answer = () => Promise.resolve({ kind: "suspended" });
      await run();
      expect(await state()).toMatchObject({ status: "connected", repo: "connected" });
      expect(audit.events).toHaveLength(0);
    }));

  it("[AC-#159] discards a late answer when the connection changed meanwhile", () =>
    withRollbackTx(async (tx) => {
      const { installation, github, run, state } = await setUp(tx);
      github.answer = async () => {
        // A reconnect lands while GitHub is still answering the old installation.
        await tx
          .update(githubInstallations)
          .set({ githubInstallationId: 2002n, updatedAt: new Date(Date.now() + 1000) })
          .where(eq(githubInstallations.id, installation.id));
        return { kind: "removed" };
      };
      await expect(run()).rejects.toThrow("changed during sync");
      expect(await state()).toMatchObject({ status: "connected", repo: "connected" });
    }));

  it("[AC-#159] leaves a repository disconnected when another project connected it", () =>
    withRollbackTx(async (tx) => {
      const { grant, run, state } = await setUp(tx);
      grant();
      await run();
      await seedOtherOrganizationProject(tx, OTHER_PROJECT);
      const { rows: owners } = await tx.execute(
        sql`select organization_id from platform.projects where id = ${OTHER_PROJECT}`,
      );
      const [other] = await tx
        .insert(githubInstallations)
        .values({
          organizationId: owners[0]!["organization_id"] as OrganizationId,
          githubInstallationId: 3003n,
          githubAccountLogin: "other",
          repoAccess: "selected",
          status: "connected",
          connectedByUserId: fx.user.owner.id,
        })
        .returning();
      await tx.insert(repositories).values({
        projectId: OTHER_PROJECT,
        installationId: other!.id as GitHubInstallationId,
        githubRepoId: REPO_ID,
        fullName: "other/chainvault",
        defaultBranch: "main",
        status: "connected",
      });
      grant(REPO_ID);
      await run();
      const rows = await tx
        .select()
        .from(repositories)
        .where(eq(repositories.projectId, fx.project.chainVault.id));
      expect(rows[0]).toMatchObject({
        status: "disconnected",
        lastError: LINKED_ELSEWHERE_ERROR,
      });
      expect((await state()).status).toBe("connected");
    }));
});
