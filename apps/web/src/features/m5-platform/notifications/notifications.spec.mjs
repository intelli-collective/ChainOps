// Pure-rule tests for the notification bell and inbox (M5.7.F01, M5.7.F02, #146).
import { test } from "node:test";
import assert from "node:assert/strict";
import { NOTIFICATION_TYPE_VALUES } from "@chainops/contracts";
import {
  NOTIFICATION_TYPES,
  UnreadableNotificationsError,
  actionLabel,
  badgeText,
  formatInboxTime,
  parseNotificationList,
  safeLink,
  withRead,
} from "./notifications.ts";

const row = (over = {}) => ({
  id: "n1",
  organizationId: "o1",
  projectId: "p1",
  type: "run.awaiting_approval",
  resourceType: "run",
  resourceId: "r1",
  title: "Approval requested",
  body: "Run #128 is waiting for your approval.",
  link: "/orgs/acme/projects/p1/approvals/128",
  createdAt: "2026-10-26T14:20:00.000Z",
  readAt: null,
  ...over,
});
const list = (items, unreadCount) =>
  parseNotificationList({ items, nextCursor: null, unreadCount });

test("[AC-M5.7.F01] the label map covers exactly the notification catalogue (ADR-028 rule 7)", () => {
  assert.deepEqual([...NOTIFICATION_TYPES].sort(), [...NOTIFICATION_TYPE_VALUES].sort());
  for (const type of NOTIFICATION_TYPE_VALUES) assert.ok(actionLabel(type).length > 0);
});

test("[AC-M5.7.F01] the badge is hidden at zero and capped at 99+", () => {
  assert.equal(badgeText(0), null);
  assert.equal(badgeText(3), "3");
  assert.equal(badgeText(99), "99");
  assert.equal(badgeText(100), "99+");
});

test("[AC-M5.7.F02] a valid list is parsed and unknown API fields are dropped", () => {
  const parsed = list([row()], 1);
  assert.equal(parsed.unreadCount, 1);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].readAt, null);
  assert.equal("resourceId" in parsed.items[0], false);
});

test("[AC-M5.7.F02] a malformed list or row is refused, not rendered", () => {
  for (const bad of [
    null,
    [],
    { items: [], unreadCount: -1 },
    { items: [], unreadCount: 1.5 },
    { items: {}, unreadCount: 0 },
    { items: [row({ type: "run.exploded" })], unreadCount: 0 },
    { items: [row({ readAt: 5 })], unreadCount: 0 },
    { items: [row({ link: undefined })], unreadCount: 0 },
  ]) {
    assert.throws(() => parseNotificationList(bad), UnreadableNotificationsError);
  }
});

test("[AC-M5.7.F02] only an app-relative link is followed", () => {
  assert.equal(
    safeLink("/orgs/acme/projects/p1/approvals/128"),
    "/orgs/acme/projects/p1/approvals/128",
  );
  for (const link of [
    "https://evil.example/x",
    "//evil.example/x",
    "javascript:alert(1)",
    "/\\evil.example",
    "/ok\nfoo",
    "orgs/acme",
    "",
  ]) {
    assert.equal(safeLink(link), null, link);
  }
});

test("[AC-M5.7.F02] opening an unread row marks it read in the cache and drops the count once", () => {
  const before = list([row(), row({ id: "n2" })], 2);
  const after = withRead(before, "n1", "2026-10-26T15:00:00.000Z");
  assert.equal(after.unreadCount, 1);
  assert.equal(after.items[0].readAt, "2026-10-26T15:00:00.000Z");
  assert.equal(after.items[1].readAt, null);
  // Already read, or not in the list: nothing changes.
  assert.equal(withRead(after, "n1", "2026-10-26T16:00:00.000Z"), after);
  assert.equal(withRead(after, "missing", "2026-10-26T16:00:00.000Z"), after);
});

test("[AC-M5.7.F02] the count never goes below zero", () => {
  const before = list([row()], 0);
  assert.equal(withRead(before, "n1", "2026-10-26T15:00:00.000Z").unreadCount, 0);
});

test("[AC-M5.7.F02] inbox time is a fixed UTC format", () => {
  assert.equal(formatInboxTime("2026-10-26T14:20:00.000Z"), "Oct 26, 14:20 UTC");
  assert.equal(formatInboxTime("2026-10-26T00:05:00.000Z"), "Oct 26, 00:05 UTC");
  assert.equal(formatInboxTime("not a date"), "");
});

test("[AC-172] parses nextCursor and preserves it on withRead", () => {
  const parsed = parseNotificationList({ items: [row()], nextCursor: "cursor-1", unreadCount: 1 });
  assert.equal(parsed.nextCursor, "cursor-1");
  const updated = withRead(parsed, "n1", "2026-10-26T15:00:00.000Z");
  assert.equal(updated.nextCursor, "cursor-1");
  assert.throws(
    () => parseNotificationList({ items: [], nextCursor: 123, unreadCount: 0 }),
    UnreadableNotificationsError,
  );
});
