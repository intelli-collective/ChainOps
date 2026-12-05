// Integration tests for platform.users and platform.sessions (Shared-Tables T-01, T-02; #97).
import { describe, expect, it } from "vitest";
import { fx } from "../../../../../test/support/fixtures/index.js";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import type { Tx } from "../../../../platform/db/database.service.js";
import { sessions } from "./sessions.table.js";
import { users } from "./users.table.js";

const termsAcceptedAt = new Date("2026-12-05T10:00:00.000Z");

/** A valid users row; the hash is a placeholder string, not a real password hash (TST-07). */
const userRow = (email: string) => ({
  id: fx.user.developer.id,
  fullName: fx.user.developer.displayName,
  email,
  passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
  termsAcceptedAt,
});

/** The PostgreSQL error code and constraint name behind a failed Drizzle query. */
async function pgFailure(
  action: Promise<unknown>,
): Promise<{ code?: string; constraint?: string }> {
  try {
    await action;
  } catch (error) {
    let cause: unknown = error;
    while (cause instanceof Error && !("code" in cause) && cause.cause !== undefined) {
      cause = cause.cause;
    }
    const { code, constraint } = cause as { code?: string; constraint?: string };
    return { code, constraint };
  }
  throw new Error("expected the query to fail");
}

const insertUser = (tx: Tx, row: ReturnType<typeof userRow>) => tx.insert(users).values(row);

describe("platform.users", () => {
  it("[T-01] stores a normalized e-mail with database defaults", async () => {
    const row = await withRollbackTx(async (tx) => {
      const [inserted] = await insertUser(tx, userRow(fx.user.developer.email)).returning();
      return inserted;
    });
    expect(row).toMatchObject({
      email: fx.user.developer.email,
      failedLoginCount: 0,
      emailVerifiedAt: null,
      lockedUntil: null,
    });
    expect(row?.createdAt).toBeInstanceOf(Date);
  });

  it("[T-01] rejects a second user with the same normalized e-mail", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await insertUser(tx, userRow(fx.user.developer.email));
      return pgFailure(insertUser(tx, { ...userRow(fx.user.developer.email), id: fx.user.pm.id }));
    });
    expect(failure).toEqual({ code: "23505", constraint: "users_email_key" });
  });

  it.each([
    ["upper case", "Dev1@ChainOps.example"],
    ["surrounding spaces", " dev1@chainops.example "],
  ])("[T-01] rejects an e-mail that is not normalized (%s)", async (_label, email) => {
    const failure = await withRollbackTx((tx) => pgFailure(insertUser(tx, userRow(email))));
    expect(failure).toEqual({ code: "23514", constraint: "users_email_check" });
  });
});

describe("platform.sessions", () => {
  it("[T-02] rejects a session for a user that does not exist", async () => {
    const failure = await withRollbackTx((tx) =>
      pgFailure(
        tx.insert(sessions).values({
          tokenHash: "0".repeat(64),
          userId: fx.user.developer.id,
          idleExpiresAt: new Date("2026-12-12T10:00:00.000Z"),
          absoluteExpiresAt: new Date("2027-01-04T10:00:00.000Z"),
        }),
      ),
    );
    expect(failure).toEqual({ code: "23503", constraint: "sessions_user_id_fkey" });
  });
});
