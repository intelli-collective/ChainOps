// Render tests for the project wizard (M5.4.F01). Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const stubs = new URL("../orgs/test-stubs.mjs", import.meta.url).href;
const imageStub = new URL("../auth/test-image-stub.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/image") return { url: imageStub, shortCircuit: true };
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

const { ProjectWizard } = await import("#m5/project-wizard");
const { orgKeys } = await import("../orgs/use-orgs.ts");
const { Stepper, PipelineStep, TeamStep, InvitationList } = await import("./wizard-steps.tsx");
const { EMPTY_DRAFT } = await import("./wizard.ts");

const seed = (role) => ({
  organization: { id: "o1", name: "Acme", slug: "acme", teamSize: "just-me", role },
  projects: [],
});
function render(element, data) {
  const client = new QueryClient();
  if (data) client.setQueryData(orgKeys.projects("acme"), data);
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, element));
}
const wizard = (role) => render(createElement(ProjectWizard, { orgSlug: "acme" }), seed(role));

test("[AC-M5.4.F01] an Owner starts on the details step with the five-step guide", () => {
  const html = wizard("owner");
  assert.match(html, /Create a new project/);
  assert.match(html, /Project name/);
  assert.match(html, /Smart contract framework/);
  assert.match(html, /Continue to repository →/);
  for (const title of [
    "Project details",
    "Connect repository",
    "Configure pipeline",
    "Invite team",
    "Review &amp; create",
  ]) {
    assert.match(html, new RegExp(title));
  }
  assert.doesNotMatch(html, /role="alert"/);
});

test("[AC-M5.4.F01] a Member sees no wizard (ADR-027 r5)", () => {
  const html = wizard("member");
  assert.match(html, /can’t create projects here/);
  assert.doesNotMatch(html, /Project name/);
  assert.match(html, /href="\/orgs\/acme"/);
});

test("[AC-M5.4.F01] the guide marks earlier steps done and the current step", () => {
  const html = render(createElement(Stepper, { current: "pipeline", onGo() {} }));
  assert.equal((html.match(/✓/g) ?? []).length, 2);
  assert.match(html, /aria-current="step"/);
  assert.match(html, /<button[^>]*>Project details<\/button>/);
  assert.doesNotMatch(html, /<button[^>]*>Invite team<\/button>/);
});

test("[AC-M1.6.F01] the Sepolia RPC URL field is a password input with no autofill", () => {
  const html = render(
    createElement(PipelineStep, { draft: EMPTY_DRAFT, errors: {}, onChange() {} }),
  );
  assert.match(
    html,
    /<input[^>]*type="password"[^>]*name="sepoliaRpcUrl"|<input[^>]*name="sepoliaRpcUrl"[^>]*type="password"/,
  );
  const rpcInput = html.match(/<input[^>]*name="sepoliaRpcUrl"[^>]*>/i)?.[0] ?? "";
  assert.match(rpcInput, /autocomplete="new-password"/i);
  assert.match(html, /Node 24/);
  assert.match(html, /Required stages: Checkout → Build → Test → Slither → Policy → Cleanup/);
});

test("[#156] each command field names the default an empty field falls back to", () => {
  const draft = { ...EMPTY_DRAFT, installCommand: "", compileCommand: "", testCommand: "" };
  const html = render(createElement(PipelineStep, { draft, errors: {}, onChange() {} }));
  for (const command of ["npm ci", "npx hardhat compile", "npx hardhat test"]) {
    assert.ok(html.includes(`Leave empty to use ${command}.`), command);
  }
});

test("[AC-M5.4.F01] the team step says invitations are not sent", () => {
  const html = render(createElement(TeamStep, { draft: EMPTY_DRAFT, onChange() {} }));
  assert.match(html, /Nothing in this list is sent/);
  assert.match(html, /Team invitation list · 0 members/);
});

test("[AC-M5.4.F01] invitation emails are escaped, not interpreted", () => {
  const draft = { ...EMPTY_DRAFT, invitations: [{ email: "<b>x</b>@a.co", role: "developer" }] };
  const html = render(createElement(InvitationList, { draft }));
  assert.doesNotMatch(html, /<b>x/);
  assert.match(html, /&lt;b&gt;x/);
  assert.match(html, /Not sent yet/);
});
