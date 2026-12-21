// Render tests for /verify-email (#165). Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
const imageStub = new URL("./test-image-stub.mjs", import.meta.url).href;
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

const { VerifyEmailView } = await import("./verify-email-view.tsx");

const render = (state, resend = { kind: "idle" }) =>
  renderToStaticMarkup(
    createElement(VerifyEmailView, {
      state,
      resend,
      onResend() {},
      onRetry() {},
      onContinue() {},
    }),
  );

test("[#165] says the address is confirmed", () => {
  const html = render({ kind: "verified" });
  assert.match(html, /Your email address is confirmed\./);
  assert.doesNotMatch(html, /Send a new link/);
});

test("[#165] says why the link failed and offers a new one", () => {
  const html = render({ kind: "invalid" });
  assert.match(html, /This verification link is not valid any more\./);
  assert.match(html, /Send a new link/);
});

test("[#165] after a resend the button gives way to the result", () => {
  const html = render({ kind: "unverified", email: "ada@example.test" }, { kind: "queued" });
  assert.match(html, /ada@example\.test/);
  assert.match(html, /We sent a new link\. It replaces the older ones\./);
  assert.doesNotMatch(html, />Send a new link</);
});

test("[#165] with confirmation turned off, resend says so", () => {
  const html = render({ kind: "unverified", email: "ada@example.test" }, { kind: "off" });
  assert.match(html, /Email confirmation is turned off here\./);
  assert.doesNotMatch(html, /We sent/);
  assert.doesNotMatch(html, />Send a new link</);
});
