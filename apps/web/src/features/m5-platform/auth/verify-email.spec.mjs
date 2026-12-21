// Logic tests for /verify-email (#165). Run with `node --test` (see apps/web package.json).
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

const { loadVerification, parseAccount, parseResendStatus, runResend } =
  await import("./verify-email.ts");

const refused = (code) => Object.assign(new Error("refused"), { problem: { code } });
const deps = (overrides = {}) => ({
  verify: async () => {},
  fetchAccount: async () => ({ email: "ada@example.test", verified: false }),
  resend: async () => "queued",
  ...overrides,
});

test("[#165] a good link confirms the address", async () => {
  let used;
  const state = await loadVerification(
    deps({ verify: async (token) => void (used = token) }),
    "abc",
  );
  assert.deepEqual(state, { kind: "verified" });
  assert.equal(used, "abc");
});

test("[#165] a used or expired link is refused; other failures can be retried", async () => {
  const invalid = await loadVerification(
    deps({ verify: () => Promise.reject(refused("M5_VERIFICATION_TOKEN_INVALID")) }),
    "abc",
  );
  assert.deepEqual(invalid, { kind: "invalid" });
  const down = await loadVerification(
    deps({ verify: () => Promise.reject(new Error("offline")) }),
    "abc",
  );
  assert.equal(down.kind, "unavailable");
  assert.deepEqual(await loadVerification(deps(), "x".repeat(513)), { kind: "invalid" });
});

test("[#165] without a link the signed-in account decides what is shown", async () => {
  assert.deepEqual(await loadVerification(deps(), undefined), {
    kind: "unverified",
    email: "ada@example.test",
  });
  const verified = deps({ fetchAccount: async () => ({ email: "a@b.test", verified: true }) });
  assert.deepEqual(await loadVerification(verified, undefined), { kind: "verified" });
});

test("[#165] resend reports what happened", async () => {
  assert.deepEqual(await runResend(deps()), { kind: "queued" });
  assert.deepEqual(await runResend(deps({ resend: async () => "not_needed" })), {
    kind: "not_needed",
  });
  const error = new Error("offline");
  assert.deepEqual(await runResend(deps({ resend: () => Promise.reject(error) })), {
    kind: "failed",
    error,
  });
});

test("[#165] unreadable API answers are refused", () => {
  assert.deepEqual(parseAccount({ email: "a@b.test", emailVerifiedAt: null }), {
    email: "a@b.test",
    verified: false,
  });
  assert.throws(() => parseAccount({ email: "a@b.test" }));
  assert.equal(parseResendStatus({ status: "queued" }), "queued");
  assert.throws(() => parseResendStatus({}));
});
