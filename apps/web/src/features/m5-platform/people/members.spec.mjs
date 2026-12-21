import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UnreadableMembersError,
  joinedLabel,
  memberCount,
  parseMemberPage,
  projectsLabel,
  rowActions,
} from "./members.ts";

const member = (over = {}) => ({
  userId: "u1",
  name: "Daniel Smith",
  email: "daniel@example.test",
  role: "member",
  joinedAt: "2026-10-01T10:00:00.000Z",
  self: false,
  projects: [{ projectId: "p1", name: "ChainVault", role: "developer", solePm: false }],
  ...over,
});
const page = (over = {}) => ({
  items: [member()],
  nextCursor: null,
  roleCounts: { owner: 1, admin: 0, member: 1 },
  ...over,
});

test("[#150] parseMemberPage keeps what the screen shows and refuses other shapes", () => {
  const parsed = parseMemberPage(page());
  assert.equal(parsed.items[0].name, "Daniel Smith");
  assert.deepEqual(parsed.items[0].projects, [
    { name: "ChainVault", role: "developer", solePm: false },
  ]);
  for (const bad of [
    null,
    page({ items: [member({ role: "root" })] }),
    page({ items: [member({ projects: [{ name: "x", role: "owner" }] })] }),
    page({ roleCounts: { owner: 1 } }),
  ]) {
    assert.throws(() => parseMemberPage(bad), UnreadableMembersError);
  }
});

test("[#150] Owner and Admin manage everyone but the Owner; a Member manages nobody", () => {
  for (const viewer of ["owner", "admin"]) {
    assert.deepEqual(rowActions(viewer, member()), {
      manage: true,
      remove: true,
      leave: null,
      blockedReason: null,
    });
    assert.equal(rowActions(viewer, member({ role: "owner" })).manage, false);
  }
  assert.deepEqual(rowActions("member", member()), {
    manage: false,
    remove: false,
    leave: null,
    blockedReason: null,
  });
});

test("[#150] own row: anyone but the Owner may leave; nobody removes themselves", () => {
  assert.equal(rowActions("member", member({ self: true })).leave, "allowed");
  assert.deepEqual(rowActions("admin", member({ self: true, role: "admin" })), {
    manage: true,
    remove: false,
    leave: "allowed",
    blockedReason: null,
  });
  assert.equal(rowActions("owner", member({ self: true, role: "owner" })).leave, "blocked");
});

test("[#150] the only PM of a project can't be removed or leave, and is told why", () => {
  const projects = [{ name: "ChainVault", role: "pm", solePm: true }];
  assert.equal(
    rowActions("admin", member({ projects })).blockedReason,
    "Daniel Smith is the only PM of ChainVault. Assign another PM first.",
  );
  const own = rowActions("member", member({ self: true, projects }));
  assert.equal(own.leave, "blocked");
  assert.equal(own.blockedReason, "You are the only PM of ChainVault. Assign another PM first.");
  // Nothing is offered to a Member on someone else's row, so there is nothing to explain.
  assert.equal(rowActions("member", member({ projects })).blockedReason, null);
});

test("[#150] labels", () => {
  assert.equal(projectsLabel([]), "—");
  assert.equal(
    projectsLabel([
      { name: "ChainVault", role: "developer" },
      { name: "Treasury", role: "pm" },
    ]),
    "ChainVault · Developer, Treasury · Project Manager",
  );
  assert.equal(joinedLabel("2026-10-01T23:00:00.000Z"), "Oct 1, 2026");
  assert.equal(memberCount(1), "1 member");
  assert.equal(memberCount(3), "3 members");
});
