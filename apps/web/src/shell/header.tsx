"use client";

import { Menu } from "lucide-react";
import { NotificationBell } from "#m5/notifications";
import styles from "./shell.module.css";

/** Shared chrome only. Screens own their headings, breadcrumbs and contextual actions. */
export function Header({
  development,
  preview,
  onPreview,
  onMenu,
}: {
  readonly development: boolean;
  readonly preview: boolean;
  readonly onPreview: () => void;
  /** Omitted on screens without a navigation drawer (the account-level pages). */
  readonly onMenu?: () => void;
}) {
  return (
    <header className={styles.header} aria-label="Application controls">
      {onMenu && (
        <button
          className={styles.mobileMenu}
          onClick={onMenu}
          aria-label="Open navigation"
          aria-haspopup="dialog"
        >
          <Menu size={20} aria-hidden="true" />
        </button>
      )}
      {development && (
        <button className={styles.previewToggle} aria-pressed={preview} onClick={onPreview}>
          Development navigation preview: {preview ? "on" : "off"}
        </button>
      )}
      <NotificationBell />
    </header>
  );
}
