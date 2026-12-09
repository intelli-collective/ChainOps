import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UnreadableResponseError,
  afterSignInPath,
  parseOrgSlugs,
  runSignIn,
  runSignUp,
  passwordMeetsPolicy,
  validateSignIn,
  validateSignUp,
} from "./auth.ts";

const good = {
  fullName: "Daniel Smith",
  email: "you@example.dev",
  password: "abcdef1!",
  termsAccepted: true,
};

test("[AC-M5.2.F02] sign-in needs a valid email and a password", () => {
  assert.deepEqual(validateSignIn({ email: "you@example.dev", password: "x" }), {});
  assert.ok(validateSignIn({ email: "nope", password: "x" }).email);
  assert.ok(validateSignIn({ email: "you@example.dev", password: "" }).password);
});

test("[AC-M5.2.F01] password policy: 8–128 characters, a number and a symbol", () => {
  assert.equal(passwordMeetsPolicy("abcdef1!"), true);
  assert.equal(passwordMeetsPolicy("abc1!"), false);
  assert.equal(passwordMeetsPolicy("abcdefgh1"), false);
  assert.equal(passwordMeetsPolicy("abcdefgh!"), false);
  assert.equal(passwordMeetsPolicy(`${"a".repeat(126)}1!`), true);
  assert.equal(passwordMeetsPolicy(`${"a".repeat(127)}1!`), false);
});

test("[AC-M5.2.F01] sign-up refuses a missing name, bad email, weak password and unticked terms", () => {
  assert.deepEqual(validateSignUp(good), {});
  assert.ok(validateSignUp({ ...good, fullName: "  " }).fullName);
  assert.ok(validateSignUp({ ...good, email: "a@b" }).email);
  assert.ok(validateSignUp({ ...good, password: "short" }).password);
  assert.ok(validateSignUp({ ...good, termsAccepted: false }).termsAccepted);
});

test("[AC-M5.2.F02] organization responses are parsed strictly", () => {
  assert.deepEqual(parseOrgSlugs({ items: [{ slug: "acme" }, { slug: "beta" }] }), [
    "acme",
    "beta",
  ]);
  assert.deepEqual(parseOrgSlugs({ items: [] }), []);
  for (const bad of [null, [], { items: "no" }, { items: [{}] }, { items: [{ slug: "" }] }]) {
    assert.throws(() => parseOrgSlugs(bad), UnreadableResponseError);
  }
});

test("[AC-M5.2.F02] after sign-in: first organization, or create one when there is none", () => {
  const path = (slug) => `/orgs/${slug}`;
  assert.equal(afterSignInPath(["acme", "beta"], path), "/orgs/acme");
  assert.equal(afterSignInPath([], path), "/orgs/new");
});

test("[AC-M5.2.F01] the client policy matches the server: Unicode digits and code points", () => {
  assert.equal(passwordMeetsPolicy("abcdefg\u0663!"), true);
  assert.equal(passwordMeetsPolicy("😀".repeat(6) + "1!"), true);
  assert.equal(passwordMeetsPolicy("😀".repeat(127) + "1!"), false);
  assert.equal(passwordMeetsPolicy("😀".repeat(126) + "1!"), true);
});

const deps = (over = {}) => ({
  signIn: async () => {},
  signUp: async () => {},
  fetchOrgSlugs: async () => ["acme"],
  orgPath: (slug) => `/orgs/${slug}`,
  ...over,
});
const fail = async () => {
  throw new Error("boom");
};
const draft = { fullName: "D", email: "a@b.dev", password: "abcdef1!", termsAccepted: true };

test("[AC-M5.2.F01] sign-up succeeds, signs in and goes to the organization", async () => {
  assert.deepEqual(await runSignUp(deps(), draft), { kind: "done", path: "/orgs/acme" });
});

test("[AC-M5.2.F01] sign-up refused: the error is returned and sign-in is not attempted", async () => {
  let signedIn = false;
  const outcome = await runSignUp(
    deps({ signUp: fail, signIn: async () => (signedIn = true) }),
    draft,
  );
  assert.equal(outcome.kind, "failed");
  assert.equal(signedIn, false);
});

test("[AC-M5.2.F01] account created but sign-in fails: go to sign-in, not back to the form", async () => {
  assert.deepEqual(await runSignUp(deps({ signIn: fail }), draft), { kind: "sign-in-needed" });
});

test("[AC-M5.2.F02] wrong credentials return the error; no organization lookup", async () => {
  let looked = false;
  const outcome = await runSignIn(
    deps({ signIn: fail, fetchOrgSlugs: async () => (looked = true) }),
    { email: "a@b.dev", password: "x" },
  );
  assert.equal(outcome.kind, "failed");
  assert.equal(looked, false);
});

test("[AC-M5.2.F02] signed in but organizations fail to load: still signed in, go to create", async () => {
  assert.deepEqual(
    await runSignIn(deps({ fetchOrgSlugs: fail }), { email: "a@b.dev", password: "x" }),
    {
      kind: "done",
      path: "/orgs/new",
    },
  );
});
