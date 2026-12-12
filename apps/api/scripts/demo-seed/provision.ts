import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { meetsPasswordPolicy } from "../../src/modules/m5-platform/domain/sign-up.rules.js";
import { createDatabasePool } from "../../src/platform/db/database.pool.js";
import type { Tx } from "../../src/platform/db/database.service.js";
import { insertDemoRepository, inspectDemoRepository } from "../../test/support/m1/demo-seed.js";
import { insertDemoTenancy, inspectDemoTenancy } from "../../test/support/m5/demo-seed.js";

export class DemoSeedError extends Error {}

/** The CLI validates the endpoint before passing it here. Tests provide an isolated PostgreSQL URL. */
export async function seedDemoDatabase(databaseUrl: string, password: string) {
  if (!meetsPasswordPolicy(password)) {
    throw new DemoSeedError(
      "Use 8–128 characters with a number and a symbol for the demo password.",
    );
  }
  const pool = createDatabasePool("api", databaseUrl, 1);
  try {
    const {
      rows: [target],
    } = await pool.query<{ database: string; role: string }>(
      "select current_database() as database, current_user as role",
    );
    if (target?.database !== "chainops" || target.role !== "chainops_app") {
      throw new DemoSeedError("Unexpected PostgreSQL database or role.");
    }
    const db = drizzle({ client: pool, casing: "snake_case" });
    return await db.transaction(async (transaction) => {
      const tx = transaction as Tx;
      await tx.execute(sql`select pg_advisory_xact_lock(193, 2)`);
      const tenancy = await inspectDemoTenancy(tx, password);
      const source = await inspectDemoRepository(tx);
      if (tenancy === "complete" && source === "complete") return "already seeded";
      if (tenancy !== "empty" || source !== "empty") {
        throw new DemoSeedError(
          "Partial or conflicting demo data, or a different demo password. Existing data was preserved.",
        );
      }
      await insertDemoTenancy(tx, password);
      await insertDemoRepository(tx);
      if (
        (await inspectDemoTenancy(tx, password)) !== "complete" ||
        (await inspectDemoRepository(tx)) !== "complete"
      ) {
        throw new DemoSeedError("Demo seed verification failed. The transaction was rolled back.");
      }
      return "seeded";
    });
  } finally {
    await pool.end();
  }
}
