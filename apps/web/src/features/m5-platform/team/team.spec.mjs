import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UnreadableTeamError,
  parseManageAccess,
  parseTeam,
  rowActions,
  summaryLine,
} from "./team.ts";

const member = (over = {}) => ({
  userId: "u1",
  name: "Daniel Smith",
  email: "daniel@example.test",
  role: "developer",
  joinedAt: "2026-10-01T10:00:00.000Z",
  self: false,
  solePm: false,
  ...over,
});
const team = (over = {}) => ({
  project: { id: "p1", name: "ChainVault", lifecycle: "active" },
  items: [member()],
  ...over,
});

test("[AC-M5.5.F03-27] parseTeam keeps what the screen shows and refuses other shapes", () => {
  const parsed = parseTeam(team());
  assert.equal(parsed.projectName, "ChainVault");
  assert.equal(parsed.archived, false);
  assert.equal(parsed.members[0].role, "developer");
  assert.equal(parseTeam(team({ project: { name: "X", lifecycle: "archived" } })).archived, true);
  for (const bad of [
    null,
    {},
    team({ items: [member({ role: "owner" })] }),
    team({ items: [member({ joinedAt: "not a date" })] }),
    team({ project: { name: "X", lifecycle: "gone" } }),
  ]) {
    assert.throws(() => parseTeam(bad), UnreadableTeamError);
  }
});

test("[AC-M5.5.F03-29] parseManageAccess reads project.member.manage; anything else is hidden", () => {
  const item = (visibility, reason) => ({ action: "project.member.manage", visibility, reason });
  assert.deepEqual(parseManageAccess({ items: [item("shown", null)] }), { visibility: "shown" });
  assert.deepEqual(parseManageAccess({ items: [item("disabled", { message: "Archived." })] }), {
    visibility: "disabled",
    reason: "Archived.",
  });
  assert.deepEqual(parseManageAccess({ items: [item("hidden", null)] }), { visibility: "hidden" });
  assert.deepEqual(parseManageAccess({ items: [] }), { visibility: "hidden" });
  assert.deepEqual(parseManageAccess("nope"), { visibility: "hidden" });
});

test("[AC-M5.5.F03-30] rowActions: managers manage, others get nothing, the sole PM is blocked", () => {
  const shown = { visibility: "shown" };
  assert.deepEqual(rowActions({ visibility: "hidden" }, member()), {
    manage: false,
    remove: false,
    blockedReason: null,
  });
  assert.equal(rowActions({ visibility: "disabled", reason: null }, member()).manage, false);
  assert.deepEqual(rowActions(shown, member()), {
    manage: true,
    remove: true,
    blockedReason: null,
  });
  assert.equal(rowActions(shown, member({ self: true })).remove, false);
  const sole = rowActions(shown, member({ role: "pm", solePm: true }));
  assert.match(sole.blockedReason, /Daniel Smith is the only Project Manager/);
  assert.match(rowActions(shown, member({ self: true, solePm: true })).blockedReason, /^You are/);
});

test("[AC-M5.5.F03-27] summaryLine counts members", () => {
  assert.equal(summaryLine(parseTeam(team())), "ChainVault · 1 member");
  assert.equal(
    summaryLine(parseTeam(team({ items: [member(), member({ userId: "u2" })] }))),
    "ChainVault · 2 members",
  );
});
