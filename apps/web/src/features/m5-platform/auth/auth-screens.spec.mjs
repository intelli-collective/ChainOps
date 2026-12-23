// Render tests for the M5.2.F01/F02 screens. Run with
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

const { SignInForm, SignUpForm } = await import("#m5/auth");
const { FailureNotice, readFailure } = await import("./auth-shell.tsx");
const { ApiResponseError } = await import("#api/response-error");

const failed = (status, body, headers = {}) =>
  new ApiResponseError(body, new globalThis.Response(null, { status, headers }));
const problem = (status, code, extra = {}) => ({
  status,
  code,
  detail: "server detail",
  correlationId: "c-1",
  ...extra,
});
const notice = (error, fields) => {
  const failure = readFailure(error, fields);
  return renderToStaticMarkup(
    createElement(FailureNotice, {
      error,
      problem: failure.problem,
      summary: failure.summary,
      handledByFields: failure.fields !== undefined,
    }),
  );
};

test("[AC-M5.2.F02] the sign-in screen matches the Figma frame", () => {
  const html = renderToStaticMarkup(createElement(SignInForm));
  for (const text of [
    "Welcome back",
    "Sign in to your ChainOps workspace.",
    "Email address",
    "Password",
    "Forgot password?",
    "Sign in",
    "New to ChainOps?",
    "Create an account",
    "Engineered for reliability.",
  ]) {
    assert.ok(html.includes(text), text);
  }
  assert.ok(html.includes('type="password"'));
  assert.ok(html.includes('href="/sign-up"'));
});

test("[AC-98] the brand panel shows the logo, the approved artwork and the tagline", () => {
  for (const form of [SignInForm, SignUpForm]) {
    const html = renderToStaticMarkup(createElement(form, { initialMode: "open" }));
    assert.ok(html.includes('aria-label="ChainOps home"'));
    assert.ok(html.includes('src="/landing/mark.webp"'));
    assert.ok(html.includes("Build better. Release with confidence."));
    assert.ok(html.includes('src="/landing/auth-art.webp"'), "approved artwork is present");
    assert.ok(html.includes('placeholder="you@company.com"'));
  }
});

test("[AC-M5.2.F01] the sign-up screen matches the Figma frame", () => {
  const html = renderToStaticMarkup(createElement(SignUpForm, { initialMode: "open" }));
  for (const text of [
    "Create your account",
    "Full name",
    "Use at least 8 characters with a number and a symbol.",
    "I agree to the Terms of Service and Privacy Policy.",
    "Create account",
    "Already have an account?",
  ]) {
    assert.ok(html.includes(text), text);
  }
  assert.ok(html.includes('type="checkbox"'));
  assert.ok(html.includes('href="/sign-in"'));
});

test("[AC-M5.2.F02] wrong credentials show exactly the catalogue message", () => {
  const html = notice(failed(401, problem(401, "M5_WRONG_CREDENTIALS")), ["email", "password"]);
  assert.ok(html.includes("Wrong email or password."));
  assert.ok(!html.includes("server detail"));
});

test("[AC-M5.2.F02] a rate limit shows the wait from Retry-After", () => {
  const html = notice(failed(429, problem(429, "PLATFORM_RATE_LIMITED"), { "Retry-After": "30" }), [
    "email",
    "password",
  ]);
  assert.ok(html.includes("Try again in 30 seconds."));
});

test("[AC-M5.2.F01] a duplicate email shows the catalogue message", () => {
  const html = notice(failed(409, problem(409, "M5_EMAIL_ALREADY_REGISTERED")), ["email"]);
  assert.ok(html.includes("An account with this e-mail exists."));
});

test("[AC-M5.2.F01] a validation failure maps to the field, not a panel", () => {
  const error = failed(
    400,
    problem(400, "PLATFORM_VALIDATION_FAILED", {
      errors: [{ path: "password", code: "too_small", message: "Too short." }],
    }),
  );
  const failure = readFailure(error, ["fullName", "email", "password", "termsAccepted"]);
  assert.deepEqual(failure.fields.get("password"), ["Too short."]);
  assert.equal(notice(error, ["password"]).includes("Request failed"), false);
});

test("[AC-M5.2.F02] a network failure without Problem Details shows a generic message", () => {
  assert.ok(notice(new TypeError("fetch failed"), ["email"]).includes("Something went wrong."));
  assert.equal(notice(undefined, ["email"]), "");
});
