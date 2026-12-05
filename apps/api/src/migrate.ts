import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate as runMigrations } from "drizzle-orm/node-postgres/migrator";
import { createDatabasePool } from "./platform/db/database.pool.js";
import { loadConfig } from "./platform/config/load-config.js";
import { describeError } from "./platform/db/describe-error.js";
import { QueueService } from "./platform/queue/queue.service.js";

export async function migrate(connectionString = process.env.DATABASE_MIGRATOR_URL): Promise<void> {
  const pool = createDatabasePool("migrate", connectionString);
  try {
    const client = await pool.connect();
    client.release();
    const defaultRunMinutes = process.env.CHAINOPS_INSTALL_PROFILE === "hosted" ? 20 : 30;
    const runMinutes = Number(process.env.CHAINOPS_RUN_TIMEOUT_MINUTES ?? defaultRunMinutes);
    if (!Number.isSafeInteger(runMinutes) || runMinutes < 1) {
      throw new Error("Invalid CHAINOPS_RUN_TIMEOUT_MINUTES");
    }
    await QueueService.provision(pool, runMinutes);
    await runMigrations(drizzle({ client: pool }), {
      migrationsFolder: fileURLToPath(new URL("../db/migrations/", import.meta.url)),
      migrationsSchema: "drizzle",
      migrationsTable: "__drizzle_migrations",
    });
  } finally {
    await pool.end();
  }
}

if (import.meta.main) {
  try {
    // Validate first, so a bad setting ends the process with one line of names (ADR-009 rule 3).
    loadConfig("migrate");
    await migrate();
    console.log("Database migrations are up to date");
  } catch (error) {
    console.error(`Database migration failed: ${describeError(error)}`);
    process.exitCode = 1;
  }
}
