import { URL } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { navigation, isCurrent, availableNavigation, settingsNavigation } from "./navigation.ts";
import { featureAvailability } from "./feature-availability.ts";

const context = { orgSlug: "example", projectId: "project" };
test("[#103] fourteen sidebar destinations and all settings tabs resolve to existing routes", async () => {
  const items = navigation(context);
  assert.equal(items.length, 14);
  assert.equal(new Set(items.map((item) => item.id)).size, 14);
  assert.ok(!items.some((item) => item.id === "report"));
  for (const item of [...items, ...settingsNavigation(context)]) {
    const route = item.href.replace(
      "/orgs/example/projects/project",
      "../app/orgs/[orgSlug]/projects/[projectId]",
    );
    await access(new URL(`${route}/page.tsx`, import.meta.url));
  }
});
test("[#103] detail paths select parents without matching sibling prefixes", () => {
  for (const item of navigation(context)) {
    assert.ok(isCurrent(item.href, item.href));
    assert.ok(isCurrent(`${item.href}/detail`, item.href));
    if (item.id !== "settings") assert.ok(!isCurrent(`${item.href}-other`, item.href));
  }
  assert.ok(
    isCurrent("/orgs/example/projects/project/registry/entry/report", navigation(context)[6].href),
  );
  for (const tab of settingsNavigation(context))
    assert.ok(isCurrent(tab.href, navigation(context)[13].href));
});
test("[#103] unfinished navigation is absent and preview cannot enable production", () => {
  for (const override of [false, true]) {
    assert.deepEqual(
      availableNavigation(navigation(context), featureAvailability(false, override)),
      [],
    );
  }
  assert.equal(
    availableNavigation(navigation(context), featureAvailability(true, true)).length,
    14,
  );
});

test("[#103] feature map enables only delivered IDs and filters nested items", () => {
  const parent = {
    ...navigation(context)[0],
    children: [{ ...navigation(context)[1], id: "future" }],
  };
  assert.equal(availableNavigation([parent], { overview: true })[0].children.length, 0);
  assert.equal(availableNavigation(navigation(context), { registry: true })[0].id, "registry");
});
