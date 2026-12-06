import { eq, sql } from "drizzle-orm";
import type { GitHubInstallationId, ProjectId, RepositoryId } from "@chainops/contracts";
import { expect, it } from "vitest";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import { fx } from "../../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../../test/support/m5/permission-real.js";
import { githubInstallations } from "./github-installations.table.js";
import { repositories } from "./repositories.table.js";
import { webhookDeliveries } from "./webhook-deliveries.table.js";

const verified = {
  deliveryId: "019ae000-0000-7000-8000-000000000401",
  event: "push",
  result: "unknown_repository",
} as const;

const invalidSignature = {
  claimedDeliveryId: verified.deliveryId,
  event: "push",
  result: "invalid_signature",
} as const;

it("[AC-M1.3.F02] rejects a duplicate verified delivery ID", () =>
  withRollbackTx(async (tx) => {
    const [original] = await tx.insert(webhookDeliveries).values(verified).returning();
    await expect(
      tx.transaction(async (savepoint) => {
        await savepoint.insert(webhookDeliveries).values(verified);
      }),
    ).rejects.toMatchObject({
      cause: { code: "23505", constraint: "webhook_deliveries_delivery_id_key" },
    });
    const deliveries = await tx
      .select()
      .from(webhookDeliveries)
      .where(eq(webhookDeliveries.deliveryId, verified.deliveryId));
    expect(deliveries).toEqual([original]);
    expect(original).toMatchObject({ duplicateCount: 0, lastDuplicateAt: null });
  }));

it("[AC-M1.3.F02] keeps invalid-signature claims separate from the verified dedup key", () =>
  withRollbackTx(async (tx) => {
    const claims = await tx
      .insert(webhookDeliveries)
      .values([invalidSignature, invalidSignature])
      .returning();
    const [delivery] = await tx.insert(webhookDeliveries).values(verified).returning();

    expect(claims).toHaveLength(2);
    for (const claim of claims) {
      expect(claim).toMatchObject({
        deliveryId: null,
        claimedDeliveryId: verified.deliveryId,
        repositoryId: null,
        runId: null,
      });
    }
    expect(delivery).toMatchObject({ deliveryId: verified.deliveryId, claimedDeliveryId: null });
  }));

it("[AC-M1.3.F02] refuses verified keys or body-derived metadata on invalid-signature rows", () =>
  withRollbackTx(async (tx) => {
    for (const [fields, constraint] of [
      [{ deliveryId: verified.deliveryId }, "webhook_deliveries_verified_id_check"],
      [{ claimedDeliveryId: "invalid" }, "webhook_deliveries_claimed_id_check"],
      [{ event: "PUSH" }, "webhook_deliveries_invalid_metadata_check"],
      [{ branch: "main" }, "webhook_deliveries_invalid_metadata_check"],
      [
        { repositoryId: "019ae000-0000-7000-8000-000000000501" as RepositoryId },
        "webhook_deliveries_invalid_metadata_check",
      ],
      [{ commitSha: "a".repeat(40) }, "webhook_deliveries_invalid_metadata_check"],
      [
        { runId: "019ae000-0000-7000-8000-000000000502" },
        "webhook_deliveries_invalid_metadata_check",
      ],
    ] as const) {
      await expect(
        tx.transaction(async (savepoint) => {
          await savepoint
            .insert(webhookDeliveries)
            .values({ ...invalidSignature, ...fields } as never);
        }),
      ).rejects.toMatchObject({ cause: { code: "23514", constraint } });
    }
    await expect(
      tx.transaction(async (savepoint) => {
        await savepoint.insert(webhookDeliveries).values({
          ...verified,
          claimedDeliveryId: verified.deliveryId,
        });
      }),
    ).rejects.toMatchObject({
      cause: { code: "23514", constraint: "webhook_deliveries_claimed_id_check" },
    });
    await expect(
      tx.transaction(async (savepoint) => {
        await savepoint.insert(webhookDeliveries).values({
          ...verified,
          result: sql`'duplicate_ignored'`,
        });
      }),
    ).rejects.toMatchObject({
      cause: { code: "23514", constraint: "webhook_deliveries_result_check" },
    });
    for (const [fields, constraint] of [
      [{ commitSha: "not-a-commit" }, "webhook_deliveries_commit_sha_check"],
      [{ duplicateCount: -1 }, "webhook_deliveries_duplicate_count_check"],
    ] as const) {
      await expect(
        tx.transaction(async (savepoint) => {
          await savepoint.insert(webhookDeliveries).values({ ...verified, ...fields });
        }),
      ).rejects.toMatchObject({ cause: { code: "23514", constraint } });
    }
  }));

