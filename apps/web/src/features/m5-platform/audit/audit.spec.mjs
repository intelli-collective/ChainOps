// Tests for the project audit log screen (#147). Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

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

const { AuditView } = await import("#m5/audit");
const { UnreadableAuditError, actionLabel, parseAuditPage } = await import("./audit.ts");
const { ApiResponseError } = await import("#api/response-error");

const PM = "0190f000-0000-7000-8000-0000000000a1";
const DEPLOYMENT = "0190f000-0000-7000-8000-0000000000d1";
const RUN = "0190f000-0000-7000-8000-0000000000e1";
const item = (over = {}) => ({
  id: "0190f000-0000-7000-8000-000000000001",
  occurredAt: "2026-12-10T14:32:01.000Z",
  actor: { kind: "user", userId: PM, displayName: "Priya Perera" },
  action: "m4.run.approved",
  resource: { type: "run", id: RUN },
  ...over,
});
const page = (items, nextCursor = null) => parseAuditPage({ items, nextCursor });

const noop = () => {};
const view = (props) =>
  renderToStaticMarkup(
    createElement(AuditView, {
      orgSlug: "acme",
      projectId: "p1",
      error: null,
      onRetry: noop,
      ...props,
    }),
  );
const apiError = (status, code) =>
  new ApiResponseError(
    { status, code, detail: "No.", correlationId: "c1" },
    new globalThis.Response(null, { status }),
  );

test("[AC-M5.8.F01-01] approval and deployment entries show who, what, which resource and when", () => {
  const html = view({
    data: page([
      item(),
      item({
        id: "i2",
        action: "m2.deployment.requested",
        resource: { type: "deployment", id: DEPLOYMENT },
        occurredAt: "2026-12-10T14:40:00.000Z",
      }),
    ]),
  });
  assert.match(html, /Priya Perera/);
  assert.match(html, /Run approved/);
  assert.match(html, /Deployment requested/);
  assert.match(html, />10 Dec 2026, 14:32:01 GMT(?:\+0)?</);
  assert.match(html, /title="2026-12-10T14:32:01\.000Z · UTC"/);
  assert.match(html, new RegExp(`href="/orgs/acme/projects/p1/deployments/${DEPLOYMENT}"`));
});

test("[AC-M5.8.F01-02] a run shows text, not a link it cannot build; a system actor says for whom", () => {
  const html = view({
    data: page([
      item({
        actor: {
          kind: "system",
          component: "m2.submit-deployment",
          onBehalfOf: { userId: PM, displayName: "Priya Perera" },
        },
      }),
    ]),
  });
  assert.match(html, /Run 000000e1/);
  assert.doesNotMatch(html, /href="[^"]*runs?\//);
  assert.match(html, /System \(m2\.submit-deployment\) for Priya Perera/);
});

test("#147 the header and columns follow the frame, with the project and a View link", () => {
  const html = view({
    projectName: "ChainVault",
    data: page([item({ resource: { type: "deployment", id: DEPLOYMENT } })]),
  });
  assert.match(html, />Audit Trail<\/h1>/);
  for (const header of ["Time (local)", "Actor", "Event", "Resource", "Project", "View"]) {
    assert.ok(html.includes(`>${header}<`), header);
  }
  assert.match(html, /ChainVault/);
  assert.match(html, /aria-label="View Deployment 000000d1"/);
});

test("#147 resources created together still get different labels", () => {
  const ids = ["01a270bb-005b-7b69-a084-120c42d93030", "01a270bb-08cf-722d-9ffe-3493e61d70ee"];
  const html = view({
    data: page(ids.map((id, i) => item({ id: `i${i}`, resource: { type: "run", id } }))),
  });
  assert.match(html, /Run 42d93030/);
  assert.match(html, /Run e61d70ee/);
});

test("#147 a failed later page keeps the way back, but not after access is lost", () => {
  const failed = view({
    data: undefined,
    error: apiError(503, "PLATFORM_UNAVAILABLE"),
    previous: noop,
  });
  assert.match(failed, /Audit trail pages/);
  const forbidden = view({
    data: undefined,
    error: apiError(403, "M5_FORBIDDEN"),
    previous: noop,
  });
  assert.doesNotMatch(forbidden, /Audit trail pages/);
});

test("[AC-M5.8.F01-03] an empty log shows the empty state; a next cursor enables paging", () => {
  assert.match(view({ data: page([]) }), /No audit events yet/);
  const html = view({ data: page([item()], "abc"), next: noop });
  assert.match(html, /Audit trail pages/);
});

test("[AC-M5.8.F02-01] no audit permission shows the forbidden state, even over a cached page", () => {
  const forbidden = apiError(403, "M5_FORBIDDEN");
  for (const html of [
    view({ data: undefined, error: forbidden }),
    view({ data: page([item()]), error: forbidden }),
  ]) {
    assert.match(html, /Forbidden/);
    assert.doesNotMatch(html, /Priya Perera/);
  }
});

test("[AC-M5.8.F02-02] an outsider gets not found, not a hint that the project exists", () => {
  const html = view({ data: undefined, error: apiError(404, "PLATFORM_NOT_FOUND") });
  assert.match(html, /Not found or no access/);
});

test("[AC-M5.8.F01-04] a failed refresh keeps the last page and says so", () => {
  const html = view({ data: page([item()]), error: apiError(503, "PLATFORM_UNAVAILABLE") });
  assert.match(html, /Could not refresh/);
  assert.match(html, /Priya Perera/);
});

test("the parser refuses a response it cannot read, and action names lose their module prefix", () => {
  assert.throws(
    () => parseAuditPage({ items: [{ id: 1 }], nextCursor: null }),
    UnreadableAuditError,
  );
  assert.throws(
    () =>
      parseAuditPage({ items: [item({ resource: { type: "nope", id: RUN } })], nextCursor: null }),
    UnreadableAuditError,
  );
  assert.equal(actionLabel("m5.member.role_changed"), "Member role changed");
  assert.equal(actionLabel("odd"), "odd");
});
