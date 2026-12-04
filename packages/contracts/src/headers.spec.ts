// @provider platform (lead, packages/contracts)
// @consumers tests only
/// <reference types="node" />
// AC-T-P-005-04: each file starts with `// @provider` / `// @consumers` headers (ADR-011 rule 8).
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const srcDir = new URL("./", import.meta.url);
const files = readdirSync(srcDir, { recursive: true })
  .map(String)
  .filter((f) => f.endsWith(".ts"));

describe("contract file headers", () => {
  it.each(files)("[AC-T-P-005-04] %s starts with @provider and @consumers", (file) => {
    const [first, second] = readFileSync(new URL(file, srcDir), "utf8").split("\n");
    expect(first).toMatch(/^\/\/ @provider \S/);
    expect(second).toMatch(/^\/\/ @consumers \S/);
  });
});
