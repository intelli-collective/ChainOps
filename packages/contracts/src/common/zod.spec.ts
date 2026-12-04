// @provider platform (lead, packages/contracts)
// @consumers tests only
import { describe, expect, it } from "vitest";
import {
  actor,
  address,
  blockNumberString,
  chainId,
  commitSha,
  isoUtc,
  txHash,
  uint64String,
  uuidOf,
  weiString,
} from "./zod.js";

const ok = (schema: { safeParse(v: unknown): { success: boolean } }, v: unknown) =>
  schema.safeParse(v).success;

describe("decimal string helpers (ADR-005 rule 13)", () => {
  it("[AC-T-P-005-02] weiString accepts integers up to uint256 max", () => {
    expect(weiString.parse("0")).toBe("0");
    expect(weiString.parse("15000000000000000")).toBe("15000000000000000");
    expect(ok(weiString, (2n ** 256n - 1n).toString())).toBe(true);
    expect(ok(weiString, (2n ** 256n).toString())).toBe(false);
  });

  it.each(["", "-1", "01", "1.5", "1e18", " 1", "0x10", "+1"])(
    "[AC-T-P-005-02] weiString rejects %j",
    (v) => expect(ok(weiString, v)).toBe(false),
  );

  it("[AC-T-P-005-02] weiString rejects JSON numbers (R10)", () => {
    expect(ok(weiString, 1)).toBe(false);
  });

  it.each(["1e18", "-1", "01"])(
    "[AC-T-P-005-02] a malformed %j gets one format issue, not 'out of range' (R82-03)",
    (v) => {
      const issues = weiString.safeParse(v).error?.issues ?? [];
      expect(issues).toHaveLength(1);
      expect(issues[0]?.message).toMatch(/decimal integer string/);
    },
  );

  it("[AC-T-P-005-02] a well-formed value above the limit gets one 'out of range' issue", () => {
    const issues = weiString.safeParse((2n ** 256n).toString()).error?.issues ?? [];
    expect(issues.map((i) => i.message)).toEqual(["wei is out of range"]);
  });

  it("[AC-T-P-005-02] uint64String and blockNumberString stop at 2^64 - 1", () => {
    const max = (2n ** 64n - 1n).toString();
    expect(ok(uint64String, max)).toBe(true);
    expect(ok(uint64String, (2n ** 64n).toString())).toBe(false);
    expect(ok(blockNumberString, max)).toBe(true);
    expect(ok(blockNumberString, (2n ** 64n).toString())).toBe(false);
  });
});

describe("isoUtc (ADR-005 rule 6)", () => {
  it("[AC-T-P-005-02] accepts UTC with milliseconds and Z", () => {
    expect(isoUtc.parse("2027-01-15T09:30:12.345Z")).toBe("2027-01-15T09:30:12.345Z");
    expect(ok(isoUtc, "2028-02-29T00:00:00.000Z")).toBe(true);
  });

  it.each([
    "2027-01-15T09:30:12Z",
    "2027-01-15T09:30:12.345",
    "2027-01-15T09:30:12.345+00:00",
    "2027-01-15 09:30:12.345Z",
    "2027-02-30T00:00:00.000Z",
    "2027-13-01T00:00:00.000Z",
    "2027-01-15T24:00:00.000Z",
  ])("[AC-T-P-005-02] rejects %j", (v) => expect(ok(isoUtc, v)).toBe(false));
});

describe("address / txHash / commitSha (ADR-005 rules 16-17)", () => {
  it("[AC-T-P-005-02] address lowercases mixed-case input", () => {
    expect(address.parse("0x5FbDB2315678afecb367f032d93F642f64180aa3")).toBe(
      "0x5fbdb2315678afecb367f032d93f642f64180aa3",
    );
  });

  it.each([
    "5fbdb2315678afecb367f032d93f642f64180aa3",
    "0x5fbdb2315678afecb367f032d93f642f64180aa",
    "0x5fbdb2315678afecb367f032d93f642f64180aa3a",
    "0xZZbdb2315678afecb367f032d93f642f64180aa3",
  ])("[AC-T-P-005-02] address rejects %j", (v) => expect(ok(address, v)).toBe(false));

  it("[AC-T-P-005-02] txHash needs exactly 64 hex and lowercases", () => {
    const h = `0x${"AB".repeat(32)}`;
    expect(txHash.parse(h)).toBe(h.toLowerCase());
    expect(ok(txHash, `0x${"ab".repeat(31)}`)).toBe(false);
    expect(ok(txHash, "ab".repeat(32))).toBe(false);
  });

  it("[AC-T-P-005-02] commitSha is 40 lowercase hex", () => {
    expect(ok(commitSha, "a".repeat(40))).toBe(true);
    expect(ok(commitSha, "A".repeat(40))).toBe(false);
    expect(ok(commitSha, "a".repeat(39))).toBe(false);
  });
});

describe("chainId, uuidOf, actor", () => {
  it("[AC-T-P-005-02] chainId allows only the two chains as numbers (ADR-005 rule 15)", () => {
    expect(ok(chainId, 31337)).toBe(true);
    expect(ok(chainId, 11155111)).toBe(true);
    expect(ok(chainId, 1)).toBe(false);
    expect(ok(chainId, "31337")).toBe(false);
  });

  it("[AC-T-P-005-02] uuidOf accepts v7 and v5 UUIDs and rejects other strings", () => {
    const id = uuidOf<string>();
    expect(ok(id, "01936f3e-8b7a-7cc4-9d2e-4b7a2f6c1d00")).toBe(true);
    expect(ok(id, "2ed6657d-e927-568b-95e1-2665a8aea6a2")).toBe(true);
    expect(ok(id, "not-a-uuid")).toBe(false);
  });

  it("[AC-T-P-005-02] uuidOf lowercases, so one entity has one key (R82-02)", () => {
    expect(uuidOf<string>().parse("01936F3E-8B7A-7CC4-9D2E-4B7A2F6C1D00")).toBe(
      "01936f3e-8b7a-7cc4-9d2e-4b7a2f6c1d00",
    );
  });

  it("[AC-T-P-005-02] actor is strict and the component list is closed", () => {
    const userId = "01936f3e-8b7a-7cc4-9d2e-4b7a2f6c1d00";
    expect(ok(actor, { kind: "user", userId })).toBe(true);
    expect(ok(actor, { kind: "system", component: "m2.deployment-confirmer" })).toBe(true);
    expect(ok(actor, { kind: "system", component: "m2.anything" })).toBe(false);
    expect(ok(actor, { kind: "user", userId, role: "pm" })).toBe(false);
    expect(ok(actor, { kind: "admin", userId })).toBe(false);
  });
});
