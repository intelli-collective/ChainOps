import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveShellContext, standInOrganizations } from "./stand-in-context.ts";

test("[#103] URL context resolves display names without manufacturing membership", () => {
  const context = { orgSlug: "chainops-team", projectId: "019ae000-0000-7000-8000-000000000301" };
  assert.equal(resolveShellContext(context, standInOrganizations).project.name, "ChainVault");
  assert.equal(resolveShellContext(context, []).organization, undefined);
  assert.equal(
    resolveShellContext({ ...context, orgSlug: "unknown" }, standInOrganizations).project,
    undefined,
  );
  assert.equal(
    resolveShellContext({ ...context, projectId: "demo-reserve-flow" }, standInOrganizations)
      .project,
    undefined,
  );
});
