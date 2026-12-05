import { describe, expect, it } from "vitest";
import { meetsPasswordPolicy, normalizeEmail } from "./sign-up.rules.js";

describe("sign-up rules", () => {
  it("[M5.2.F01] normalizes the e-mail: trimmed and lower-cased (T-01)", () => {
    expect(normalizeEmail("  Ada.Lovelace@Example.TEST \t")).toBe("ada.lovelace@example.test");
  });

  it("[M5.2.F01] accepts 8–128 characters with a number and a symbol (ADR-019 r4.2)", () => {
    expect(meetsPasswordPolicy("abcdef1!")).toBe(true);
    expect(meetsPasswordPolicy(`${"a".repeat(126)}1!`)).toBe(true);
    expect(meetsPasswordPolicy("pass word 9_")).toBe(true);
  });

  it.each([
    ["too short", "abcde1!"],
    ["too long", `${"a".repeat(127)}1!`],
    ["no number", "abcdefg!"],
    ["no symbol", "abcdefg1"],
    ["whitespace is not a symbol", "abcdef1 "],
    ["empty", ""],
  ])("[M5.2.F01] refuses a password that is %s", (_label, password) => {
    expect(meetsPasswordPolicy(password)).toBe(false);
  });

  it("[M5.2.F01] counts code points, not UTF-16 units", () => {
    // 7 emoji = 14 UTF-16 units but 7 characters, plus "1": 8 characters, emoji are symbols.
    expect(meetsPasswordPolicy(`${"🔒".repeat(7)}1`)).toBe(true);
    expect(meetsPasswordPolicy(`${"🔒".repeat(6)}1`)).toBe(false);
  });
});
