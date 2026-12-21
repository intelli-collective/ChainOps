// Render tests for the accept-invitation screen (#187). Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const stubs = new URL("../auth/test-stubs.mjs", import.meta.url).href;
const imageStub = new URL("../auth/test-image-stub.mjs", import.meta.url).href;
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

const { AcceptInvitationView } = await import("./accept-view.tsx");
const { ApiResponseError } = await import("#api/response-error");

const returnPath = "/invitations/accept?token=abc";
const preview = { inviterName: "Raj Kapoor", organizationName: "Acme" };
const render = (state) =>
  renderToStaticMarkup(
    createElement(AcceptInvitationView, {
      state,
      returnPath,
      onAccept() {},
      onRetry() {},
      onSwitchAccount() {},
      onOpenOrganizations() {},
    }),
  );
const failed = (status, code) =>
  new ApiResponseError(
    { status, code, detail: "server detail", correlationId: "c-1" },
    new globalThis.Response(null, { status }),
  );

test("[#187] shows who invited me, Accept, and the way to an account", () => {
  const html = render({ kind: "ready", preview });
  assert.match(html, /Join Acme/);
  assert.match(html, /Raj Kapoor invited you to join Acme/);
  assert.match(html, /Accept invitation/);
  assert.match(html, /\/sign-up\?returnTo=%2Finvitations%2Faccept%3Ftoken%3Dabc/);
  assert.match(html, /\/sign-in\?returnTo=%2Finvitations%2Faccept%3Ftoken%3Dabc/);
});

test("[#187] another e-mail is refused with a way to switch account", () => {
  const html = render({
    kind: "ready",
    preview,
    error: failed(403, "M5_INVITATION_EMAIL_MISMATCH"),
  });
  assert.match(html, /Sign in with the e-mail address this invitation was sent to\./);
  assert.match(html, /Sign out and use another account/);
  assert.doesNotMatch(html, />Accept invitation</);
});

test("[#187] expired and revoked links have a clear message and no Accept", () => {
  for (const [code, message] of [
    ["M5_INVITATION_EXPIRED", /This invitation has expired\. Ask for a new one\./],
    ["M5_INVITATION_REVOKED", /This invitation is no longer valid\./],
  ]) {
    const html = render({ kind: "closed", code });
    assert.match(html, message);
    assert.doesNotMatch(html, /Accept invitation/);
  }
});

test("[#187] a used link offers the organizations", () => {
  const html = render({ kind: "closed", code: "M5_INVITATION_ALREADY_ACCEPTED" });
  assert.match(html, /This invitation was already used\./);
  assert.match(html, /Open your organizations/);
});

test("[#187] a used link says when the organizations could not be opened", () => {
  const html = render({
    kind: "closed",
    code: "M5_INVITATION_ALREADY_ACCEPTED",
    error: new Error("offline"),
  });
  assert.match(html, /Something went wrong\. Try again\./);
  assert.match(html, /Open your organizations/);
});
