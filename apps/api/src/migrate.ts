import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate as runMigrations } from "drizzle-orm/node-postgres/migrator";
import { createDatabasePool } from "./platform/db/database.pool.js";
import { describeError } from "./platform/db/describe-error.js";

export async function migrate(connectionString = process.env.DATABASE_MIGRATOR_URL): Promise<void> {
  const pool = createDatabasePool("migrate", connectionString);
  try {
    const client = await pool.connect();
    client.release();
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
    await migrate();
    console.log("Database migrations are up to date");
  } catch (error) {
    console.error(`Database migration failed: ${describeError(error)}`);
    process.exitCode = 1;
  }
}
