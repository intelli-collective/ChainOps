import { sql } from "drizzle-orm";
import { expect } from "vitest";
import type { Tx } from "../../../src/platform/db/database.service.js";

export const missingId = "019ae000-0000-7000-8000-000000000999";

export async function expectPgError(
  tx: Tx,
  operation: (savepoint: Tx) => PromiseLike<unknown>,
  code: string,
  constraint?: string,
) {
  await expect(
    tx.transaction(async (savepoint) => {
      await operation(savepoint as Tx);
    }),
  ).rejects.toMatchObject({ cause: { code, ...(constraint && { constraint }) } });
}

export async function expectEvidencePrivileges(tx: Tx, table: "security_scans" | "findings") {
  const name = `governance.${table}`;
  const privileges = await tx.execute<{ role: string; privilege: string; allowed: boolean }>(sql`
    SELECT current_user AS role, p AS privilege, has_table_privilege(${name}, p) AS allowed
    FROM unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) AS p
  `);
  expect(new Set(privileges.rows.map(({ role }) => role))).toEqual(new Set(["chainops_app"]));
  expect(
    Object.fromEntries(privileges.rows.map(({ privilege, allowed }) => [privilege, allowed])),
  ).toEqual({ SELECT: true, INSERT: true, UPDATE: true, DELETE: false, TRUNCATE: false });
  const relation = sql.identifier(table);
  await expectPgError(tx, (sp) => sp.execute(sql`DELETE FROM governance.${relation}`), "42501");
  await expectPgError(tx, (sp) => sp.execute(sql`TRUNCATE governance.${relation}`), "42501");
  await expectPgError(
    tx,
    (sp) => sp.execute(sql`ALTER TABLE governance.${relation} ADD COLUMN unexpected text`),
    "42501",
  );
}
