import "../../../components/dom-env.mjs";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import { after, afterEach, test } from "node:test";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createElement } from "react";

const testLink = new URL("../approvals/test-link.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    return specifier === "next/link"
      ? { url: testLink, shortCircuit: true }
      : nextResolve(specifier, context);
  },
});
const { ApprovalReview } = await import("./approval-review.tsx");
const dialog = globalThis.window.HTMLDialogElement.prototype;
dialog.showModal ??= function () {
  this.open = true;
};
dialog.close ??= function () {
  this.open = false;
};

const data = {
  runNumber: 128,
  branch: "main",
  commitSha: "abcdef0123",
  startedBy: "Developer",
  status: "pending_approval",
  source: null,
  policyDecision: "review_required",
  policyVersion: 3,
  policyReasons: ["Review medium findings."],
  decidedBy: null,
  decidedAt: null,
  note: null,
  canDecide: true,
  isOwnRun: false,
  restriction: null,
};
const props = {
  data,
  stages: [],
  approvalsHref: "/approvals",
  runHref: "/run",
};

afterEach(cleanup);
after(() => globalThis.window.close());

test("[F-07] requires a rejection reason and submits once with a request key", async () => {
  const calls = [];
  let resolve;
  const save = new Promise((done) => {
    resolve = done;
  });
  const submit = (input, key) => {
    calls.push({ input, key });
    return save;
  };
  render(createElement(ApprovalReview, { ...props, submit }));
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Reject" }));
  await user.click(screen.getByRole("button", { name: "Confirm rejection" }));
  assert.equal(screen.getByRole("alert").textContent, "Enter a reason for rejecting.");
  assert.equal(calls.length, 0);

  await user.type(screen.getByLabelText("Rejection reason (required)"), "Fix the test.");
  await user.dblClick(screen.getByRole("button", { name: "Confirm rejection" }));
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].input, { decision: "reject", reason: "Fix the test." });
  assert.match(calls[0].key, /^[0-9a-f-]{36}$/);
  await act(async () => resolve());
  await waitFor(() => assert.equal(screen.queryByRole("dialog"), null));
});

test("[F-07] shows the restriction and omits controls for a disallowed self-approval", () => {
  render(
    createElement(ApprovalReview, {
      ...props,
      data: {
        ...data,
        canDecide: false,
        isOwnRun: true,
        restriction: "Self-approval is disabled.",
      },
    }),
  );
  assert.ok(screen.getByText("Self-approval is disabled."));
  assert.equal(screen.queryByRole("button", { name: "Approve" }), null);
  assert.equal(screen.queryByRole("button", { name: "Reject" }), null);
});

test("[F-07] renders the decision attribution and displays reviewer text as text", () => {
  const { container } = render(
    createElement(ApprovalReview, {
      ...props,
      data: {
        ...data,
        canDecide: false,
        source: "human",
        status: "approved",
        decidedAt: "2026-12-20T12:00:00.000Z",
        decidedBy: "Project Manager",
        note: "<reviewer-note>",
      },
    }),
  );
  assert.ok(screen.getByRole("heading", { name: "Approval complete" }));
  assert.ok(screen.getByText(/^Project Manager/));
  assert.equal(
    container.querySelector("time").getAttribute("datetime"),
    "2026-12-20T12:00:00.000Z",
  );
  assert.doesNotMatch(container.textContent, /\[object Object\]/);
  assert.ok(screen.getByText("<reviewer-note>"));
  assert.equal(container.querySelector("reviewer-note"), null);
});
