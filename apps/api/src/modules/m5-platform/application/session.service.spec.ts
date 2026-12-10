import type { UserId } from "@chainops/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type { NewSessionRow, SessionRow } from "../infra/sessions.repository.js";
import {
  hashSessionToken,
  SESSION_ABSOLUTE_MS,
  SESSION_IDLE_MS,
  SessionService,
} from "./session.service.js";

const USER = "019ae000-0000-7000-8000-000000000101" as UserId;
const T0 = new Date("2026-12-05T10:00:00.000Z");
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const tx = {} as Tx;

/** In-memory stand-in for the repository: one map keyed by token hash. */
function fakeRepository() {
  const rows = new Map<string, SessionRow>();
  const touch = vi.fn((_db: unknown, id: string, lastSeenAt: Date, idleExpiresAt: Date) => {
    for (const row of rows.values()) {
      if (row.id === id) Object.assign(row, { lastSeenAt, idleExpiresAt });
    }
    return Promise.resolve();
  });
  const repo = {
    insert: vi.fn((_db: unknown, row: NewSessionRow) => {
      const stored = { id: `s-${rows.size + 1}`, ...row } as SessionRow;
      rows.set(row.tokenHash, stored);
      return Promise.resolve(stored);
    }),
    findByTokenHash: vi.fn((_db: unknown, hash: string) => Promise.resolve(rows.get(hash))),
    touch,
    deleteByTokenHash: vi.fn(),
    deleteById: vi.fn(),
    deleteByUser: vi.fn(),
    deleteExpired: vi.fn(),
  };
  return { rows, repo, touch };
}

describe("SessionService", () => {
  let rows: Map<string, SessionRow>;
  let repo: ReturnType<typeof fakeRepository>["repo"];
  let service: SessionService;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0);
    ({ rows, repo } = fakeRepository());
    service = new SessionService({ db: {} } as DatabaseService, repo);
  });
  afterEach(() => vi.useRealTimers());

  it("[ADR-019 r1.1-1.2] stores only the hash of a 32-byte base64url token with 7 d / 30 d expiry", async () => {
    const created = await service.createInTx(tx, USER, {
      userAgentSummary: "Firefox",
      ip: "10.0.0.1",
    });
    expect(created.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(created.token, "base64url")).toHaveLength(32);
    const row = rows.get(hashSessionToken(created.token));
    expect(row).toBeDefined();
    expect(JSON.stringify(row)).not.toContain(created.token);
    expect(row?.idleExpiresAt.getTime()).toBe(T0.getTime() + SESSION_IDLE_MS);
    expect(row?.absoluteExpiresAt.getTime()).toBe(T0.getTime() + SESSION_ABSOLUTE_MS);
    expect(created.absoluteExpiresAt.getTime()).toBe(T0.getTime() + 30 * DAY);
  });

  it("[ADR-019 r1.5] makes a new token for every sign-in", async () => {
    const a = await service.createInTx(tx, USER);
    const b = await service.createInTx(tx, USER);
    expect(a.token).not.toBe(b.token);
  });

  it("[ADR-019 r1.3] finds a live session by its token and returns no roles", async () => {
    const created = await service.createInTx(tx, USER);
    expect(await service.lookup(created.token)).toEqual({
      sessionId: created.sessionId,
      userId: USER,
    });
  });

  it("[ADR-019 r1.3] refuses a missing, malformed or unknown token without a lookup for bad shapes", async () => {
    expect(await service.lookup(undefined)).toBeNull();
    expect(await service.lookup("not-a-token")).toBeNull();
    expect(repo.findByTokenHash).not.toHaveBeenCalled();
    expect(await service.lookup("A".repeat(43))).toBeNull();
  });

  it("[ADR-019 r1.1] refuses a session idle for 7 days", async () => {
    const created = await service.createInTx(tx, USER);
    vi.setSystemTime(T0.getTime() + 7 * DAY);
    expect(await service.lookup(created.token)).toBeNull();
  });

  it("[ADR-019 r1.1] refuses a session past its 30-day absolute expiry even when active", async () => {
    const created = await service.createInTx(tx, USER);
    for (let day = 6; day < 30; day += 6) {
      vi.setSystemTime(T0.getTime() + day * DAY);
      expect(await service.lookup(created.token)).not.toBeNull();
    }
    vi.setSystemTime(T0.getTime() + 30 * DAY);
    expect(await service.lookup(created.token)).toBeNull();
  });

  it("[ADR-019 r1.3] writes last seen at most every 10 minutes and never slides past the absolute expiry", async () => {
    const touch = repo.touch;
    const created = await service.createInTx(tx, USER);
    vi.setSystemTime(T0.getTime() + 9 * MIN);
    await service.lookup(created.token);
    expect(touch).not.toHaveBeenCalled();

    vi.setSystemTime(T0.getTime() + 10 * MIN);
    await service.lookup(created.token);
    expect(touch).toHaveBeenCalledTimes(1);
    expect(touch.mock.calls[0]?.[3]).toEqual(new Date(T0.getTime() + 10 * MIN + SESSION_IDLE_MS));

    // Stay active (a request every 6 days) until the slide reaches the absolute expiry.
    for (const day of [6, 12, 18, 24, 29]) {
      vi.setSystemTime(T0.getTime() + day * DAY);
      expect(await service.lookup(created.token)).not.toBeNull();
    }
    expect(touch.mock.lastCall?.[3]).toEqual(new Date(T0.getTime() + SESSION_ABSOLUTE_MS));
  });

  it("[ADR-019 r1.5, r9.1] revokes one session, or all of a user's sessions except the kept one", async () => {
    await service.revokeInTx(tx, "s-1");
    expect(repo.deleteById).toHaveBeenCalledWith(tx, "s-1");
    await service.revokeAllForUserInTx(tx, USER, "s-2");
    expect(repo.deleteByUser).toHaveBeenCalledWith(tx, USER, "s-2");
  });

  it("[ADR-019 r1.5] sign-out deletes by the token's hash; a malformed or missing token is a no-op", async () => {
    const created = await service.createInTx(tx, USER);
    await service.revokeByToken(created.token);
    expect(repo.deleteByTokenHash).toHaveBeenCalledWith({}, hashSessionToken(created.token));
    repo.deleteByTokenHash.mockClear();
    await service.revokeByToken(undefined);
    await service.revokeByToken("not a token");
    expect(repo.deleteByTokenHash).not.toHaveBeenCalled();
  });
});
