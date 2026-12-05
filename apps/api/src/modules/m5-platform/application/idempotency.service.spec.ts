import { describe, expect, it } from "vitest";
import type { IdempotencyKeyRow } from "../infra/idempotency-keys.repository.js";
import { decideExisting, parseIdempotencyKey, requestFingerprint } from "./idempotency.service.js";

const KEY = "019AE000-0000-7000-8000-0000000000AA";

function row(overrides: Partial<IdempotencyKeyRow>): IdempotencyKeyRow {
  return {
    actorUserId: "019ae000-0000-7000-8000-000000000001",
    key: KEY.toLowerCase(),
    requestFingerprint: "fp-1",
    method: "POST",
    path: "/api/v1/x",
    state: "in_progress",
    responseStatus: null,
    responseBody: null,
    createdAt: new Date(),
    expiresAt: new Date(),
    ...overrides,
  };
}

describe("parseIdempotencyKey", () => {
  it("[ADR-007 r12] accepts one UUID and lower-cases it", () => {
    expect(parseIdempotencyKey(` ${KEY} `)).toBe(KEY.toLowerCase());
  });

  it("[ADR-007 r12] refuses a missing, repeated or non-UUID value", () => {
    expect(parseIdempotencyKey(undefined)).toBeUndefined();
    expect(parseIdempotencyKey([KEY, KEY])).toBeUndefined();
    expect(parseIdempotencyKey("not-a-uuid")).toBeUndefined();
    expect(parseIdempotencyKey("")).toBeUndefined();
  });
});

describe("requestFingerprint", () => {
  it("[ADR-007 r12] is stable for the same method, path and body", () => {
    expect(requestFingerprint("post", "/a", { x: 1 })).toBe(
      requestFingerprint("POST", "/a", { x: 1 }),
    );
    expect(requestFingerprint("POST", "/a", { x: 1 })).toMatch(/^[0-9a-f]{64}$/);
  });

  it("[ADR-007 r12] changes with the body or the path", () => {
    const base = requestFingerprint("POST", "/a", { x: 1 });
    expect(requestFingerprint("POST", "/a", { x: 2 })).not.toBe(base);
    expect(requestFingerprint("POST", "/b", { x: 1 })).not.toBe(base);
    expect(requestFingerprint("POST", "/a", undefined)).toBe(
      requestFingerprint("POST", "/a", null),
    );
  });
});

describe("decideExisting", () => {
  it("[AC-T-M5-012-02] different fingerprint → reused, whatever the state", () => {
    expect(decideExisting(row({}), "fp-2")).toEqual({ kind: "reused" });
    expect(
      decideExisting(row({ state: "completed", responseStatus: 201, responseBody: {} }), "fp-2"),
    ).toEqual({ kind: "reused" });
  });

  it("[API-19] same fingerprint while in progress → in_progress", () => {
    expect(decideExisting(row({}), "fp-1")).toEqual({ kind: "in_progress" });
  });

  it("[AC-T-M5-012-01] same fingerprint when completed → replay the stored status and body", () => {
    const done = row({ state: "completed", responseStatus: 201, responseBody: { id: "a" } });
    expect(decideExisting(done, "fp-1")).toEqual({
      kind: "replay",
      status: 201,
      body: { id: "a" },
    });
  });
});
