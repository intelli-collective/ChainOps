// C-002 contract suite: M5 project lifecycle guard (ADR-020 rule 5, ADR-024, TST-11).
// Runs against the stand-in now; the real-service ticket adds the real side (withRollbackTx),
// seeded with ChainVault active, one archived and one deleted project.
import type { m5, ProjectId, Tx } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  developerCtx as ctx,
  ProjectLifecycleStandIn,
} from "../../../../test/support/stand-ins/m5/index.js";

type ProjectLifecycleService = m5.ProjectLifecycleService;

// ASSUMPTION: local project IDs until M5 adds archived/deleted projects to the shared fixtures.
const archivedId = "019ae000-0000-7000-8000-000000000303" as ProjectId;
const deletedId = "019ae000-0000-7000-8000-000000000304" as ProjectId;
const activeId = fx.project.chainVault.id;
const tx = {} as Tx;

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

it("[C-002] stand-in follows setLifecycle (archive in the middle of a test)", async () => {
  const guard = new ProjectLifecycleStandIn();
  guard.setLifecycle(activeId, "archived");
  expect(await guard.getLifecycle(ctx, activeId)).toBe("archived");
});
