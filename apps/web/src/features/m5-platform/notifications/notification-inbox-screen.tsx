"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { Button } from "#ui/button";
import { Pagination } from "#ui/pagination";
import { Empty, ErrorPanel, Loading } from "#ui/screen-states";
import {
  actionLabel,
  formatInboxTime,
  isUnread,
  safeLink,
  type NotificationItem,
} from "./notifications";
import {
  useInboxNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "./use-notifications";
import styles from "./notifications.module.css";

function InboxRow({
  item,
  onOpen,
  onMarkRead,
}: {
  readonly item: NotificationItem;
  readonly onOpen: (item: NotificationItem) => void;
  readonly onMarkRead: (item: NotificationItem) => void;
}) {
  const unread = isUnread(item);
  const href = safeLink(item.link);
  const time = formatInboxTime(item.createdAt);
  return (
    <li className={styles.inboxRow} data-unread={unread || undefined}>
      <span
        className={styles.statusRing}
        role="img"
        aria-label={unread ? "Unread" : "Read"}
        data-unread={unread || undefined}
      />
      <div className={styles.inboxText}>
        <h2>{item.title}</h2>
        <p>{item.body}</p>
      </div>
      <div className={styles.inboxMeta}>
        {time && <time dateTime={item.createdAt}>{time}</time>}
        {href && (
          // The whole card is the hit area (stretched by CSS); opening marks the row read.
          <Link
            className={styles.inboxAction}
            href={href}
            aria-label={`${actionLabel(item.type)}: ${item.title}`}
            onClick={() => onOpen(item)}
          >
            {actionLabel(item.type)} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
        {!href && unread && (
          // No safe link to follow, so this is the only way to clear the unread state.
          <button
            type="button"
            className={styles.inboxAction}
            aria-label={`Mark as read: ${item.title}`}
            onClick={() => onMarkRead(item)}
          >
            Mark as read
          </button>
        )}
      </div>
    </li>
  );
}

/**
 * M5.7.F02 & P-56 (#172): the signed-in user's inbox (Figma 6290:40484).
 * ASSUMPTION: the Figma breadcrumb belongs to a project-level shell this account-level page does
 * not have, so it is omitted.
 */
export function NotificationInboxScreen() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [cursorStack, setCursorStack] = useState<readonly string[]>([]);
  const cursor = cursorStack.at(-1) ?? null;

  const { data, error, isPending, refetch } = useInboxNotifications({ unreadOnly, cursor });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  if (isPending) return <Loading message="Loading notifications…" />;
  if (!data) {
    const problem =
      error instanceof ApiResponseError ? (error.problem as ProblemDetails | undefined) : undefined;
    const retry = (
      <Button variant="secondary" onClick={() => void refetch()}>
        Try again
      </Button>
    );
    return (
      <section className={styles.inbox} aria-labelledby="inbox-heading">
        <h1 id="inbox-heading">Notification Inbox</h1>
        {problem ? (
          <ErrorDisplay problem={problem} action={retry} />
        ) : (
          <ErrorPanel
            title="Notifications could not be loaded"
            message="Try again shortly."
            action={retry}
          />
        )}
      </section>
    );
  }

  const onOpen = (item: NotificationItem) => {
    if (isUnread(item)) markRead.mutate(item.id);
  };
  const onMarkRead = (item: NotificationItem) => markRead.mutate(item.id);
  const selectFilter = (nextUnreadOnly: boolean) => {
    if (nextUnreadOnly === unreadOnly) return;
    setUnreadOnly(nextUnreadOnly);
    setCursorStack([]);
  };

  return (
    <section className={styles.inbox} aria-labelledby="inbox-heading">
      <div className={styles.inboxHeader}>
        <div>
          <h1 id="inbox-heading">Notification Inbox</h1>
          <p className={styles.inboxIntro}>Stay up to date with activity across your projects.</p>
        </div>
        <div className={styles.inboxControls}>
          <div className={styles.filterGroup} role="group" aria-label="Filter notifications">
            <button
              type="button"
              className={styles.filterChip}
              aria-pressed={!unreadOnly}
              onClick={() => selectFilter(false)}
            >
              All notifications
            </button>
            <button
              type="button"
              className={styles.filterChip}
              aria-pressed={unreadOnly}
              onClick={() => selectFilter(true)}
            >
              Unread
            </button>
          </div>
          <Button
            variant="secondary"
            disabled={data.unreadCount === 0 || markAllRead.isPending}
            onClick={() => markAllRead.mutate(undefined, { onSuccess: () => setCursorStack([]) })}
          >
            Mark all read
          </Button>
        </div>
      </div>
      {error && (
        // A failed refresh keeps the last good list on screen (a poll can fail once and recover).
        <p className={styles.refreshNotice} role="status">
          Could not refresh notifications. Showing the last list.{" "}
          <button type="button" onClick={() => void refetch()}>
            Try again
          </button>
        </p>
      )}
      {markAllRead.error && (
        <p className={styles.refreshNotice} role="alert">
          Could not mark all notifications as read. Please try again.
        </p>
      )}
      {data.items.length === 0 ? (
        unreadOnly ? (
          <Empty title="No unread notifications" message="You are all caught up." />
        ) : (
          <Empty
            title="No notifications yet"
            message="Approvals, failed runs, deployments and alerts for your projects will appear here."
          />
        )
      ) : (
        <ul className={styles.inboxList}>
          {data.items.map((item) => (
            <InboxRow key={item.id} item={item} onOpen={onOpen} onMarkRead={onMarkRead} />
          ))}
        </ul>
      )}
      {(cursorStack.length > 0 || data.nextCursor !== null) && (
        <Pagination
          label="Notification pages"
          previous={
            cursorStack.length > 0 ? () => setCursorStack((stack) => stack.slice(0, -1)) : undefined
          }
          next={
            data.nextCursor
              ? () => setCursorStack((stack) => [...stack, data.nextCursor!])
              : undefined
          }
          positionLabel={`Page ${cursorStack.length + 1}`}
        />
      )}
    </section>
  );
}
