import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate as runMigrations } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { migrate } from "../../migrate.js";
import { createDatabasePool } from "./database.pool.js";
import { DatabaseService } from "./database.service.js";

const exec = promisify(execFile);
const root = fileURLToPath(new URL("../../../../../", import.meta.url));
const api = join(root, "apps/api");
let container: StartedPostgreSqlContainer | undefined;
let admin: pg.Client;
let app: pg.Client;
let appUrl: string;
let migratorUrl: string;
let migrationRows: unknown[];
let rerunRows: unknown[];

beforeAll(async () => {
  const bootstrapPassword = randomBytes(24).toString("hex");
  container = await new PostgreSqlContainer("postgres:18-alpine")
    .withDatabase("chainops")
    .withPassword(bootstrapPassword)
    .start();
  admin = new pg.Client({ connectionString: container.getConnectionUri() });
  await admin.connect();

  const appPassword = randomBytes(24).toString("hex");
  const migratorPassword = randomBytes(24).toString("hex");
  // Hex comes from the local random generator. CREATE ROLE does not support bind parameters.
  await admin.query(`
    CREATE ROLE chainops_app LOGIN PASSWORD '${appPassword}';
    CREATE ROLE chainops_migrator LOGIN PASSWORD '${migratorPassword}';
    REVOKE CREATE, TEMPORARY ON DATABASE chainops FROM PUBLIC;
    GRANT CREATE ON DATABASE chainops TO chainops_migrator;
  `);

  const appConnection = new URL(container.getConnectionUri());
  appConnection.username = "chainops_app";
  appConnection.password = appPassword;
  appUrl = appConnection.href;

  const migratorConnection = new URL(container.getConnectionUri());
  migratorConnection.username = "chainops_migrator";
  migratorConnection.password = migratorPassword;
  migratorUrl = migratorConnection.href;

  app = new pg.Client({ connectionString: appUrl });
  await app.connect();

  const run = () =>
    exec("pnpm", ["db:migrate"], {
      cwd: root,
      env: { ...process.env, DATABASE_MIGRATOR_URL: migratorUrl },
    });
  const queryJournal = () =>
    admin.query("SELECT id, hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id");

  await run();
  migrationRows = (await queryJournal()).rows;
  await run();
  rerunRows = (await queryJournal()).rows;
});

afterAll(async () => {
  try {
    await Promise.all([app?.end(), admin?.end()]);
  } finally {
    await container?.stop();
  }
});

it("[#87 AC1] applies the five schemas and leaves the journal unchanged on rerun", async () => {
  const { rows } = await admin.query<{ name: string; owner: string }>(`
    SELECT nspname AS name, pg_get_userbyid(nspowner) AS owner
    FROM pg_namespace WHERE nspname IN ('platform', 'pipeline', 'governance', 'deploy', 'monitor')
    ORDER BY nspname
  `);
  expect(rows).toEqual(
    ["deploy", "governance", "monitor", "pipeline", "platform"].map((name) => ({
      name,
      owner: "chainops_migrator",
    })),
  );
  expect(migrationRows).toHaveLength(2);
  expect(rerunRows).toEqual(migrationRows);
});

it("[#87 AC2] grants the app role DML on future tables and denies DDL", async () => {
  const migrator = new pg.Client({ connectionString: migratorUrl });
  await migrator.connect();
  try {
    await migrator.query("CREATE TABLE pipeline.grant_check (id integer PRIMARY KEY)");
    await app.query("INSERT INTO pipeline.grant_check VALUES (1)");
    await app.query("UPDATE pipeline.grant_check SET id = 2");
    expect((await app.query("SELECT id FROM pipeline.grant_check")).rows).toEqual([{ id: 2 }]);
    await app.query("DELETE FROM pipeline.grant_check WHERE id = 2");

    for (const statement of [
      "CREATE SCHEMA grant_check",
      "CREATE TABLE public.grant_check (id integer)",
      "CREATE TABLE pipeline.other_table (id integer)",
      "CREATE TEMP TABLE grant_check (id integer)",
      "ALTER TABLE pipeline.grant_check ADD COLUMN other integer",
      "TRUNCATE TABLE pipeline.grant_check",
      "DROP TABLE pipeline.grant_check",
    ]) {
      await expect(app.query(statement)).rejects.toMatchObject({ code: "42501" });
    }
    await expect(migrate(appUrl)).rejects.toThrow("must use chainops_migrator");
  } finally {
    await migrator.end();
  }
});

