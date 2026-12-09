// Render tests for the M5.3.F01/F02 screens. Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/link" || specifier === "next/navigation") {
      return { url: stubs, shortCircuit: true };
    }
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      for (const extension of [".ts", ".tsx"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {
          /* try the next extension */
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { OrgProjectsScreen, CreateOrganizationForm } = await import("#m5/orgs");
const { orgKeys } = await import("./use-orgs.ts");

const organization = (role) => ({
  id: "o1",
  name: "Acme",
  slug: "acme",
  teamSize: "just-me",
  role,
});
const project = (over = {}) => ({
  id: "p1",
  name: "ChainVault",
  description: null,
  framework: "hardhat",
  lifecycle: "active",
  createdAt: "2026-12-01T00:00:00.000Z",
  ...over,
});

function render(element, seed) {
  const client = new QueryClient();
  if (seed) client.setQueryData(orgKeys.projects("acme"), seed);
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, element));
}
const projectsScreen = (role, projects) =>
  render(createElement(OrgProjectsScreen, { orgSlug: "acme" }), {
    organization: organization(role),
    projects,
  });

test("[AC-M5.3.F02] an Owner with no projects sees the empty state and the create action", () => {
  const html = projectsScreen("owner", []);
  assert.match(html, /No projects yet/);
  assert.match(html, /Create first project/);
  assert.match(html, /href="\/orgs\/acme\/projects\/new"/);
  assert.doesNotMatch(html, /\+ New project/);
});

test("[AC-M5.3.F02] a Member with no projects sees the empty state without a create action (ADR-027 r5.1)", () => {
  const html = projectsScreen("member", []);
  assert.match(html, /No projects yet/);
  assert.doesNotMatch(html, /Create first project/);
  assert.doesNotMatch(html, /projects\/new/);
  assert.match(html, /Ask an organization Owner or Admin/);
});

test("[AC-M5.3.F02] the list shows project cards linking to the overview; only Owner/Admin get + New project", () => {
  const projects = [project(), project({ id: "p2", name: "Old", lifecycle: "archived" })];
  const admin = projectsScreen("admin", projects);
  assert.match(admin, /\+ New project/);
  assert.match(admin, /href="\/orgs\/acme\/projects\/p1\/overview"/);
  assert.match(admin, /ChainVault/);
  assert.match(admin, /Hardhat/);
  assert.doesNotMatch(admin, /No projects yet/);
  const member = projectsScreen("member", projects);
  assert.doesNotMatch(member, /\+ New project/);
  assert.match(member, /ChainVault/);
});

test("[AC-M5.3.F02] project text is escaped, not interpreted", () => {
  const html = projectsScreen("owner", [project({ name: "<img src=x onerror=alert(1)>" })]);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img src=x/);
});

test("[AC-M5.3.F01] the create form has name, slug and optional team size, and starts without errors", () => {
  const html = render(createElement(CreateOrganizationForm));
  assert.match(html, /Organization name/);
  assert.match(html, /Organization slug/);
  assert.match(html, /Team size \(optional\)/);
  assert.match(html, /Create organization →/);
  assert.doesNotMatch(html, /role="alert"/);
  assert.doesNotMatch(html, /disabled=""/);
});
