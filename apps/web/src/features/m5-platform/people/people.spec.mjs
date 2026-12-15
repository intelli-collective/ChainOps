import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UnreadableInvitationError,
  canManageInvitations,
  expiryLabel,
  linkAfterRevoke,
  looksLikeEmail,
  parseInvitation,
  parseInvitationList,
  parseIssuedInvitation,
  roleLabel,
} from "./people.ts";

const invitation = (over = {}) => ({
  id: "i1",
  email: "priya@example.test",
  role: "member",
  status: "pending",
  invitedByName: "Raj Kapoor",
  createdAt: "2026-12-15T10:00:00.000Z",
  expiresAt: "2026-12-22T10:00:00.000Z",
  ...over,
});

test("[#167] only Owner and Admin can manage invitations (hide, ADR-027 r5.1)", () => {
  assert.equal(canManageInvitations("owner"), true);
  assert.equal(canManageInvitations("admin"), true);
  assert.equal(canManageInvitations("member"), false);
});

test("[#167] parseInvitation keeps the fields the screen needs", () => {
  assert.deepEqual(parseInvitation(invitation()), {
    id: "i1",
    email: "priya@example.test",
    role: "member",
    status: "pending",
    invitedByName: "Raj Kapoor",
    expiresAt: "2026-12-22T10:00:00.000Z",
  });
});

test("[#167] parseInvitation accepts a missing inviter name and the expired status", () => {
  const parsed = parseInvitation(invitation({ invitedByName: null, status: "expired" }));
  assert.equal(parsed.invitedByName, null);
  assert.equal(parsed.status, "expired");
});

test("[#167] parseInvitation refuses an unknown role, a revoked status or a bad date", () => {
  for (const over of [{ role: "owner" }, { status: "revoked" }, { expiresAt: "not a date" }]) {
    assert.throws(() => parseInvitation(invitation(over)), UnreadableInvitationError);
  }
  assert.throws(() => parseInvitation(null), UnreadableInvitationError);
});

test("[#167] parseInvitationList reads items and refuses another shape", () => {
  assert.equal(parseInvitationList({ items: [invitation(), invitation({ id: "i2" })] }).length, 2);
  assert.throws(() => parseInvitationList({}), UnreadableInvitationError);
  assert.throws(() => parseInvitationList([]), UnreadableInvitationError);
});

test("[#167] parseIssuedInvitation needs the link as well as the invitation", () => {
  const link = "http://localhost:3000/invitations/accept?token=abc";
  assert.equal(parseIssuedInvitation({ invitation: invitation(), link }).link, link);
  assert.throws(
    () => parseIssuedInvitation({ invitation: invitation() }),
    UnreadableInvitationError,
  );
  assert.throws(
    () => parseIssuedInvitation({ invitation: invitation(), link: "" }),
    UnreadableInvitationError,
  );
});

test("[#167] expiryLabel says Expires for pending and Expired once past (Figma 6800:23490)", () => {
  assert.equal(expiryLabel(parseInvitation(invitation())), "Expires Dec 22, 2026");
  assert.equal(
    expiryLabel(
      parseInvitation(invitation({ status: "expired", expiresAt: "2026-12-08T10:00:00.000Z" })),
    ),
    "Expired Dec 8, 2026",
  );
});

test("[#167] roleLabel names the two invitable roles", () => {
  assert.equal(roleLabel("admin"), "Admin");
  assert.equal(roleLabel("member"), "Member");
});

test("[#167] looksLikeEmail catches obvious typos only", () => {
  for (const ok of ["a@b.co", " name@company.com ", "x+y@sub.example.test"]) {
    assert.equal(looksLikeEmail(ok), true, ok);
  }
  for (const bad of ["", "plain", "a@b", "@b.co", "a b@c.co", "a@b..co"]) {
    assert.equal(looksLikeEmail(bad), false, bad);
  }
});

test("[#167] revoking an invitation closes its own link panel and keeps another's", () => {
  const link = "http://localhost:3000/invitations/accept?token=abc";
  const issued = { invitation: parseInvitation(invitation()), link };
  assert.equal(linkAfterRevoke(issued, "i1"), undefined);
  assert.equal(linkAfterRevoke(issued, "i2"), issued);
  assert.equal(linkAfterRevoke(undefined, "i1"), undefined);
});
