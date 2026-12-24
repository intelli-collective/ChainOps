import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (["next/link", "next/navigation", "#api/client"].includes(specifier))
      return { url: stubs, shortCircuit: true };
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      for (const extension of [".ts", ".tsx"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {
          /* next extension */
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
const { AlertRulesScreen } = await import("./rules-screen.tsx");
const { CreateAlertRuleScreen } = await import("./create-rule-screen.tsx");
const { AlertRuleScreen } = await import("./rule-detail-screen.tsx");
const { calls, pushed, handlers } = await import("./test-stubs.mjs");
const { ruleErrors } = await import("./rules.ts");
const props = { orgSlug: "chainops-team", projectId: "019ae000-0000-7000-8000-000000000301" };
const row = {
  id: "019ae000-0000-7000-8000-000000030001",
  name: "Released volume",
  description: "",
  type: "event",
  severity: "warning",
  registryEntryId: "019ae000-0000-7000-8000-000000000901",
  contractName: "Escrow",
  contractAddress: `0x${"c0".repeat(20)}`,
  eventSignature: "Released(uint256)",
  threshold: "500",
  windowMinutes: 60,
  enabled: true,
  version: 1,
  createdAt: "2026-12-15T10:00:00.000Z",
};
const target = {
  registryEntryId: row.registryEntryId,
  contractName: "Escrow",
  contractAddress: row.contractAddress,
  events: [row.eventSignature],
};
beforeEach(() => {
  calls.length = 0;
  pushed.length = 0;
  handlers.GET = async (path) => ({
    data: path.endsWith("targets")
      ? { items: [target] }
      : { items: [row], nextCursor: null, canManage: true },
  });
  handlers.POST = async () => ({ data: row });
});
afterEach(cleanup);
async function fill() {
  render(createElement(CreateAlertRuleScreen, props));
  await screen.findByRole("option", { name: /Escrow/ });
  fireEvent.change(screen.getByLabelText(/Name/), { target: { value: "Released volume" } });
  fireEvent.change(screen.getByLabelText(/Contract/), {
    target: { value: target.registryEntryId },
  });
  fireEvent.change(screen.getByLabelText(/^Event/), { target: { value: row.eventSignature } });
}
test("[AC-M3.6.F01-01] rules list reads API rows and filters the current page", async () => {
  render(createElement(AlertRulesScreen, props));
  await screen.findByText(row.name);
  assert.equal(
    screen.getByRole("link", { name: /New rule/ }).getAttribute("href"),
    `/orgs/${props.orgSlug}/projects/${props.projectId}/alerts/rules/new`,
  );
  fireEvent.change(screen.getByLabelText("Search rules on this page"), {
    target: { value: "not present" },
  });
  assert.ok(screen.getByText(/No rules match/));
});
test("[AC-M3.6.F01-01] read-only users have no create or status controls", async () => {
  handlers.GET = async () => ({ data: { items: [row], nextCursor: null, canManage: false } });
  render(createElement(AlertRulesScreen, props));
  await screen.findByText(row.name);
  assert.equal(screen.queryByRole("link", { name: /New rule/ }), null);
  assert.equal(screen.queryByRole("switch"), null);
});
test("[AC-M3.6.F01-01] list request errors recover with Retry", async () => {
  let count = 0;
  handlers.GET = async () =>
    ++count === 1
      ? { error: { status: 503 } }
      : { data: { items: [row], nextCursor: null, canManage: true } };
  render(createElement(AlertRulesScreen, props));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByText(row.name);
});
test("[AC-M3.6.F01-01] status switches call the guarded API and display the returned state", async () => {
  handlers.POST = async (_path, options) => ({ data: { ...row, enabled: options.body.enabled } });
  render(createElement(AlertRulesScreen, props));
  fireEvent.click(await screen.findByRole("switch", { name: /Disable Released/ }));
  await screen.findByRole("switch", { name: /Enable Released/ });
  assert.equal(calls.find((call) => call.method === "POST").options.body.enabled, false);
});
test("[AC-M3.6.F01-01] create preserves large counts and sends one stable request key", async () => {
  let release;
  handlers.POST = () =>
    new Promise((resolve) => {
      release = resolve;
    });
  await fill();
  fireEvent.change(screen.getByLabelText(/Threshold/), { target: { value: "9007199254740993" } });
  fireEvent.change(screen.getByLabelText("Recipients"), {
    target: { value: "dev1@chainops.example" },
  });
  const form = screen.getByRole("button", { name: "Save rule" }).closest("form");
  fireEvent.submit(form);
  fireEvent.submit(form);
  await waitFor(() => assert.equal(calls.filter((call) => call.method === "POST").length, 1));
  const sent = calls.find((call) => call.method === "POST");
  assert.equal(sent.options.body.threshold, "9007199254740993");
  assert.equal(sent.options.body.type, "event");
  assert.match(sent.options.params.header["Idempotency-Key"], /^[0-9a-f-]{36}$/);
  release({ data: row });
  await waitFor(() => assert.equal(pushed.length, 1));
});
test("[AC-M3.6.F01-01] server recipient errors are displayed at the field", async () => {
  handlers.POST = async () => ({
    error: {
      status: 400,
      code: "M3_RULE_RECIPIENT_NOT_MEMBER",
      errors: [
        {
          path: "recipientEmails.0",
          code: "M3_RULE_RECIPIENT_NOT_MEMBER",
          message: "Choose a current project member.",
        },
      ],
    },
  });
  await fill();
  fireEvent.click(screen.getByRole("button", { name: "Save rule" }));
  await screen.findByText("Choose a current project member.");
  assert.equal(screen.getByLabelText("Recipients").getAttribute("aria-invalid"), "true");
});
test("[AC-M3.6.F01-01] retry after a network failure retains the same create key", async () => {
  let count = 0;
  handlers.POST = async () => {
    if (++count === 1) throw new Error("Offline");
    return { data: row };
  };
  await fill();
  fireEvent.click(screen.getByRole("button", { name: "Save rule" }));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Save rule" }));
  await waitFor(() => assert.equal(pushed.length, 1));
  const posts = calls.filter((call) => call.method === "POST");
  assert.equal(
    posts[0].options.params.header["Idempotency-Key"],
    posts[1].options.params.header["Idempotency-Key"],
  );
});
test("[AC-M3.6.F01-01] an empty target list cannot submit a rule", async () => {
  handlers.GET = async () => ({ data: { items: [] } });
  render(createElement(CreateAlertRuleScreen, props));
  await screen.findByText(/No active Registry contracts/);
  assert.equal(screen.getByRole("button", { name: "Save rule" }).disabled, true);
});
test("[AC-M3.6.F01-01] malformed server errors stay a safe summary", () => {
  const result = ruleErrors({
    status: 400,
    code: "PLATFORM_VALIDATION_FAILED",
    errors: [{ path: { bad: true }, message: "unsafe" }],
  });
  assert.equal(result.kind, "validation");
  assert.ok(result.summary.length);
  assert.equal(result.fields.size, 0);
});

const detail = {
  ...row,
  recipientEmails: ["developer@example.test"],
  defaultRecipients: false,
  canManage: true,
};
const base = `/orgs/${props.orgSlug}/projects/${props.projectId}/alerts/rules`;
test("[AC-M3.6.F01-01] rule detail shows the condition and offers edit and similar", async () => {
  handlers.GET = async () => ({ data: detail, response: { status: 200 } });
  render(createElement(AlertRuleScreen, { ...props, ruleId: row.id }));
  await screen.findByRole("heading", { name: row.name });
  assert.ok(screen.getByText(/more than 500 events in 60 minutes/));
  assert.ok(screen.getByText("developer@example.test"));
  assert.equal(
    screen.getByRole("link", { name: "Edit" }).getAttribute("href"),
    `${base}/${row.id}/edit`,
  );
  assert.equal(
    screen.getByRole("link", { name: "Create similar" }).getAttribute("href"),
    `${base}/new?from=${row.id}`,
  );
});
test("[AC-M3.6.F01-01] rule detail hides actions without manage access and reports a missing rule", async () => {
  handlers.GET = async () => ({ data: { ...detail, canManage: false }, response: { status: 200 } });
  render(createElement(AlertRuleScreen, { ...props, ruleId: row.id }));
  await screen.findByRole("heading", { name: row.name });
  assert.equal(screen.queryByRole("link", { name: "Edit" }), null);
  cleanup();
  handlers.GET = async () => ({ error: {}, response: { status: 404 } });
  render(createElement(AlertRuleScreen, { ...props, ruleId: row.id }));
  await screen.findByText(/does not exist/);
});
test("[AC-M3.6.F01-01] rules list links each rule name to its detail page", async () => {
  render(createElement(AlertRulesScreen, props));
  const link = await screen.findByRole("link", { name: row.name });
  assert.equal(link.getAttribute("href"), `${base}/${row.id}`);
});

test("[AC-M3.6.F01-01] edit prefills the form and saves a new version with the expected version", async () => {
  handlers.GET = async (path) => ({
    data: path.endsWith("targets") ? { items: [target] } : detail,
    response: { status: 200 },
  });
  handlers.PUT = async () => ({ data: { ...row, version: 2 } });
  render(createElement(CreateAlertRuleScreen, { ...props, ruleId: row.id, mode: "edit" }));
  await screen.findByRole("heading", { name: "Edit Alert Rule" });
  await waitFor(() => assert.equal(screen.getByLabelText(/Name/).value, row.name));
  assert.equal(screen.getByLabelText(/Recipients/).value, "developer@example.test");
  fireEvent.change(screen.getByLabelText(/Threshold/), { target: { value: "900" } });
  fireEvent.click(screen.getByRole("button", { name: "Save rule" }));
  await waitFor(() => assert.equal(pushed.at(-1), `${base}/${row.id}`));
  const put = calls.find((call) => call.method === "PUT");
  assert.equal(put.options.body.threshold, "900");
  assert.equal(put.options.body.expectedVersion, 1);
  assert.equal(put.options.params.path.ruleId, row.id);
});
test("[#252] selecting Transaction hides the Event field and omits eventSignature from the request", async () => {
  render(createElement(CreateAlertRuleScreen, props));
  await screen.findByRole("option", { name: /Escrow/ });
  fireEvent.change(screen.getByLabelText(/Name/), {
    target: { value: "Too many failed calls" },
  });
  fireEvent.change(screen.getByLabelText(/Contract/), {
    target: { value: target.registryEntryId },
  });
  fireEvent.change(screen.getByLabelText(/Rule type/), { target: { value: "transaction" } });
  assert.equal(screen.queryByLabelText(/^Event/), null);
  fireEvent.click(screen.getByRole("button", { name: "Save rule" }));
  await waitFor(() => assert.ok(calls.some((call) => call.method === "POST")));
  const sent = calls.find((call) => call.method === "POST");
  assert.equal(sent.options.body.type, "transaction");
  assert.equal("eventSignature" in sent.options.body, false);
});
test("[#252] a Transaction rule shows its type and failed-transaction condition in the list", async () => {
  const txRow = {
    ...row,
    id: "019ae000-0000-7000-8000-000000030002",
    type: "transaction",
    eventSignature: null,
    threshold: "3",
  };
  handlers.GET = async (path) => ({
    data: path.endsWith("targets")
      ? { items: [target] }
      : { items: [txRow], nextCursor: null, canManage: true },
  });
  render(createElement(AlertRulesScreen, props));
  await screen.findByText(txRow.name);
  assert.ok(screen.getByText("Transaction"));
  assert.ok(screen.getByText(/3 failed transactions in 60 minutes/));
});
test("[#252] a Transaction rule's detail hides the Event row and discloses coverage", async () => {
  const txDetail = { ...detail, type: "transaction", eventSignature: null, threshold: "3" };
  handlers.GET = async () => ({ data: txDetail, response: { status: 200 } });
  render(createElement(AlertRuleScreen, { ...props, ruleId: row.id }));
  await screen.findByRole("heading", { name: row.name });
  assert.equal(screen.queryByText(/^Event$/), null);
  assert.ok(screen.getByText(/3 failed transactions in 60 minutes/));
  assert.ok(screen.getByText(/Internal calls are not covered/));
});
test("[AC-M3.6.F01-01] create similar fills the form as a disabled copy and creates a new rule", async () => {
  handlers.GET = async (path) => ({
    data: path.endsWith("targets") ? { items: [target] } : detail,
    response: { status: 200 },
  });
  render(createElement(CreateAlertRuleScreen, { ...props, ruleId: row.id, mode: "similar" }));
  await screen.findByRole("heading", { name: "Create Similar Rule" });
  await waitFor(() => assert.equal(screen.getByLabelText(/Name/).value, `Copy of ${row.name}`));
  assert.equal(screen.getByText("Off").textContent, "Off");
  fireEvent.click(screen.getByRole("button", { name: "Save rule" }));
  await waitFor(() => assert.ok(calls.some((call) => call.method === "POST")));
  const post = calls.find((call) => call.method === "POST");
  assert.equal(post.options.body.enabled, false);
  assert.equal(post.options.body.eventSignature, row.eventSignature);
  assert.equal(
    calls.some((call) => call.method === "PUT"),
    false,
  );
});
