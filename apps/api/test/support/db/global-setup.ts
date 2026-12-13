// Vitest global setup for the integration project (ADR-010 rule 2, TST-03).
// Starts one PostgreSQL 18 container for the run, creates the two roles that production uses,
// applies the migrations once as chainops_migrator, and hands the app role URL to every test file.
import { randomBytes } from "node:crypto";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import pg from "pg";
import type { TestProject } from "vitest/node";
import { migrate } from "../../../src/migrate.js";

declare module "vitest" {
  interface ProvidedContext {
    /** chainops_app connection URL with a per-run random password. */
    databaseUrl: string;
  }
}

/** Test-only schema for harness probes. Module tests use their own schema's tables. */
export const TEST_SCHEMA = "chainops_test";

interface TestPostgres {
  readonly databaseUrl: string;
  readonly migratorUrl: string;
  stop(): Promise<void>;
}

let sharedDatabase: TestPostgres | undefined;

export async function setup(project: TestProject): Promise<void> {
  sharedDatabase = await startTestDatabase();
  project.provide("databaseUrl", sharedDatabase.databaseUrl);
}

export async function teardown(): Promise<void> {
  await sharedDatabase?.stop();
}

/** A private migrated database for tests that must commit across connections. */
export async function startTestDatabase(): Promise<TestPostgres> {
  const container = await new PostgreSqlContainer("postgres:18-alpine")
    .withDatabase("chainops")
    .withPassword(randomBytes(24).toString("hex"))
    .start();

  const appPassword = randomBytes(24).toString("hex");
  const migratorPassword = randomBytes(24).toString("hex");
  const admin = new pg.Client({ connectionString: container.getConnectionUri() });
  try {
    await admin.connect();
    try {
      // Same role setup as #87's database.int.spec.ts. Hex passwords come from the local random
      // generator; CREATE ROLE does not take bind parameters.
      await admin.query(`
        CREATE ROLE chainops_app LOGIN PASSWORD '${appPassword}';
        CREATE ROLE chainops_migrator LOGIN PASSWORD '${migratorPassword}';
        REVOKE CREATE, TEMPORARY ON DATABASE chainops FROM PUBLIC;
        GRANT CREATE ON DATABASE chainops TO chainops_migrator;
      `);

      await migrate(withRole(container, "chainops_migrator", migratorPassword));

      // The harness's own probe table lives outside the five module schemas, so it never shows up
      // in a module's migration or snapshot.
      await admin.query(`
        SET ROLE chainops_migrator;
        CREATE SCHEMA ${TEST_SCHEMA};
        CREATE TABLE ${TEST_SCHEMA}.isolation_probe (label text NOT NULL);
        GRANT USAGE ON SCHEMA ${TEST_SCHEMA} TO chainops_app;
        GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${TEST_SCHEMA} TO chainops_app;
        RESET ROLE;
      `);
    } finally {
      await admin.end();
    }
  } catch (error) {
    await container.stop();
    throw error;
  }

  return {
    databaseUrl: withRole(container, "chainops_app", appPassword),
    migratorUrl: withRole(container, "chainops_migrator", migratorPassword),
    stop: async () => {
      await container.stop();
    },
  };
}

function withRole(started: StartedPostgreSqlContainer, user: string, password: string): string {
  const url = new URL(started.getConnectionUri());
  url.username = user;
  url.password = password;
  return url.href;
}
