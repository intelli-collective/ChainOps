import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UnreadableResponseError,
  afterSignInPath,
  invitationTokenFrom,
  parseOrgSlugs,
  safeReturnPath,
  withReturnPath,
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

test("[#187] a return path stays inside this app", () => {
  assert.equal(safeReturnPath("/invitations/accept?token=abc"), "/invitations/accept?token=abc");
  assert.equal(safeReturnPath("/orgs/acme"), "/orgs/acme");
  for (const bad of [
    undefined,
    ["/orgs/acme"],
    "",
    "orgs/acme",
    "https://evil.example/",
    "//evil.example/x",
    "/\\evil.example/x",
    "/\t/evil.example",
    "/..//evil.example",
    "javascript:alert(1)",
    // Not parseable as a URL at all: ignored, never a crash (R187-01).
    "//[",
    "/\\[",
    "//%",
    "//a:99999999",
  ]) {
    assert.equal(safeReturnPath(bad), undefined, `refuses ${JSON.stringify(bad)}`);
  }
});

test("[#187] the invitation token is read only from an accept return path", () => {
  assert.equal(invitationTokenFrom("/invitations/accept?token=abc"), "abc");
  assert.equal(invitationTokenFrom("/invitations/accept"), undefined);
  assert.equal(invitationTokenFrom("/orgs/acme?token=abc"), undefined);
  assert.equal(invitationTokenFrom(undefined), undefined);
});

test("[#187] the return path survives a switch between sign-in and sign-up", () => {
  assert.equal(withReturnPath("/sign-up", undefined), "/sign-up");
  assert.equal(
    withReturnPath("/sign-up", "/invitations/accept?token=abc"),
    "/sign-up?returnTo=%2Finvitations%2Faccept%3Ftoken%3Dabc",
  );
});

test("[#187] sign-in and sign-up go back to the invitation, and sign-up sends its token", async () => {
  const back = "/invitations/accept?token=abc";
  assert.deepEqual(await runSignIn(deps(), { email: "a@b.dev", password: "x" }, back), {
    kind: "done",
    path: back,
  });
  let sent;
  const outcome = await runSignUp(deps({ signUp: async (input) => (sent = input) }), draft, back);
  assert.deepEqual(outcome, { kind: "done", path: back });
  assert.equal(sent.invitationToken, "abc");
  await runSignUp(deps({ signUp: async (input) => (sent = input) }), draft);
  assert.equal("invitationToken" in sent, false);
});

test("[AC-P-65-02] signUpView: invite mode needs an invitation link, closed shows the closed state", async () => {
  const { signUpView, parseSignUpMode } = await import("./auth.ts");
  assert.equal(signUpView("open", undefined), "form");
  assert.equal(signUpView(undefined, undefined), "form");
  assert.equal(signUpView("closed", undefined), "closed");
  assert.equal(signUpView("invite", undefined), "invite-needed");
  assert.equal(signUpView("invite", "/orgs/new"), "invite-needed");
  assert.equal(signUpView("invite", "/invitations/accept?token=abc"), "form");
  assert.equal(parseSignUpMode({ mode: "invite" }), "invite");
  assert.equal(parseSignUpMode({ mode: "x" }), undefined);
  assert.equal(parseSignUpMode(null), undefined);
});
