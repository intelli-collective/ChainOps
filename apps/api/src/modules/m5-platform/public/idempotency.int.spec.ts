// C-039 contract: M5 idempotency store (T-12, ADR-007 rule 12). Real side only: the store has no
// stand-in because its only consumer, C-012, runs against the real provider. Everything runs in one
// test transaction that is rolled back afterwards; commit-time behavior is covered by the C-012
// suite in M4 (`governance-service.int.spec.ts`).
// The file seeds its own tenant (IDs no other file uses), as audit.int.spec.ts does (R132-01).
import type {
  CallContext,
  CorrelationId,
  m5,
  OrganizationId,
  ProjectId,
  RequestKey,
  Tx,
  UserId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  openRollbackTx,
  type RollbackFixture,
} from "../../../../test/support/m5/permission-real.js";
import type { DatabaseService, Tx as DbTx } from "../../../platform/db/database.service.js";
import { IdempotencyService } from "../application/idempotency.service.js";
import { IdempotencyKeysRepository } from "../infra/idempotency-keys.repository.js";
import { organizations } from "../infra/tables/organizations.table.js";
import { projects } from "../infra/tables/projects.table.js";
import { users } from "../infra/tables/users.table.js";
import { IdempotencyFacade } from "./idempotency.facade.js";

const organizationId = "019ae000-0000-7000-8000-0000000a0801" as OrganizationId;
const projectId = "019ae000-0000-7000-8000-0000000a0901" as ProjectId;
const userA = "019ae000-0000-7000-8000-0000000a0701" as UserId;
const userB = "019ae000-0000-7000-8000-0000000a0702" as UserId;
const key = "019ae000-0000-7000-8000-0000000a0a01" as RequestKey;
const resource = { type: "run", id: "019ae000-0000-7000-8000-0000000a0b01" } as const;

const ctxOf = (userId: UserId): CallContext => ({
  actor: { kind: "user", userId },
  organizationId,
  projectId,
  correlationId: "019ae000-0000-7000-8000-000000000c39" as CorrelationId,
});
const command = (overrides: Partial<m5.IdempotentCommand> = {}): m5.IdempotentCommand => ({
  requestKey: key,
  operation: "m4.decide-run",
  organizationId,
  projectId,
  resource,
  payload: { decision: "approve", note: null, reason: null },
  ...overrides,
});

async function seedTenant(db: DbTx): Promise<void> {
  await db.insert(users).values(
    [
      { id: userA, fullName: "Idem A", email: "idem-a@chainops.example" },
      { id: userB, fullName: "Idem B", email: "idem-b@chainops.example" },
    ].map((u) => ({
      ...u,
      // Placeholder string, not a real password hash (TST-07).
      passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
      termsAcceptedAt: new Date("2026-12-05T10:00:00.000Z"),
    })),
  );
  await db.insert(organizations).values({
    id: organizationId,
    name: "Idempotency Test Org",
    slug: "idempotency-test-org",
    teamSize: "2-10",
    createdByUserId: userA,
  });
  await db.insert(projects).values({
    id: projectId,
    organizationId,
    name: "Idempotency Test Project",
    framework: "hardhat",
    createdByUserId: userA,
  });
}

describe("[C-039] IdempotencyStore (real)", () => {
  let fixture: RollbackFixture | undefined;
  let tx: Tx;
  let store: m5.IdempotencyStore;
  beforeAll(async () => {
    fixture = await openRollbackTx();
    await seedTenant(fixture.tx);
    tx = fixture.tx;
    const database = { db: fixture.tx } as unknown as DatabaseService;
    store = new IdempotencyFacade(
      new IdempotencyService(database, new IdempotencyKeysRepository()),
    );
  });
  afterAll(async () => {
    await fixture?.rollback();
  });

  it("claims a new key, then replays the stored response for the same command", async () => {
    expect(await store.claimInTx(tx, ctxOf(userA), command())).toEqual({ kind: "claimed" });
    const response = { approvalStatus: "approved", decidedAt: "2026-12-15T10:00:00.000Z" };
    expect(await store.completeInTx(tx, ctxOf(userA), key, response)).toBe(true);
    expect(await store.claimInTx(tx, ctxOf(userA), command())).toEqual({
      kind: "replay",
      response,
    });
  });

  it("treats key order inside the payload as the same command", async () => {
    const reordered = command({ payload: { reason: null, note: null, decision: "approve" } });
    expect(await store.claimInTx(tx, ctxOf(userA), reordered)).toMatchObject({ kind: "replay" });
  });

  it.each([
    ["payload", { payload: { decision: "reject", note: null, reason: "No." } }],
    ["operation", { operation: "m4.other-command" }],
    ["resource", { resource: { type: "run", id: "019ae000-0000-7000-8000-0000000a0b02" } }],
  ] as const)("refuses the same key with another %s as reused", async (_name, change) => {
    const changed = command(change);
    expect(await store.claimInTx(tx, ctxOf(userA), changed)).toEqual({ kind: "reused" });
  });

  it("scopes a key to its actor: another user claims the same key afresh", async () => {
    expect(await store.claimInTx(tx, ctxOf(userB), command())).toEqual({ kind: "claimed" });
    expect(await store.claimInTx(tx, ctxOf(userA), command())).toMatchObject({ kind: "replay" });
  });

  it("reports an unfinished claim by the same command as in progress", async () => {
    const other = "019ae000-0000-7000-8000-0000000a0a02" as RequestKey;
    expect(await store.claimInTx(tx, ctxOf(userA), command({ requestKey: other }))).toEqual({
      kind: "claimed",
    });
    expect(await store.claimInTx(tx, ctxOf(userA), command({ requestKey: other }))).toEqual({
      kind: "in_progress",
    });
  });

  it("releases the key when the response is over the size cap, so a retry claims again", async () => {
    const big = "019ae000-0000-7000-8000-0000000a0a03" as RequestKey;
    await store.claimInTx(tx, ctxOf(userA), command({ requestKey: big }));
    expect(await store.completeInTx(tx, ctxOf(userA), big, { text: "x".repeat(70 * 1024) })).toBe(
      false,
    );
    expect(await store.claimInTx(tx, ctxOf(userA), command({ requestKey: big }))).toEqual({
      kind: "claimed",
    });
  });

  it("refuses a system actor: keys belong to a signed-in user", async () => {
    const system: CallContext = {
      ...ctxOf(userA),
      actor: { kind: "system", component: "platform.maintenance" },
    };
    await expect(store.claimInTx(tx, system, command())).rejects.toThrow(/signed-in user/);
  });

  it("stores the T-12 row with method COMMAND and the operation as path", async () => {
    const result = await (tx as DbTx).execute(
      sql`select method, path, state from platform.idempotency_keys where actor_user_id = ${userA} and key = ${key}`,
    );
    expect(result.rows[0]).toMatchObject({
      method: "COMMAND",
      path: "m4.decide-run",
      state: "completed",
    });
  });
});
