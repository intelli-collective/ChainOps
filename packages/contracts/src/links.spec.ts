// @provider platform (lead, packages/contracts)
// @consumers tests only
/// <reference types="node" />
// ADR-003 Verification: each links.* helper produces a path that exists in apps/web/src/app.
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ProjectId } from "./common/brands.js";
import { links } from "./links.js";

const appDir = new URL("../../../apps/web/src/app/", import.meta.url);

/** One regex per page.tsx: route groups `(x)` dropped, `[param]` = one path segment. */
const routes = readdirSync(appDir, { recursive: true })
  .map(String)
  .filter((f) => f.replaceAll("\\", "/").endsWith("page.tsx"))
  .map((f) => {
    const segments = f
      .replaceAll("\\", "/")
      .split("/")
      .slice(0, -1)
      .filter((s) => !/^\(.*\)$/.test(s))
      .map((s) => (/^\[.+\]$/.test(s) ? "[^/]+" : s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    return new RegExp(`^/${segments.join("/")}$`.replace(/^\/\$$/, "^/$"));
  });

const exists = (path: string) => routes.some((r) => r.test(path));
const projectId = "01936f3e-8b7a-7cc4-9d2e-4b7a2f6c1d00" as ProjectId;

describe("links (ADR-003 rule 8)", () => {
  it("[AC-T-P-005-03] the web route tree is present", () => {
    expect(routes.length).toBeGreaterThan(40);
    expect(exists("/")).toBe(true);
  });

  it.each(Object.entries(links).filter(([k]) => k !== "projectSettings"))(
    "[AC-T-P-005-03] links.%s points at an existing route",
    (_name, build) => {
      const args = ["acme", projectId, 7].slice(0, build.length) as Parameters<typeof links.run>;
      const path = (build as (...a: unknown[]) => string)(...args);
      expect(path.startsWith("/")).toBe(true);
      expect(exists(path), path).toBe(true);
    },
  );

  it.each(["general", "integrations", "governance", "danger-zone"] as const)(
    "[AC-T-P-005-03] links.projectSettings(%s) points at an existing route",
    (tab) => {
      expect(exists(links.projectSettings("acme", projectId, tab))).toBe(true);
    },
  );

  it("[AC-T-P-005-02] matches the ADR-003 example and encodes segments", () => {
    expect(links.run("acme", projectId, 12)).toBe(`/orgs/acme/projects/${projectId}/build/runs/12`);
    expect(links.orgPeople("a/b c")).toBe("/orgs/a%2Fb%20c/people");
  });
});
