import { describe, expect, it } from "vitest";
import {
  checkOrgSlug,
  normalizeOrgSlug,
  ORG_SLUG_MAX_LENGTH,
  RESERVED_ORG_SLUGS,
} from "./org-slug.rules.js";

describe("organization slug rules", () => {
  it("[AC-M5.3.F01-01] accepts lowercase letters, digits and single hyphens, 3–40 long", () => {
    for (const slug of [
      "abc",
      "chainops-team",
      "team-42",
      "a1b",
      "x".repeat(ORG_SLUG_MAX_LENGTH),
    ]) {
      expect(checkOrgSlug(slug), slug).toBeUndefined();
    }
  });

  it("[AC-M5.3.F01-01] refuses the wrong length, characters and hyphen placement", () => {
    const bad = [
      "ab",
      "x".repeat(ORG_SLUG_MAX_LENGTH + 1),
      "-abc",
      "abc-",
      "a--b",
      "ABC",
      "a b c",
      "a_b",
      "tëam",
      "a/b",
      "",
    ];
    for (const slug of bad) expect(checkOrgSlug(slug), slug).toBe("invalid");
  });

  it("[AC-M5.3.F01-01] refuses reserved names", () => {
    for (const slug of ["api", "admin", "settings", "new"]) {
      expect(RESERVED_ORG_SLUGS.has(slug)).toBe(true);
      expect(checkOrgSlug(slug)).toBe("reserved");
    }
  });

  it("[AC-M5.3.F01-01] normalizes by trimming and lower-casing", () => {
    expect(normalizeOrgSlug("  ChainOps-Team ")).toBe("chainops-team");
  });
});