it("[AC-M1.1.F02] enforces a repository per project and preserves GitHub IDs", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const [installation] = await tx
      .insert(githubInstallations)
      .values({
        organizationId: fx.org.chainOpsTeam.id,
        githubInstallationId: 9007199254740993n,
        githubAccountLogin: "chainops-team",
        repoAccess: "selected",
        status: "connected",
        connectedByUserId: fx.user.owner.id,
      })
      .returning();
    if (!installation) throw new Error("Expected an installation");

    const repository = {
      projectId: fx.project.chainVault.id,
      installationId: installation.id as GitHubInstallationId,
      githubRepoId: 9007199254740995n,
      fullName: "chainops-team/chainvault",
      defaultBranch: "main",
      status: "connected",
    } as const;
    const [linked] = await tx.insert(repositories).values(repository).returning();
    expect(linked).toMatchObject(repository);
    expect(linked?.githubRepoId).toBe(repository.githubRepoId);

    await expect(
      tx.transaction(async (savepoint) => {
        await savepoint
          .update(repositories)
          .set({ githubRepoId: 9007199254740997n })
          .where(eq(repositories.id, linked!.id));
      }),
    ).rejects.toMatchObject({
      cause: { code: "23514", constraint: "repositories_binding_immutable" },
    });
    await expect(
      tx.transaction(async (savepoint) => {
        await savepoint
          .update(repositories)
          .set({ projectId: "019ae000-0000-7000-8000-000000000302" as ProjectId })
          .where(eq(repositories.id, linked!.id));
      }),
    ).rejects.toMatchObject({
      cause: { code: "23514", constraint: "repositories_binding_immutable" },
    });
    await expect(
      tx.transaction(async (savepoint) => {
        await savepoint.insert(repositories).values({ ...repository, githubRepoId: 123n });
      }),
    ).rejects.toMatchObject({
      cause: { code: "23505", constraint: "repositories_project_id_key" },
    });
  }));

it("[AC-M1.1.F02] allows a GitHub repository to be linked again after its previous project disconnects", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const installation = {
      organizationId: fx.org.chainOpsTeam.id,
      githubInstallationId: 901n,
      githubAccountLogin: "chainops-team",
      repoAccess: "selected",
      status: "connected",
      connectedByUserId: fx.user.owner.id,
    } as const;
    const [linkedInstallation] = await tx
      .insert(githubInstallations)
      .values(installation)
      .returning();
    const repo = {
      installationId: linkedInstallation!.id as GitHubInstallationId,
      githubRepoId: 902n,
      fullName: "chainops-team/chainvault",
      defaultBranch: "main",
    } as const;
    const [first] = await tx
      .insert(repositories)
      .values({
        ...repo,
        projectId: fx.project.chainVault.id,
        status: "connected",
      })
      .returning();

    await expect(
      tx.transaction(async (savepoint) => {
        await savepoint.insert(repositories).values({
          ...repo,
          projectId: "019ae000-0000-7000-8000-000000000302" as ProjectId,
          status: "connected",
        });
      }),
    ).rejects.toMatchObject({
      cause: { code: "23505", constraint: "repositories_connected_github_repo_id_key" },
    });

    await tx
      .update(repositories)
      .set({ status: "disconnected" })
      .where(eq(repositories.id, first!.id));
    await tx.execute(sql`
      INSERT INTO platform.projects (id, organization_id, name, framework, created_by_user_id)
      VALUES ('019ae000-0000-7000-8000-000000000302', ${fx.org.chainOpsTeam.id}, 'Second project', 'hardhat', ${fx.user.pm.id})
    `);
    const [second] = await tx
      .insert(repositories)
      .values({
        ...repo,
        projectId: "019ae000-0000-7000-8000-000000000302" as ProjectId,
        status: "connected",
      })
      .returning();
    expect(second?.githubRepoId).toBe(repo.githubRepoId);
  }));
