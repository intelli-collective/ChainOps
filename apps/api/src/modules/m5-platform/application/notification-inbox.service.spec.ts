// NotificationInboxService without a database: the permission call and the id guard.
// Reads and writes against PostgreSQL are in http/notifications.int.spec.ts.
import type { CallContext, CorrelationId, m5, UserId } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import type { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import type { NotificationsRepository } from "../infra/notifications.repository.js";
import {
  ACCOUNT_SCOPE_ORGANIZATION_ID,
  NotificationInboxService,
} from "./notification-inbox.service.js";

const userId = "019ae000-0000-7000-8000-000000000105" as UserId;
const correlationId = "019ae000-0000-7000-8000-000000000c31" as CorrelationId;

function service() {
  const assertCan = vi.fn().mockResolvedValue({});
  const markReadInTx = vi.fn().mockResolvedValue(true);
  const withTransaction = vi.fn((fn: (tx: object) => unknown) => fn({}));
  const subject = new NotificationInboxService(
    { withTransaction } as unknown as DatabaseService,
    { markReadInTx } as unknown as NotificationsRepository,
    { assertCan } as unknown as m5.PermissionService,
    {
      create: (parts: Omit<CallContext, "correlationId">) => ({ ...parts, correlationId }),
    } as unknown as CallContextFactory,
  );
  return { subject, assertCan, markReadInTx, withTransaction };
}

describe("NotificationInboxService", () => {
  it("[M5.7.F02] checks account.self for the session user before marking read", async () => {
    const { subject, assertCan } = service();
    await subject.markRead(userId, "019ae000-0000-7000-8000-0000000000aa");
    expect(assertCan).toHaveBeenCalledOnce();
    const [ctx, action, resource] = assertCan.mock.calls[0] as unknown[];
    expect(action).toBe("account.self");
    expect(ctx).toEqual({
      actor: { kind: "user", userId },
      organizationId: ACCOUNT_SCOPE_ORGANIZATION_ID,
      correlationId,
    });
    expect(resource).toEqual({
      type: "member",
      id: userId,
      organizationId: ACCOUNT_SCOPE_ORGANIZATION_ID,
    });
  });

  it("[M5.7.F02] a denied permission stops before any database work", async () => {
    const { subject, assertCan, withTransaction } = service();
    assertCan.mockRejectedValueOnce(new Error("denied"));
    await expect(subject.markRead(userId, "019ae000-0000-7000-8000-0000000000aa")).rejects.toThrow(
      "denied",
    );
    expect(withTransaction).not.toHaveBeenCalled();
  });

  it("[API-06] a malformed id is not found, without a query", async () => {
    const { subject, markReadInTx } = service();
    const result = await subject.markRead(userId, "not-a-uuid");
    expect(result).toMatchObject({ ok: false, error: { code: "PLATFORM_NOT_FOUND" } });
    expect(markReadInTx).not.toHaveBeenCalled();
  });

  it("[API-06] a row that is not the caller's is not found", async () => {
    const { subject, markReadInTx } = service();
    markReadInTx.mockResolvedValueOnce(false);
    const result = await subject.markRead(userId, "019ae000-0000-7000-8000-0000000000aa");
    expect(result).toMatchObject({ ok: false, error: { code: "PLATFORM_NOT_FOUND" } });
  });
});
