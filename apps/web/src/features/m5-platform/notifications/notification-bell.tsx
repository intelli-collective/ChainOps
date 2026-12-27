"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Box,
  CircleCheck,
  CircleX,
  Clock,
  ShieldAlert,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { links, type NotificationType } from "@chainops/contracts";
import { formatRelativeTime } from "#format/relative-time";
import { useDisplayTimeZone } from "#ui/local-time";
import { actionLabel, badgeText, isUnread, safeLink, type NotificationItem } from "./notifications";
import { useMarkNotificationRead, useNotifications } from "./use-notifications";
import styles from "./notifications.module.css";

/** The popup shows the newest few; the inbox has the rest (Figma popup 6290:44563 shows four). */
const POPUP_ROWS = 4;

const icons: Readonly<Record<NotificationType, LucideIcon>> = {
  "run.failed": CircleX,
  "run.awaiting_approval": Clock,
  "run.approved": CircleCheck,
  "run.rejected": CircleX,
  "wallet.balance_low": Wallet,
  "deployment.confirmed": Box,
  "deployment.failed": TriangleAlert,
  "alert.triggered": ShieldAlert,
};

function PopupRow({
  item,
  now,
  onOpen,
  onMarkRead,
}: {
  readonly item: NotificationItem;
  readonly now: number;
  readonly onOpen: (item: NotificationItem) => void;
  readonly onMarkRead: (item: NotificationItem) => void;
}) {
  const Icon = icons[item.type];
  const unread = isUnread(item);
  const href = safeLink(item.link);
  const timeZone = useDisplayTimeZone();
  const when = formatRelativeTime(item.createdAt, { now, timeZone });
  const content = (
    <>
      <Icon className={styles.rowIcon} size={22} aria-hidden="true" />
      <span className={styles.rowText}>
        <strong>{item.title}</strong>
        <span>{item.body}</span>
        {when && <time dateTime={when.dateTime}>{when.text}</time>}
      </span>
      {unread && <span className={styles.unreadMark} role="img" aria-label="Unread" />}
      {href && (
        <span className={styles.rowAction} aria-hidden="true">
          {actionLabel(item.type)} <ArrowRight size={14} />
        </span>
      )}
    </>
  );
  return (
    <li>
      {href ? (
        <Link
          className={styles.popupRow}
          data-unread={unread || undefined}
          href={href}
          onClick={() => onOpen(item)}
        >
          {content}
        </Link>
      ) : unread ? (
        // No safe link to follow, so the row itself is the only way to clear its unread state.
        <button
          type="button"
          className={styles.popupRow}
          data-unread
          aria-label={`Mark as read: ${item.title}`}
          onClick={() => onMarkRead(item)}
        >
          {content}
        </button>
      ) : (
        <div className={styles.popupRow}>{content}</div>
      )}
    </li>
  );
}

/**
 * M5.7.F01: the shell bell with the unread count and a popup of the newest notifications
 * (Figma 6290:40484 bell, 6290:44563 popup). Opening one marks it read and follows its link.
 * ASSUMPTION: the popup leaves out the Figma "Mark all read" button and the All/Unread tabs;
 * bulk mark-read and filters are T-M5-041 (#146 "Out of scope"). The project name on each row is
 * also left out because the list API returns only the project id.
 */
export function NotificationBell() {
  const { data, isError } = useNotifications();
  const markRead = useMarkNotificationRead();
  const [open, setOpen] = useState(false);
  // Relative times are recomputed once a minute while the popup is open (identical poll data
  // does not re-render it).
  const [now, setNow] = useState(() => Date.now());
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [open]);

  const unreadCount = data?.unreadCount ?? 0;
  const badge = badgeText(unreadCount);
  const items = data?.items.slice(0, POPUP_ROWS) ?? [];
  const onOpen = (item: NotificationItem) => {
    if (isUnread(item)) markRead.mutate(item.id);
    setOpen(false);
  };
  const onMarkRead = (item: NotificationItem) => markRead.mutate(item.id);

  return (
    <div className={styles.bellRoot} ref={root}>
      <button
        ref={trigger}
        type="button"
        className={styles.bell}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setNow(Date.now());
          setOpen((value) => !value);
        }}
      >
        <Bell size={20} aria-hidden="true" />
        {badge && (
          <span className={styles.badge} data-testid="notification-count" aria-hidden="true">
            {badge}
          </span>
        )}
      </button>
      {open && (
        <section id={panelId} className={styles.popup} aria-label="Notifications">
          <header className={styles.popupHeader}>
            <h2>Notifications</h2>
            {unreadCount > 0 && <span className={styles.newPill}>{unreadCount} new</span>}
          </header>
          {isError && !data ? (
            <p className={styles.popupMessage} role="alert">
              Notifications could not be loaded. They will be tried again shortly.
            </p>
          ) : items.length === 0 ? (
            <p className={styles.popupMessage}>You have no notifications yet.</p>
          ) : (
            <ul className={styles.popupList}>
              {items.map((item) => (
                <PopupRow
                  key={item.id}
                  item={item}
                  now={now}
                  onOpen={onOpen}
                  onMarkRead={onMarkRead}
                />
              ))}
            </ul>
          )}
          <footer className={styles.popupFooter}>
            <Link href={links.notifications()} onClick={() => setOpen(false)}>
              View all notifications <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </footer>
        </section>
      )}
    </div>
  );
}
