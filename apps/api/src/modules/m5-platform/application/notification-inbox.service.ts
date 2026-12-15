// The signed-in user's own inbox: list with unread filter and cursor paging, mark one read,
// and mark all read (M5.7.F02, P-56, FR-M5-076, FR-M5-078, #146, #172).
import { Inject, Injectable } from "@nestjs/common";
import { m5, type OrganizationId, type Result, type UserId } from "@chainops/contracts";
import { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import {
  type InboxCursor,
  type InboxRow,
  NotificationsRepository,
} from "../infra/notifications.repository.js";

export interface InboxPage {
  readonly items: ReadonlyArray<InboxRow>;
  readonly nextCursor: string | null;
  readonly unreadCount: number;
}

export interface ListInboxInput {
  readonly limit: number;
  readonly unreadOnly?: boolean;
  readonly cursor?: InboxCursor;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CURSOR_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;

export function encodeInboxCursor(row: {
  readonly createdAt: Date;
  readonly createdAtText?: string;
  readonly id: string;
}): string {
  return Buffer.from(
    JSON.stringify({ t: row.createdAtText ?? row.createdAt.toISOString(), id: row.id }),
  ).toString("base64url");
}

export function decodeInboxCursor(raw: string): InboxCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as {
      t?: unknown;
      id?: unknown;
    };
    if (
      typeof parsed.t !== "string" ||
      !CURSOR_TIMESTAMP.test(parsed.t) ||
      Number.isNaN(Date.parse(parsed.t)) ||
      typeof parsed.id !== "string" ||
      !UUID.test(parsed.id)
    ) {
      return null;
    }
    return { createdAt: parsed.t, id: parsed.id };
  } catch {
    return null;
  }
}

/** Error-Codes.md `PLATFORM_NOT_FOUND`: never says which of "missing" or "not yours". */
const NOT_FOUND_MESSAGE = "Not found, or you don't have access.";

/**
 * `CallContext` and `Resource` always carry an organization, but the inbox spans all of the
 * user's organizations. `account.self` is an account-scope action: `can()` decides it on K1/K2
 * alone and returns before any scope check (permissions.policy.ts), so this value is never read.
 * ASSUMPTION (OPEN for the M5 owner): a fixed nil UUID is acceptable here. If `can()` ever reads
 * the organization for account-scope actions, `http/notifications.int.spec.ts` fails.
 */
export const ACCOUNT_SCOPE_ORGANIZATION_ID =
  "00000000-0000-0000-0000-000000000000" as OrganizationId;

@Injectable()
export class NotificationInboxService {
  constructor(
    private readonly database: DatabaseService,
    private readonly notifications: NotificationsRepository,
    // The facade, as every other module sees it (C-001): `can()` stays the one decision point.
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly contexts: CallContextFactory,
  ) {}

  /** Newest first; only rows whose recipient is the caller (ADR-028 rule 5). */
  async list(userId: UserId, limitOrInput: number | ListInboxInput): Promise<InboxPage> {
    await this.assertAccountSelf(userId);
    const input: ListInboxInput =
      typeof limitOrInput === "number" ? { limit: limitOrInput } : limitOrInput;
    return this.database.withTransaction(async (tx) => {
      const rows = await this.notifications.listForRecipientInTx(tx, userId, {
        limit: input.limit + 1,
        unreadOnly: input.unreadOnly,
        cursor: input.cursor,
      });
      const hasMore = rows.length > input.limit;
      const items = hasMore ? rows.slice(0, input.limit) : rows;
      const last = items.at(-1);
      const nextCursor = hasMore && last ? encodeInboxCursor(last) : null;
      const unreadCount = await this.notifications.countUnreadInTx(tx, userId);
      return { items, nextCursor, unreadCount };
    });
  }

  /** Marks every unread notification of the caller read; leaves other users untouched. */
  async markAllRead(userId: UserId): Promise<number> {
    await this.assertAccountSelf(userId);
    return this.database.withTransaction((tx) => this.notifications.markAllReadInTx(tx, userId));
  }

  /**
   * Opening an item marks it read (LATER-M5-008). Calling it again keeps the first `read_at`.
   * An unknown id, a malformed id and another user's id all give the same `notFound`.
   * No audit event: ADR-028 lists none for reading a notification (M5.7.F02 field 20).
   */
  async markRead(userId: UserId, notificationId: string): Promise<Result<void>> {
    await this.assertAccountSelf(userId);
    const found =
      UUID.test(notificationId) &&
      (await this.database.withTransaction((tx) =>
        this.notifications.markReadInTx(tx, userId, notificationId),
      ));
    return found ? ok(undefined) : fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
  }

  /**
   * K1 + K2 (a verified e-mail where the instance requires one), via `can()`.
   * ASSUMPTION: `ResourceType` has no "user" or "notification"; "member" (the caller) stands in.
   * `can()` does not read the type for account-scope actions.
   */
  private async assertAccountSelf(userId: UserId): Promise<void> {
    const organizationId = ACCOUNT_SCOPE_ORGANIZATION_ID;
    await this.permissions.assertCan(
      this.contexts.create({ actor: { kind: "user", userId }, organizationId }),
      "account.self",
      { type: "member", id: userId, organizationId },
    );
  }
}
