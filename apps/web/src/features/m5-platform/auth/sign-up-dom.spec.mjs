// Click-level test for the sign-up states on a hosted instance (#152) in jsdom. The HTTP boundary
// (`#api/client`) is a recording stub; everything above it is the real screen. Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { URL } from "node:url";
import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";

const stubs = new URL("../orgs/test-stubs.mjs", import.meta.url).href;
const imageStub = new URL("./test-image-stub.mjs", import.meta.url).href;
const apiStub = new URL("../project-wizard/test-api-stub.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/image") return { url: imageStub, shortCircuit: true };
    if (specifier === "next/link" || specifier === "next/navigation") {
      return { url: stubs, shortCircuit: true };
    }
    if (specifier === "#api/client") return { url: apiStub, shortCircuit: true };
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

const { SignUpForm } = await import("./sign-up-form.tsx");
const { calls, handlers } = await import("../project-wizard/test-api-stub.mjs");

const { Response, window } = globalThis;
const OPTIONS = "GET /api/v1/auth/sign-up-options";
const reply = (status, data) => {
  const response = Response.json(data, { status });
  return status < 400 ? { data, response } : { error: data, response };
};
const mount = (returnTo, props = {}) => render(createElement(SignUpForm, { returnTo, ...props }));
const INVITE_LINK = "/invitations/accept?token=abc";

afterEach(() => {
  cleanup();
  calls.length = 0;
  delete handlers[OPTIONS];
});
after(() => window.close());

test("[#152] while the mode is unknown neither the form nor a refusal is shown", async () => {
  // No handler: the stub keeps the call pending, like a slow network.
  mount();
  await screen.findByText("Checking sign-up…");
  assert.equal(screen.queryByRole("button", { name: "Create account" }), null);
  assert.equal(screen.queryByText("Invitation needed"), null);
});

test("[#152] invite mode without an invitation link says an invitation is needed", async () => {
  handlers[OPTIONS] = () => reply(200, { mode: "invite" });
  mount();
  await screen.findByText("Invitation needed");
  screen.getByText(/You need an invitation to create an account here\./);
  assert.equal(screen.queryByRole("button", { name: "Create account" }), null);
  assert.equal(screen.queryByLabelText(/Full name/), null);
  assert.equal(screen.getByRole("link", { name: "Sign in" }).getAttribute("href"), "/sign-in");
});

test("[#152] invite mode with an invitation link shows the form", async () => {
  handlers[OPTIONS] = () => reply(200, { mode: "invite" });
  mount(INVITE_LINK);
  await screen.findByRole("button", { name: "Create account" });
  assert.equal(screen.queryByText("Invitation needed"), null);
});

test("[#152] closed mode says sign-up is closed, with or without an invitation link", async () => {
  handlers[OPTIONS] = () => reply(200, { mode: "closed" });
  mount(INVITE_LINK);
  await screen.findByText("Sign-up is closed on this instance.");
  assert.equal(screen.queryByRole("button", { name: "Create account" }), null);
});

test("[#152] open mode shows the form", async () => {
  handlers[OPTIONS] = () => reply(200, { mode: "open" });
  mount();
  await screen.findByRole("button", { name: "Create account" });
});

test("[#152] a failed lookup (for example 429) shows the form; the server still decides", async () => {
  handlers[OPTIONS] = () => reply(429, { status: 429, code: "PLATFORM_RATE_LIMITED" });
  mount();
  await screen.findByRole("button", { name: "Create account" });
});

test("[#152] a lookup that never answers shows the form after the timeout", async () => {
  // No handler: the stub never settles. A short timeout stands in for the real five seconds.
  mount(undefined, { lookupTimeoutMs: 30 });
  await screen.findByText("Checking sign-up…");
  await screen.findByRole("button", { name: "Create account" });
});

test("[#152] a late answer does not replace a form that is already shown", async () => {
  let answer;
  handlers[OPTIONS] = () =>
    new Promise((resolve) => {
      answer = () => resolve(reply(200, { mode: "closed" }));
    });
  mount(undefined, { lookupTimeoutMs: 30 });
  await screen.findByRole("button", { name: "Create account" });
  answer();
  await sleep(20);
  assert.equal(screen.queryByText("Sign-up is closed on this instance."), null);
  screen.getByRole("button", { name: "Create account" });
});
