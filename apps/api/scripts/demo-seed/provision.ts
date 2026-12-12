import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { meetsPasswordPolicy } from "../../src/modules/m5-platform/domain/sign-up.rules.js";
import { createDatabasePool } from "../../src/platform/db/database.pool.js";
import type { Tx } from "../../src/platform/db/database.service.js";
import { insertDemoRepository, inspectDemoRepository } from "../../test/support/m1/demo-seed.js";
import { insertDemoTenancy, inspectDemoTenancy } from "../../test/support/m5/demo-seed.js";

export class DemoSeedError extends Error {}

export interface DemoSeedStep {
  inspect(tx: Tx): Promise<"empty" | "complete" | "conflict">;
  insert(tx: Tx): Promise<void>;
}

function baseline(password: string): DemoSeedStep {
  return {
    async inspect(tx) {
      const tenancy = await inspectDemoTenancy(tx, password);
      const source = await inspectDemoRepository(tx);
      if (tenancy === "complete" && source === "complete") return "complete";
      if (tenancy === "empty" && source === "empty") return "empty";
      return "conflict";
    },
    async insert(tx) {
      await insertDemoTenancy(tx, password);
      await insertDemoRepository(tx);
    },
  };
}

/** The CLI validates the endpoint before passing it here. Tests provide an isolated PostgreSQL URL. */
export async function seedDemoDatabase(
  databaseUrl: string,
  password: string,
  extensions: readonly DemoSeedStep[] = [],
) {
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
      let inserted = false;
      for (const step of [baseline(password), ...extensions]) {
        const fixture = await step.inspect(tx);
        if (fixture === "complete") continue;
        if (fixture === "conflict") {
          throw new DemoSeedError(
            "Partial or conflicting demo data, or a different demo password. Existing data was preserved.",
          );
        }
        await step.insert(tx);
        if ((await step.inspect(tx)) !== "complete") {
          throw new DemoSeedError(
            "Demo seed verification failed. The transaction was rolled back.",
          );
        }
        inserted = true;
      }
      return inserted ? "seeded" : "already seeded";
    });
  } finally {
    await pool.end();
  }
}
