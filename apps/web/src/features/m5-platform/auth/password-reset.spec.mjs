// Logic tests for /forgot-password and /reset-password (#166). Run with `node --test`.
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { runForgot, runReset, validateForgot, validateReset } = await import("./password-reset.ts");

const refused = (code) => Object.assign(new Error("refused"), { problem: { code } });
const deps = (overrides = {}) => ({ forgot: async () => {}, reset: async () => {}, ...overrides });

test("[AC-M5.2.F03-12] a malformed e-mail is stopped before the request", () => {
  assert.deepEqual(validateForgot({ email: "ada@example.test" }), {});
  assert.ok(validateForgot({ email: "nope" }).email);
});

test("[AC-M5.2.F03-13] the new password needs the policy and a matching confirmation", () => {
  assert.deepEqual(validateReset({ password: "<NEW_PW>1", confirm: "<NEW_PW>1" }), {});
  assert.ok(validateReset({ password: "short", confirm: "short" }).password);
  assert.ok(validateReset({ password: "<NEW_PW>1", confirm: "<NEW_PW>2" }).confirm);
});

test("[AC-M5.2.F03-14] asking for a link reports 'sent' and trims the address", async () => {
  let asked;
  const outcome = await runForgot(
    deps({ forgot: async (email) => void (asked = email) }),
    " a@b.test ",
  );
  assert.deepEqual(outcome, { kind: "sent" });
  assert.equal(asked, "a@b.test");
  const down = await runForgot(
    deps({ forgot: () => Promise.reject(new Error("offline")) }),
    "a@b.test",
  );
  assert.equal(down.kind, "failed");
});

test("[AC-M5.2.F03-15] a used, expired or missing link is 'invalid'; other failures can be retried", async () => {
  assert.deepEqual(await runReset(deps(), "abc", "<NEW_PW>1"), { kind: "done" });
  const invalid = await runReset(
    deps({ reset: () => Promise.reject(refused("M5_RESET_TOKEN_INVALID")) }),
    "abc",
    "<NEW_PW>1",
  );
  assert.deepEqual(invalid, { kind: "invalid" });
  let called = false;
  const spy = deps({ reset: async () => void (called = true) });
  assert.deepEqual(await runReset(spy, undefined, "<NEW_PW>1"), { kind: "invalid" });
  assert.deepEqual(await runReset(spy, "x".repeat(513), "<NEW_PW>1"), { kind: "invalid" });
  assert.equal(called, false);
  const weak = await runReset(
    deps({ reset: () => Promise.reject(refused("M5_PASSWORD_POLICY_FAILED")) }),
    "abc",
    "x",
  );
  assert.equal(weak.kind, "failed");
});
