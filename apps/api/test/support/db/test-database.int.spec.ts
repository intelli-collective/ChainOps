// Sample integration test for the shared harness (#101). Copy this shape for module tests.
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { TEST_SCHEMA } from "./global-setup.js";
import { testDatabase, withRollbackTx } from "./test-database.js";

const probe = sql.raw(`${TEST_SCHEMA}.isolation_probe`);

describe("shared PostgreSQL harness", () => {
  it("[#101 AC1] runs on the migrated container as chainops_app", async () => {
    const { rows } = await testDatabase().execute<{ user: string; schemas: string[] }>(sql`
      SELECT current_user AS user,
             array(SELECT nspname::text FROM pg_namespace
                   WHERE nspname IN ('platform', 'pipeline', 'governance', 'deploy', 'monitor')
                   ORDER BY nspname) AS schemas
    `);
    expect(rows).toEqual([
      {
        user: "chainops_app",
        schemas: ["deploy", "governance", "monitor", "pipeline", "platform"],
      },
    ]);
  });

  it("[#101] passes errors from the test body through and still rolls back", async () => {
    const failure = new Error("body failed");
    await expect(
      withRollbackTx(async (tx) => {
        await tx.execute(sql`INSERT INTO ${probe} (label) VALUES ('failed')`);
        throw failure;
      }),
    ).rejects.toBe(failure);
  });
});

describe("[TST-04] parallel isolation", () => {
  // Both tests hold their transaction open until the other has written, so the reads below run
  // while both uncommitted rows exist.
  let arrived = 0;
  let release!: () => void;
  const bothWritten = new Promise<void>((resolve) => (release = resolve));
  const arrive = () => (++arrived === 2 ? release() : undefined);
  // If the other test failed before writing, fail fast instead of waiting for the test timeout.
  const otherTestWrote = async () => {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("the other parallel test did not write")), 3_000);
    });
    try {
      await Promise.race([bothWritten, timeout]);
    } finally {
      clearTimeout(timer);
    }
  };

  it.concurrent.each(["left", "right"])(
    "[#101 AC2] test %s sees only its own rows",
    async (label) => {
      const seen = await withRollbackTx(async (tx) => {
        await tx.execute(sql`INSERT INTO ${probe} (label) VALUES (${label})`);
        arrive();
        await otherTestWrote();
        return (await tx.execute<{ label: string }>(sql`SELECT label FROM ${probe}`)).rows;
      });
      expect(seen).toEqual([{ label }]);
    },
  );
});

describe("after the parallel tests", () => {
  it("[#101 AC2] leaves no rows behind", async () => {
    const { rows } = await testDatabase().execute(sql`SELECT label FROM ${probe}`);
    expect(rows).toEqual([]);
  });
});
