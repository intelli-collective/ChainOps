// Shape of platform.notifications (Shared-Tables T-11) without a database.
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { notifications } from "./notifications.table.js";

const config = getTableConfig(notifications);

describe("platform.notifications (T-11)", () => {
  it("[T-11] lives in the platform schema", () => {
    expect(config.schema).toBe("platform");
    expect(config.name).toBe("notifications");
  });

  it("[T-11] has the columns of the shared table (camelCase in code, snake_case in SQL)", () => {
    const columns = Object.fromEntries(config.columns.map((c) => [c.name, c.notNull]));
    expect(columns).toEqual({
      id: true,
      recipientUserId: true,
      organizationId: true,
      projectId: false,
      type: true,
      resourceType: true,
      resourceId: true,
      title: true,
      body: true,
      link: true,
      sourceEventId: true,
      createdAt: true,
      readAt: false,
    });
  });

  it("[T-11] is unique on (source_event_id, recipient_user_id)", () => {
    const [unique] = config.uniqueConstraints;
    expect(config.uniqueConstraints).toHaveLength(1);
    expect(unique?.columns.map((c) => c.name)).toEqual(["sourceEventId", "recipientUserId"]);
  });

  it("[T-11] references users, organizations and projects but not the polymorphic resource", () => {
    const targets = config.foreignKeys.map((fk) => fk.reference().columns[0]?.name).sort();
    expect(targets).toEqual(["organizationId", "projectId", "recipientUserId"]);
  });

  it("[T-11] guards type and resource_type with CHECK constraints", () => {
    expect(config.checks.map((c) => c.name).sort()).toEqual([
      "notifications_resource_type_check",
      "notifications_type_check",
    ]);
  });

  it("[M5.7.F02] has one inbox index: recipient, newest first, ties by id", () => {
    expect(config.indexes).toHaveLength(1);
    const [inbox] = config.indexes;
    expect(inbox?.config.name).toBe("notifications_recipient_user_id_created_at_idx");
    expect(inbox?.config.columns.map((c) => ("name" in c ? c.name : undefined))).toEqual([
      "recipientUserId",
      "createdAt",
      "id",
    ]);
  });
});
