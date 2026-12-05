// Per-test isolation for integration tests (TST-04, ADR-010 rule 2): every test body runs inside
// a real transaction that is always rolled back, so tests can run in parallel without seeing each
// other's rows. Connects as chainops_app, the same role and pool settings as the worker.
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type pg from "pg";
import { afterAll, inject } from "vitest";
import { createDatabasePool } from "../../../src/platform/db/database.pool.js";
import type { Tx } from "../../../src/platform/db/database.service.js";

class RollbackSignal extends Error {
  override name = "RollbackSignal";
}

let pool: pg.Pool | undefined;
let database: NodePgDatabase | undefined;

// Registered while the test file is collected (this module is imported per file), so it runs
// after the file's tests. A hook registered inside a running test may never run (R101-02).
afterAll(async () => {
  await pool?.end();
  pool = undefined;
  database = undefined;
});

/** The file's Drizzle client on the shared test container. Closed after the file's tests. */
export function testDatabase(): NodePgDatabase {
  if (!database) {
    pool = createDatabasePool("worker", inject("databaseUrl"));
    database = drizzle({ client: pool, casing: "snake_case" });
  }
  return database;
}

/**
 * Runs `body` in a transaction and rolls it back, also when `body` succeeds.
 * Pass `tx` to the code under test (`…InTx(tx, ctx, …)`). Do not commit inside `body`.
 * ASSUMPTION: code under test that opens its own top-level transaction (not `…InTx`) is not
 * covered by this helper; it needs a fresh-schema helper in a follow-up ticket.
 */
export async function withRollbackTx<T>(body: (tx: Tx) => Promise<T>): Promise<T> {
  let result: T | undefined;
  try {
    await testDatabase().transaction(async (tx) => {
      result = await body(tx as Tx);
      throw new RollbackSignal();
    });
  } catch (error) {
    if (!(error instanceof RollbackSignal)) throw error;
  }
  return result as T;
}
