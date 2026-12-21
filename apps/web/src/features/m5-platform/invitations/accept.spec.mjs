// Pure rules of the accept-invitation screen (#187).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  loadInvitation,
  parseAcceptedSlug,
  parsePreview,
  runAccept,
  runOpenOrganizations,
  runSwitchAccount,
} from "./accept.ts";

const failure = (code) => Object.assign(new Error("failed"), { problem: { code } });
const preview = { inviterName: "Raj", organizationName: "Acme" };
const deps = (over = {}) => ({
  preview: async () => preview,
  accept: async () => "acme",
  ...over,
});
const rejects = (error) => async () => {
  throw error;
};

test("[#187] a usable link shows who invited and to where", async () => {
  assert.deepEqual(await loadInvitation(deps(), "t"), { kind: "ready", preview });
});

test("[#187] a missing token is not valid and nothing is requested", async () => {
  let asked = false;
  const state = await loadInvitation(deps({ preview: async () => (asked = true) }), undefined);
  assert.deepEqual(state, { kind: "closed", code: "M5_INVITATION_NOT_FOUND" });
  assert.equal(asked, false);
});

test("[#187] expired, revoked, used and unknown links are closed states", async () => {
  for (const code of [
    "M5_INVITATION_EXPIRED",
    "M5_INVITATION_REVOKED",
    "M5_INVITATION_ALREADY_ACCEPTED",
    "M5_INVITATION_NOT_FOUND",
  ]) {
    const error = failure(code);
    assert.deepEqual(await loadInvitation(deps({ preview: rejects(error) }), "t"), {
      kind: "closed",
      code,
    });
    assert.deepEqual(await runAccept(deps({ accept: rejects(error) }), "t"), {
      kind: "closed",
      code,
    });
  }
});

test("[#187] another e-mail or an outage keeps the invitation on screen", async () => {
  const mismatch = failure("M5_INVITATION_EMAIL_MISMATCH");
  assert.deepEqual(await runAccept(deps({ accept: rejects(mismatch) }), "t"), {
    kind: "failed",
    error: mismatch,
  });
  const outage = new Error("offline");
  assert.deepEqual(await loadInvitation(deps({ preview: rejects(outage) }), "t"), {
    kind: "unavailable",
    error: outage,
  });
});

test("[#187] accepting returns the organization to open", async () => {
  assert.deepEqual(await runAccept(deps(), "t"), { kind: "accepted", slug: "acme" });
});

test("[#187] responses are parsed strictly", () => {
  assert.deepEqual(parsePreview({ inviterName: null, organizationName: "Acme" }), {
    inviterName: null,
    organizationName: "Acme",
  });
  assert.throws(() => parsePreview({ inviterName: "Raj" }));
  assert.equal(parseAcceptedSlug({ organizationSlug: "acme" }), "acme");
  assert.throws(() => parseAcceptedSlug({ organizationSlug: "" }));
});

test("[#187] a token longer than the API takes is an invalid link, not an outage", async () => {
  let asked = false;
  const state = await loadInvitation(
    deps({ preview: async () => (asked = true) }),
    "a".repeat(513),
  );
  assert.deepEqual(state, { kind: "closed", code: "M5_INVITATION_NOT_FOUND" });
  assert.equal(asked, false);
});

test("[#187] a failed organization lookup is reported, not swallowed", async () => {
  assert.deepEqual(await runOpenOrganizations(async () => ["acme"]), {
    kind: "found",
    slugs: ["acme"],
  });
  const outage = new Error("offline");
  assert.deepEqual(await runOpenOrganizations(rejects(outage)), { kind: "failed", error: outage });
});

test("[#187] switching account signs out, then loads sign-in, even if sign-out fails", async () => {
  for (const signOut of [async () => {}, rejects(new Error("offline"))]) {
    const loaded = [];
    await runSwitchAccount({ signOut, load: (path) => loaded.push(path) }, "/sign-in?returnTo=x");
    assert.deepEqual(loaded, ["/sign-in?returnTo=x"]);
  }
});
