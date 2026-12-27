// Render tests for the People page (M5.5.F02, #167). Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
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

const { PeopleScreen } = await import("#m5/people");
const { invitationKeys } = await import("./use-invitations.ts");
const { orgKeys } = await import("../orgs/use-orgs.ts");

const organization = (role) => ({
  id: "o1",
  name: "Acme",
  slug: "acme",
  teamSize: "just-me",
  role,
});
const invitation = (over = {}) => ({
  id: "i1",
  email: "priya@example.test",
  role: "member",
  status: "pending",
  invitedByName: "Raj Kapoor",
  expiresAt: "2026-12-22T10:00:00.000Z",
  ...over,
});

function screen({ orgs, invitations } = {}) {
  const client = new QueryClient();
  if (orgs) client.setQueryData(orgKeys.mine, orgs);
  if (invitations) client.setQueryData(invitationKeys.list("acme"), invitations);
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(PeopleScreen, { orgSlug: "acme" }),
    ),
  );
}

test("[#167] an Owner sees the invite form with e-mail, scope, role and Send invite", () => {
  const html = screen({ orgs: [organization("owner")], invitations: [] });
  assert.match(html, /Invite people · role required/);
  assert.match(html, /Email address/);
  assert.match(html, /Organization only/);
  assert.match(html, /Organization role/);
  assert.match(html, /Send invite/);
  assert.doesNotMatch(html, /role="alert"/);
});

test("[#167] the role list offers Member and Admin, never Owner (ownership moves by transfer)", () => {
  const html = screen({ orgs: [organization("admin")], invitations: [] });
  // The invite form's own list; the members filter below it may name Owner.
  const [inviteRole] = html.match(/<select[^>]*name="role"[\s\S]*?<\/select>/);
  assert.match(inviteRole, /<option value="member"[^>]*>Member<\/option>/);
  assert.match(inviteRole, /<option value="admin"[^>]*>Admin<\/option>/);
  assert.doesNotMatch(inviteRole, /value="owner"/);
});

test("[#167] pending invitations list the e-mail, role, inviter, expiry, Resend and Revoke", () => {
  const html = screen({
    orgs: [organization("admin")],
    invitations: [
      invitation(),
      invitation({ id: "i2", email: "late@example.test", status: "expired" }),
    ],
  });
  assert.match(html, /Pending invitations \(2\)/);
  assert.match(html, /priya@example\.test/);
  assert.match(html, /Raj Kapoor/);
  assert.match(html, /Expires <time[^>]*>22 Dec 2026/);
  assert.match(html, /aria-label="Resend invitation to priya@example\.test"/);
  assert.match(html, /aria-label="Revoke invitation to priya@example\.test"/);
  // An expired invitation still has Resend, so it can be brought back.
  assert.match(html, /Expired <time[^>]*>22 Dec 2026/);
  assert.match(html, /aria-label="Resend invitation to late@example\.test"/);
});

test("[#167] an empty list says so and the form is still there", () => {
  const html = screen({ orgs: [organization("owner")], invitations: [] });
  assert.match(html, /No pending invitations\./);
  assert.match(html, /Send invite/);
});

test("[#167] a Member gets no invite form, no invitations and no invitation action", () => {
  const html = screen({ orgs: [organization("member")] });
  assert.match(html, /Organization members/);
  assert.doesNotMatch(html, /Pending invitations/);
  assert.doesNotMatch(html, /Send invite/);
  assert.doesNotMatch(html, /Invite people · role required/);
  assert.doesNotMatch(html, /Resend/);
  assert.doesNotMatch(html, /Revoke/);
});

test("[#167] an organization the user is not in looks like a missing one (API-06)", () => {
  const html = screen({ orgs: [{ ...organization("owner"), slug: "other" }] });
  assert.match(html, /Organization not found/);
  assert.doesNotMatch(html, /Send invite/);
});

test("[#167] an e-mail from the server is escaped, not interpreted", () => {
  const html = screen({
    orgs: [organization("owner")],
    invitations: [invitation({ email: "<img src=x onerror=alert(1)>@example.test" })],
  });
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;img src=x/);
});

test("[#167] the invitation link is never rendered from the list (shown once, after create or resend)", () => {
  const html = screen({
    orgs: [organization("owner")],
    invitations: [invitation({ link: "http://localhost:3000/invitations/accept?token=SECRET" })],
  });
  assert.doesNotMatch(html, /SECRET/);
  assert.doesNotMatch(html, /Invitation link/);
});
