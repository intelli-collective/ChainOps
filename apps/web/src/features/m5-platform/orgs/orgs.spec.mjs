import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UnreadableResponseError,
  canCreateProject,
  filterProjects,
  parseOrgProjects,
  parseOrganization,
  parseOrganizationList,
  suggestSlug,
} from "./orgs.ts";

const organization = { id: "o1", name: "Acme", slug: "acme", teamSize: "just-me", role: "admin" };
const project = (over = {}) => ({
  id: "p1",
  name: "ChainVault",
  description: "Escrow contract",
  framework: "hardhat",
  lifecycle: "active",
  createdAt: "2026-12-01T00:00:00.000Z",
  role: null,
  ...over,
});

test("[AC-M5.3.F01] suggestSlug lower-cases and joins words with single hyphens", () => {
  assert.equal(suggestSlug("ChainOps Team"), "chainops-team");
  assert.equal(suggestSlug("  Intelli_collective!! "), "intelli-collective");
  assert.equal(suggestSlug("Café Ünïon"), "cafe-union");
  assert.equal(suggestSlug("---"), "");
  assert.equal(suggestSlug("a".repeat(60)).length, 40);
  assert.ok(!suggestSlug(`${"a".repeat(39)} b`).endsWith("-"));
});

test("[AC-M5.3.F02] an empty project list parses (the empty state is reachable)", () => {
  const parsed = parseOrgProjects({ organization, projects: [] });
  assert.deepEqual(parsed.projects, []);
  assert.equal(parsed.organization.role, "admin");
});

test("[AC-M5.3.F02] the parser keeps the project fields the list shows", () => {
  const [parsed] = parseOrgProjects({ organization, projects: [project()] }).projects;
  assert.deepEqual(Object.keys(parsed).sort(), [
    "createdAt",
    "description",
    "framework",
    "id",
    "lifecycle",
    "name",
  ]);
  assert.equal(
    parseOrgProjects({ organization, projects: [project({ description: null })] }).projects[0]
      .description,
    null,
  );
});

test("[AC-M5.3.F02] malformed responses are refused, never rendered", () => {
  for (const bad of [
    null,
    [],
    { projects: [] },
    { organization, projects: [project({ lifecycle: "gone" })] },
    { organization, projects: [project({ name: 7 })] },
    { organization: { ...organization, role: "root" }, projects: [] },
  ]) {
    assert.throws(() => parseOrgProjects(bad), UnreadableResponseError);
  }
  assert.throws(
    () => parseOrganization({ ...organization, slug: undefined }),
    UnreadableResponseError,
  );
  assert.throws(() => parseOrganizationList({ items: "no" }), UnreadableResponseError);
  assert.equal(parseOrganizationList({ items: [organization] })[0].slug, "acme");
});

test("[AC-M5.3.F02] search matches name or description; Active hides archived projects", () => {
  const list = [
    project(),
    project({ id: "p2", name: "TokenFactory", description: "ERC20 deployments" }),
    project({ id: "p3", name: "Old", description: null, lifecycle: "archived" }),
  ];
  assert.equal(filterProjects(list, "", "all").length, 3);
  assert.deepEqual(
    filterProjects(list, "", "active").map((p) => p.id),
    ["p1", "p2"],
  );
  assert.deepEqual(
    filterProjects(list, "  token ", "all").map((p) => p.id),
    ["p2"],
  );
  assert.deepEqual(
    filterProjects(list, "escrow", "all").map((p) => p.id),
    ["p1"],
  );
  assert.deepEqual(filterProjects(list, "old", "active"), []);
});

test("[AC-M5.3.F02] only Owner and Admin see project-creation actions (ADR-027 r5.1)", () => {
  assert.equal(canCreateProject("owner"), true);
  assert.equal(canCreateProject("admin"), true);
  assert.equal(canCreateProject("member"), false);
});
