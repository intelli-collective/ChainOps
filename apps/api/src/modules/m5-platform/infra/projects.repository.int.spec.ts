// Lock of the lifecycle guard (ADR-020 rule 5.2; #143, R143-01). Archive takes `FOR UPDATE` on the
// project row, so a writer's guard must hold `FOR SHARE` on it until its transaction ends.
// ASSUMPTION: the test database is one connection per transaction and uncommitted seed rows are
// invisible to a second connection, so this test checks the statements the guard sends (a query
// logger on a real, rolled-back transaction), not that a second session actually blocks. If the
// blocking itself needs proof, add a committed-seed test with its own cleanup.
import type { ProjectId } from "@chainops/contracts";
import { drizzle } from "drizzle-orm/node-postgres";
import type pg from "pg";
import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { testDatabase } from "../../../../test/support/db/test-database.js";
import type { Tx } from "../../../platform/db/database.service.js";
import { ProjectsRepository } from "./projects.repository.js";

class RollbackSignal extends Error {}

/** Runs `body` in a rolled-back transaction whose SQL is recorded, in order. */
async function withLoggedTx(body: (tx: Tx, sql: () => string[]) => Promise<void>): Promise<void> {
  const logged: string[] = [];
  const db = drizzle({
    // `drizzle()` keeps its pool on `$client`; `testDatabase()` is typed without it.
    client: (testDatabase() as unknown as { $client: pg.Pool }).$client,
    casing: "snake_case",
    logger: { logQuery: (query) => void logged.push(query) },
  });
  try {
    await db.transaction(async (tx) => {
      await body(tx as Tx, () => logged);
      throw new RollbackSignal();
    });
  } catch (error) {
    if (!(error instanceof RollbackSignal)) throw error;
  }
}

const scope = { organizationId: fx.org.chainOpsTeam.id, projectId: fx.project.chainVault.id };

describe("ProjectsRepository.findForShareInTx (real database)", () => {
  it("[AC-T-M5-008-04] locks the project row FOR SHARE, before it reads the row", () =>
    withLoggedTx(async (tx, sql) => {
      await seedTenancy(tx);
      const seeded = sql().length;
      const row = await new ProjectsRepository().findForShareInTx(tx, scope);
      expect(row?.id).toBe(fx.project.chainVault.id);
      const guardSql = sql().slice(seeded);
      expect(guardSql).toHaveLength(2);
      // The first statement is the lock, on the project table alone (no organization row lock).
      expect(guardSql[0]).toMatch(/from "platform"\."projects"/);
      expect(guardSql[0]).toMatch(/ for share$/);
      expect(guardSql[0]).not.toMatch(/join|organizations/);
      // The read comes after it and takes no lock of its own.
      expect(guardSql[1]).not.toMatch(/ for /);
    }));

  it("[AC-T-M5-008-04] takes no lock and returns nothing for a project of another organization", () =>
    withLoggedTx(async (tx, sql) => {
      await seedTenancy(tx);
      const seeded = sql().length;
      const other = {
        ...scope,
        organizationId: "019ae000-0000-7000-8000-000000000299",
      } as typeof scope;
      expect(await new ProjectsRepository().findForShareInTx(tx, other)).toBeUndefined();
      // Only the lock query ran; there was nothing to read.
      expect(sql().slice(seeded)).toHaveLength(1);
    }));

  it("[AC-T-M5-008-04] a missing project is undefined", () =>
    withLoggedTx(async (tx) => {
      await seedTenancy(tx);
      const missing = {
        ...scope,
        projectId: "019ae000-0000-7000-8000-000000000399" as ProjectId,
      };
      expect(await new ProjectsRepository().findForShareInTx(tx, missing)).toBeUndefined();
    }));
});
