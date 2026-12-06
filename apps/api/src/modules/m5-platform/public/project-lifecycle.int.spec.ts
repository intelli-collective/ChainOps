// C-002 contract suite: M5 project lifecycle guard (ADR-020 rule 5, ADR-024, TST-11).
// Runs against the stand-in and the real service (#143). The real side reads ChainVault (active),
// one archived and one deleted project in one transaction that is rolled back after the suite.
import type { m5, OrganizationId, ProjectId, Tx } from "@chainops/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  developerCtx as ctx,
  ProjectLifecycleStandIn,
} from "../../../../test/support/stand-ins/m5/index.js";
import {
  realLifecycle,
  seedLifecycleProjects,
} from "../../../../test/support/m5/lifecycle-real.js";
import {
  openRollbackTx,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";

type ProjectLifecycleService = m5.ProjectLifecycleService;

// ASSUMPTION: local project IDs until M5 adds archived/deleted projects to the shared fixtures.
const archivedId = "019ae000-0000-7000-8000-000000000303" as ProjectId;
const deletedId = "019ae000-0000-7000-8000-000000000304" as ProjectId;
const missingId = "019ae000-0000-7000-8000-000000000399" as ProjectId;
const otherOrgId = "019ae000-0000-7000-8000-000000000299" as OrganizationId;
const activeId = fx.project.chainVault.id;
// The stand-in ignores the transaction; the real side sets it to its rolled-back one.
let tx = {} as Tx;

const lifecycleContract = defineContractSuite<ProjectLifecycleService>(
  "ProjectLifecycleService",
  (guard) => {
    it("[C-002] an active project passes the guard", async () => {
      expect(await guard().assertProjectActiveInTx(tx, ctx, activeId)).toEqual({
        ok: true,
        value: undefined,
      });
    });

    it("[C-002] an archived project fails with M5_PROJECT_ARCHIVED (conflict)", async () => {
      const result = await guard().assertProjectActiveInTx(tx, ctx, archivedId);
      expect(result).toMatchObject({
        ok: false,
        error: { category: "conflict", code: "M5_PROJECT_ARCHIVED" },
      });
    });

    it("[C-002] a deleted project fails with M5_PROJECT_NOT_FOUND (notFound)", async () => {
      const result = await guard().assertProjectActiveInTx(tx, ctx, deletedId);
      expect(result).toMatchObject({
        ok: false,
        error: { category: "notFound", code: "M5_PROJECT_NOT_FOUND" },
      });
    });

    it("[C-002] getLifecycle reads each state", async () => {
      expect(await guard().getLifecycle(ctx, activeId)).toBe("active");
      expect(await guard().getLifecycle(ctx, archivedId)).toBe("archived");
      expect(await guard().getLifecycle(ctx, deletedId)).toBe("deleted");
    });
  },
);

lifecycleContract(
  "stand-in",
  () =>
    new ProjectLifecycleStandIn([
      [activeId, "active"],
      [archivedId, "archived"],
      [deletedId, "deleted"],
    ]),
);

describe("real side", () => {
  let fixture: RollbackFixture | undefined;
  beforeAll(async () => {
    fixture = await openRollbackTx();
    await seedTenancy(fixture.tx);
    await seedLifecycleProjects(fixture.tx, { archived: archivedId, deleted: deletedId });
    tx = fixture.tx;
  });
  afterAll(async () => {
    tx = {} as Tx;
    await fixture?.rollback();
  });
  lifecycleContract("real", () => realLifecycle(fixture?.tx));

  it("[AC-T-M5-008-01] a project of another organization is not found (ADR-020 r7)", async () => {
    const otherOrg = { ...ctx, organizationId: otherOrgId };
    const guard = realLifecycle(fixture?.tx);
    expect(await guard.assertProjectActiveInTx(tx, otherOrg, activeId)).toMatchObject({
      ok: false,
      error: { category: "notFound", code: "M5_PROJECT_NOT_FOUND" },
    });
    expect(await guard.getLifecycle(otherOrg, activeId)).toBe("deleted");
  });

  it("[AC-T-M5-008-01] a project that does not exist reads as deleted", async () => {
    const guard = realLifecycle(fixture?.tx);
    expect(await guard.getLifecycle(ctx, missingId)).toBe("deleted");
    expect(await guard.assertProjectActiveInTx(tx, ctx, missingId)).toMatchObject({
      ok: false,
      error: { code: "M5_PROJECT_NOT_FOUND" },
    });
  });
});

it("[C-002] stand-in follows setLifecycle (archive in the middle of a test)", async () => {
  const guard = new ProjectLifecycleStandIn();
  guard.setLifecycle(activeId, "archived");
  expect(await guard.getLifecycle(ctx, activeId)).toBe("archived");
});
