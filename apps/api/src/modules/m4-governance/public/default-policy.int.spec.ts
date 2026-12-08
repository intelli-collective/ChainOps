import {
  type CallContext,
  m4,
  type ProjectId,
  type RequestKey,
  type Tx,
} from "@chainops/contracts";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { afterAll, beforeAll, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { expectPgError, missingId } from "../../../../test/support/db/evidence-constraints.js";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { testDatabase, withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import {
  defaultReleasePolicy,
  m4Ids,
  PolicyServiceStandIn,
} from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { createDatabasePool } from "../../../platform/db/database.pool.js";
import type { Tx as DatabaseTx } from "../../../platform/db/database.service.js";
import { GovernanceModule } from "../governance.module.js";
import { policyVersions } from "../infra/tables/policy-versions.table.js";

const projectId = fx.project.chainVault.id;
const { actor, organizationId, correlationId } = userCtx(fx.user.pm.id);
const ctx: CallContext = { actor, organizationId, correlationId };
const rules = {
  schemaVersion: 1,
  blockOnSeverities: ["high"],
  reviewOnSeverities: ["medium"],
  extraRules: [],
};

let app: INestApplicationContext;
let policies: m4.PolicyService;
beforeAll(async () => {
  app = await NestFactory.createApplicationContext(GovernanceModule, { logger: false });
  policies = app.get(m4.POLICY_SERVICE);
});
afterAll(async () => app?.close());

type ContractFixture = (
  test: (service: m4.PolicyService, tx: Tx) => Promise<void>,
) => Promise<void>;

const contract = defineContractSuite<ContractFixture>(
  "C-015 PolicyService.createDefaultInTx",
  (withPolicy) => {
    it("[C-015] creates a UUIDv7 policy and returns the same ID on an equivalent call", () =>
      withPolicy()(async (service, tx) => {
        const created = await service.createDefaultInTx(tx, ctx, projectId);
        expect(created.policyVersionId).toMatch(
          /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i,
        );
        await expect(service.createDefaultInTx(tx, ctx, projectId)).resolves.toEqual(created);
      }));
  },
);

contract("stand-in", () => {
  const standIn = new PolicyServiceStandIn();
  return (test) => test(standIn, {} as Tx);
});
contract(
  "real",
  () => (test) =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      await test(policies, tx);
    }),
);

it("[C-015] the stand-in creates the expected policy v1", async () => {
  const standIn = new PolicyServiceStandIn();
  await standIn.createDefaultInTx({} as Tx, ctx, projectId);
  expect(standIn.currentOf(projectId)).toMatchObject({
    policyVersion: 1,
    policy: defaultReleasePolicy,
  });
});

it("[C-015] creates caller-visible v1 and rolls it back with the caller", async () => {
  const policyVersionId = await withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const { policyVersionId } = await policies.createDefaultInTx(
      tx,
      { ...ctx, projectId },
      projectId,
    );
    const rows = await tx
      .select()
      .from(policyVersions)
      .where(eq(policyVersions.projectId, projectId));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.createdAt).toBeInstanceOf(Date);
    expect(rows).toMatchObject([
      {
        id: policyVersionId,
        projectId,
        version: 1,
        rules,
        requireHumanApproval: true,
        reevaluatePendingRequested: false,
        createdByUserId: fx.user.pm.id,
      },
    ]);
    return policyVersionId;
  });
  expect(
    await testDatabase()
      .select()
      .from(policyVersions)
      .where(eq(policyVersions.id, policyVersionId)),
  ).toEqual([]);
});

it("[C-015] returns v1 after later versions and refuses an incompatible retry", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const created = await policies.createDefaultInTx(tx, ctx, projectId);
    const [v1] = await tx
      .select()
      .from(policyVersions)
      .where(eq(policyVersions.id, created.policyVersionId));
    if (!v1) throw new Error("Expected v1 in the caller transaction");
    await expect(
      tx.transaction(async (savepoint) => {
        await savepoint.insert(policyVersions).values({
          projectId,
          version: 2,
          rules: v1.rules,
          requireHumanApproval: false,
          reevaluatePendingRequested: true,
          createdByUserId: fx.user.pm.id,
        });
        await expect(
          policies.createDefaultInTx(savepoint as DatabaseTx, ctx, projectId),
        ).resolves.toEqual(created);
        await policies.createDefaultInTx(
          savepoint as DatabaseTx,
          userCtx(fx.user.owner.id),
          projectId,
        );
      }),
    ).rejects.toMatchObject({
      code: "PLATFORM_INTERNAL_ERROR",
      message: "Existing default policy does not match the creation request.",
    });
    expect(
      await tx.select().from(policyVersions).where(eq(policyVersions.projectId, projectId)),
    ).toEqual([v1]);
  }));

it("[C-015] rejects mismatched scope and system actors and propagates FK failures", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const otherProjectId = missingId as ProjectId;
    for (const invalid of [
      { ...ctx, projectId: otherProjectId },
      {
        ...ctx,
        actor: {
          kind: "system",
          component: "platform.maintenance",
          onBehalfOfUserId: fx.user.pm.id,
        },
      } as const,
    ]) {
      await expect(policies.createDefaultInTx(tx, invalid, projectId)).rejects.toMatchObject({
        code: "PLATFORM_VALIDATION_FAILED",
      });
    }
    await expectPgError(
      tx,
      (sp) => policies.createDefaultInTx(sp, ctx, otherProjectId),
      "23503",
      "policy_versions_project_id_fkey",
    );
    expect(
      await tx.select().from(policyVersions).where(eq(policyVersions.projectId, projectId)),
    ).toEqual([]);
  }));

it("[C-015] concurrent callers share v1 and stricter isolation propagates a serialization failure", async () => {
  const isolated = await startTestDatabase();
  const pool = createDatabasePool("worker", isolated.databaseUrl);
  const db = drizzle({ client: pool, casing: "snake_case" });
  try {
    await db.transaction((tx) => seedTenancy(tx as DatabaseTx));
    const together = Promise.withResolvers<void>();
    const versions = () =>
      db.select().from(policyVersions).where(eq(policyVersions.projectId, projectId));
    let started = 0;
    const contender = () =>
      db
        .transaction(async (tx) => {
          await tx.select().from(policyVersions).where(eq(policyVersions.projectId, projectId));
          if (++started === 2) together.resolve();
          await together.promise;
          return policies.createDefaultInTx(tx as DatabaseTx, ctx, projectId);
        })
        .finally(() => together.resolve());
    await expect(
      db.transaction(
        async (stale) => {
          expect(
            await stale
              .select()
              .from(policyVersions)
              .where(eq(policyVersions.projectId, projectId)),
          ).toEqual([]);
          const [first, second] = await Promise.all([contender(), contender()]);
          expect(first).toEqual(second);
          await policies.createDefaultInTx(stale as DatabaseTx, ctx, projectId);
        },
        { isolationLevel: "repeatable read" },
      ),
    ).rejects.toMatchObject({ cause: { code: "40001" } });
    expect(await versions()).toHaveLength(1);
  } finally {
    await pool.end().finally(() => isolated.stop());
  }
}, 120_000);

it("[C-014] the real provider fails closed", async () => {
  await expect(
    policies.save(ctx, {
      projectId,
      basePolicyVersionId: m4Ids.policyVersion(1),
      policy: defaultReleasePolicy,
      reevaluatePending: false,
      requestKey: "019ae000-0000-7000-8000-000000470001" as RequestKey,
    }),
  ).rejects.toThrow(/TEMP-STAND-IN: M4 PolicyService.save/);
});
