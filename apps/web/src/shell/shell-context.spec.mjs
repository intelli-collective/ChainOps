import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveShellContext } from "./shell-context.ts";

const organizations = [
  { id: "o1", name: "ChainOps Team", slug: "chainops-team", teamSize: "2-10", role: "owner" },
];
const projects = [
  {
    id: "p1",
    name: "ChainVault",
    description: null,
    framework: "hardhat",
    lifecycle: "active",
    createdAt: "2026-12-01T00:00:00.000Z",
  },
];

test("[#164] URL context resolves display names from the caller's own lists", () => {
  const context = { orgSlug: "chainops-team", projectId: "p1" };
  const resolved = resolveShellContext(context, organizations, projects);
  assert.equal(resolved.organization.name, "ChainOps Team");
  assert.equal(resolved.project.name, "ChainVault");
});

test("[#164] an unknown slug or project ID resolves to nothing, never a manufactured name", () => {
  const context = { orgSlug: "chainops-team", projectId: "p1" };
  assert.equal(resolveShellContext(context, [], projects).organization, undefined);
  assert.equal(resolveShellContext(context, undefined, undefined).project, undefined);
  assert.equal(
    resolveShellContext({ ...context, orgSlug: "unknown" }, organizations, projects).organization,
    undefined,
  );
  assert.equal(
    resolveShellContext({ ...context, projectId: "other" }, organizations, projects).project,
    undefined,
  );
});

test("[#164] an organization-level URL has no project", () => {
  const resolved = resolveShellContext({ orgSlug: "chainops-team" }, organizations, projects);
  assert.equal(resolved.project, undefined);
  assert.equal(resolved.organization.slug, "chainops-team");
});