it("[DB-16] rolls back writes when a transaction fails", async () => {
  await admin.query(
    "SET ROLE chainops_migrator; CREATE TABLE pipeline.rollback_check (id integer); RESET ROLE",
  );
  vi.stubEnv("DATABASE_URL", appUrl);
  const database = new DatabaseService("worker");
  try {
    await database.connect();
    const failure = new Error("Roll back the test write");
    await expect(
      database.withTransaction(async (tx) => {
        await tx.execute(sql`INSERT INTO pipeline.rollback_check VALUES (3)`);
        throw failure;
      }),
    ).rejects.toBe(failure);
    expect((await database.db.execute(sql`SELECT id FROM pipeline.rollback_check`)).rows).toEqual(
      [],
    );
  } finally {
    vi.unstubAllEnvs();
    await database.onApplicationShutdown();
  }
});

it("[#87] applies a module's first table migration on top of the base migrations", async () => {
  // Under node_modules so that the probe table file can resolve drizzle-orm.
  await mkdir(join(api, "node_modules/.cache"), { recursive: true });
  const directory = await mkdtemp(join(api, "node_modules/.cache/migration-probe-"));
  const pool = createDatabasePool("migrate", migratorUrl);
  try {
    const migrations = join(directory, "migrations");
    await cp(join(api, "db/migrations"), migrations, { recursive: true });
    await cp(join(api, "db/bootstrap-schema.ts"), join(directory, "bootstrap-schema.ts"));
    await writeFile(
      join(directory, "probe.table.ts"),
      `import { integer, pgSchema } from "drizzle-orm/pg-core";
export const pipeline = pgSchema("pipeline");
export const probeRows = pipeline.table("probe_rows", { id: integer().primaryKey() });
`,
    );
    await writeFile(
      join(directory, "drizzle.config.json"),
      JSON.stringify({
        dialect: "postgresql",
        schema: ["./bootstrap-schema.ts", "./probe.table.ts"],
        out: "./migrations",
      }),
    );
    await exec(
      join(api, "node_modules/.bin/drizzle-kit"),
      ["generate", "--config", "drizzle.config.json", "--name", "m1_probe"],
      { cwd: directory },
    );
    const file = (await readdir(migrations)).find((name) => name.endsWith("_m1_probe.sql"));
    expect(await readFile(join(migrations, file ?? ""), "utf8")).not.toContain("CREATE SCHEMA");

    await runMigrations(drizzle({ client: pool }), {
      migrationsFolder: migrations,
      migrationsSchema: "drizzle",
      migrationsTable: "__drizzle_migrations",
    });
    expect((await app.query("SELECT id FROM pipeline.probe_rows")).rows).toEqual([]);
  } finally {
    await pool.end();
    await rm(directory, { recursive: true, force: true });
  }
});

it.each([
  ["api", "30s"],
  ["worker", "5min"],
] as const)("[DB-46] sets the %s session timeouts", async (runtime, statementTimeout) => {
  const pool = createDatabasePool(runtime, appUrl);
  try {
    const { rows } = await pool.query(`
      SELECT current_setting('statement_timeout') AS statement,
             current_setting('idle_in_transaction_session_timeout') AS idle
    `);
    expect(rows).toEqual([{ statement: statementTimeout, idle: "1min" }]);
  } finally {
    await pool.end();
  }
});

it.each([
  ["main.js", "API startup failed"],
  ["worker.js", "Worker failed"],
])("[DB-37] %s exits with the cause when it is given the migrator role", async (entry, prefix) => {
  const started = exec(process.execPath, [join(api, "dist", entry)], {
    env: { ...process.env, DATABASE_URL: migratorUrl, CHAINOPS_API_PORT: "0" },
    timeout: 30_000,
  });

  await expect(started).rejects.toMatchObject({
    code: 1,
    stderr: expect.stringContaining(
      `${prefix}: DatabaseRoleError: The database connection must use chainops_app`,
    ) as string,
  });
});
