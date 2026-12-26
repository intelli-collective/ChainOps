import { URL } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import {
  navigation,
  navigationExpansion,
  isCurrent,
  isActiveNavigationItem,
  availableNavigation,
  settingsNavigation,
} from "./navigation.ts";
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
    // Only delivered screens show in production (#203 deployments, #177 environments,
    // #147 the audit log, #242 artifacts).
    assert.deepEqual(
      availableNavigation(navigation(context), featureAvailability(false, override)).map(
        (item) => item.id,
      ),
      [
        "build",
        "artifacts",
        "scans",
        "approvals",
        "deployments",
        "registry",
        "monitoring",
        "alerts",
        "environments",
        "audit",
      ],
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

test("[#103] build submenu reuses the approved runs route and excludes configuration", () => {
  const build = availableNavigation(navigation(context), featureAvailability(true, true)).find(
    (item) => item.id === "build",
  );
  assert.equal(build.children.length, 1);
  assert.equal(build.children[0].label, "Runs");
  assert.equal(build.children[0].href, build.href);
});

test("[#103 R103-02] route entry and history reveal submenu without resetting manual state", () => {
  const menu = navigation(context);
  const overview = "/orgs/example/projects/project/overview";
  const run = "/orgs/example/projects/project/build/runs/128";
  let state = navigationExpansion(undefined, overview, menu);
  assert.equal(state.expanded.build, false);
  state = navigationExpansion(state, run, menu);
  assert.equal(state.expanded.build, true);
  state = { ...state, expanded: { ...state.expanded, build: false } };
  assert.equal(navigationExpansion(state, run, menu), state);
  state = navigationExpansion(state, overview, menu);
  assert.equal(state.expanded.build, false);
  state = navigationExpansion(state, run, menu);
  assert.equal(state.expanded.build, true);
  state = navigationExpansion(state, overview, menu);
  assert.equal(state.expanded.build, true);
  assert.equal(navigationExpansion(undefined, run, menu).expanded.build, true);
});

test("[#244] Contract Registry is enabled in navigation by default", () => {
  assert.equal(featureAvailability(false, false).registry, true);
});

test("[#552] alert inbox is reachable and only the current alert submenu entry is selected", () => {
  const alerts = availableNavigation(navigation(context), featureAvailability(false, false)).find(
    (item) => item.id === "alerts",
  );
  assert.deepEqual(
    alerts.children.map((item) => item.label),
    ["Inbox", "Rules"],
  );
  const [inbox, rules] = alerts.children;
  assert.equal(isActiveNavigationItem(inbox.href, inbox), true);
  assert.equal(isActiveNavigationItem(rules.href, inbox), false);
  assert.equal(isActiveNavigationItem(`${rules.href}/example`, inbox), false);
  assert.equal(isActiveNavigationItem(rules.href, rules), true);
});

test("[#234] security submenu links to delivered pages and expands on direct policy entry", async () => {
  const menu = availableNavigation(navigation(context), featureAvailability(false, false));
  const security = menu.find((item) => item.id === "scans");
  assert.deepEqual(
    security.children.map((item) => item.label),
    ["Scans", "Policies"],
  );
  const [scans, policies] = security.children;
  for (const item of security.children) {
    const route = item.href.replace(
      "/orgs/example/projects/project",
      "../app/orgs/[orgSlug]/projects/[projectId]",
    );
    await access(new URL(`${route}/page.tsx`, import.meta.url));
  }
  assert.equal(navigationExpansion(undefined, policies.href, menu).expanded.scans, true);
  assert.equal(isActiveNavigationItem(policies.href, policies), true);
  assert.equal(isActiveNavigationItem(policies.href, scans), false);
  assert.equal(isActiveNavigationItem(`${scans.href}/scan/findings/1`, scans), true);
});
