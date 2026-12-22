// Render tests for /forgot-password and /reset-password (#166). Run with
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

const { ForgotPasswordView, ResetPasswordView } = await import("./password-reset-view.tsx");

const noop = () => {};
const forgot = (overrides = {}) =>
  renderToStaticMarkup(
    createElement(ForgotPasswordView, {
      sent: false,
      email: "",
      errors: {},
      error: undefined,
      pending: false,
      onEmail: noop,
      onSubmit: noop,
      ...overrides,
    }),
  );
const reset = (overrides = {}) =>
  renderToStaticMarkup(
    createElement(ResetPasswordView, {
      state: "form",
      password: "",
      confirm: "",
      errors: {},
      error: undefined,
      pending: false,
      onPassword: noop,
      onConfirm: noop,
      onSubmit: noop,
      ...overrides,
    }),
  );

test("[AC-M5.2.F03-16] the request page matches Figma 6290:43858", () => {
  const html = forgot();
  assert.match(html, /Reset your password/);
  assert.match(html, /Email address/);
  assert.match(html, /Send reset link/);
  assert.match(html, /Back to sign in/);
});

test("[AC-M5.2.F03-17] after sending, the page does not say whether the account exists (6290:43872)", () => {
  const html = forgot({ sent: true, email: "ghost@example.test" });
  assert.match(html, /Check your inbox/);
  assert.match(html, /If an account exists for that email address/);
  assert.match(html, /Return to sign in/);
  assert.doesNotMatch(html, /ghost@example\.test/);
});

test("[AC-M5.2.F03-18] the reset page asks for the new password twice and shows field errors", () => {
  const html = reset({ errors: { confirm: "The passwords do not match." } });
  assert.match(html, /New password/);
  assert.match(html, /Confirm new password/);
  assert.match(html, /The passwords do not match\./);
  assert.match(html, /Set new password/);
});

test("[AC-M5.2.F03-19] an invalid, used or expired link says so and offers a new one", () => {
  const html = reset({ state: "invalid" });
  assert.match(html, /This reset link is not valid any more\. Request a new one\./);
  assert.match(html, /href="\/forgot-password"/);
  assert.doesNotMatch(html, /Set new password/);
});

test("[AC-M5.2.F03-20] after the reset the person is told to sign in again", () => {
  const html = reset({ state: "done" });
  assert.match(html, /Password updated/);
  assert.match(html, /signed out everywhere/);
  assert.match(html, /href="\/sign-in"/);
});
