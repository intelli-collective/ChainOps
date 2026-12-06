"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { settingsNavigation, type ProjectContext } from "#shell/navigation";
import styles from "./shell.module.css";

export function SettingsNavigation({ context }: { readonly context: ProjectContext }) {
  const pathname = usePathname();
  return (
    <nav className={styles.settingsTabs} aria-label="Project settings">
      {settingsNavigation(context).map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={pathname === tab.href ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
