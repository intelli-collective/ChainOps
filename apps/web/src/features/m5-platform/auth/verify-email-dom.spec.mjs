// Click-level test for /verify-email (#165) in jsdom. The HTTP boundary (`#api/client`) is a
// recording stub; everything above it is the real screen. Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement, StrictMode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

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

const { VerifyEmailScreen } = await import("./verify-email-screen.tsx");
const { calls, handlers } = await import("../project-wizard/test-api-stub.mjs");

const { Response, window } = globalThis;
const reply = (status, data) => {
  const response =
    status === 204 ? new Response(null, { status }) : Response.json(data, { status });
  return status < 400 ? { data, response } : { error: data, response };
};
const posts = (path) => calls.filter((call) => JSON.stringify(call).includes(path));
const mount = (token) =>
  render(createElement(StrictMode, null, createElement(VerifyEmailScreen, { token })));

afterEach(() => {
  cleanup();
  calls.length = 0;
});
after(() => window.close());

test("[#165] the link is posted once and the token leaves the address bar", async () => {
  window.history.replaceState(null, "", "/verify-email?token=abc");
  handlers["POST /api/v1/auth/verify-email"] = () => reply(204);
  mount("abc");
  await screen.findByText("Your email address is confirmed.");
  assert.equal(posts("/api/v1/auth/verify-email").length, 1);
  assert.equal(window.location.search, "");
});

test("[#165] a refused link offers a new one", async () => {
  window.history.replaceState(null, "", "/verify-email?token=used");
  handlers["POST /api/v1/auth/verify-email"] = () =>
    reply(400, { status: 400, code: "M5_VERIFICATION_TOKEN_INVALID" });
  handlers["POST /api/v1/auth/resend-verification"] = () => reply(200, { status: "queued" });
  mount("used");
  const button = await screen.findByRole("button", { name: "Send a new link" });
  // The dead token is gone, so a sign-in on the way to a new link does not return to it.
  assert.equal(window.location.search, "");
  await userEvent.click(button);
  await screen.findByText("We sent a new link. It replaces the older ones.");
  assert.equal(posts("/api/v1/auth/resend-verification").length, 1);
});
