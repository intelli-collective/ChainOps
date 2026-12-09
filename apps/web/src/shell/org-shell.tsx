"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, Plug, Settings, Users } from "lucide-react";
import { isCurrent, orgNavigation } from "#shell/navigation";
import { ContextSwitcher } from "#shell/context-switcher";
import { Header } from "#shell/header";
import styles from "./shell.module.css";

const icons = { projects: LayoutGrid, people: Users, integrations: Plug, settings: Settings };

/** Shell for organization-level screens (no project selected). Display only: the API enforces access. */
export function OrgShell({
  orgSlug,
  children,
}: {
  readonly orgSlug: string;
  readonly children: ReactNode;
}) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const changed = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener("change", changed);
    return () => desktop.removeEventListener("change", changed);
  }, []);
  const sidebar = (
    <div className={styles.sidebarContent}>
      <Image
        src="/chainops-brand.png"
        alt="ChainOps"
        width={165}
        height={51}
        className={styles.brand}
        priority
      />
      <ContextSwitcher context={{ orgSlug }} onNavigate={close} />
      <nav aria-label="Organization navigation" className={styles.navigation}>
        <ul>
          {orgNavigation(orgSlug).map((item) => {
            const Icon = icons[item.icon as keyof typeof icons];
            // Projects is the organization root, so it must match exactly (its URL prefixes the others).
            const current =
              item.id === "projects" ? pathname === item.href : isCurrent(pathname, item.href);
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className={styles.navLink}
                  aria-current={current ? "page" : undefined}
                  onClick={close}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className={styles.profile}>Account integration unavailable</div>
    </div>
  );
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#org-content">
        Skip to content
      </a>
      <aside className={styles.desktopSidebar}>{sidebar}</aside>
      <dialog
        ref={drawer}
        className={styles.drawer}
        aria-label="Organization navigation drawer"
        onClick={(event) => {
          if (event.target === drawer.current) close();
        }}
      >
        <button className={styles.closeDrawer} onClick={close}>
          Close navigation
        </button>
        {sidebar}
      </dialog>
      <div className={styles.workspace}>
        <Header
          development={false}
          preview={false}
          onPreview={() => undefined}
          onMenu={() => drawer.current?.showModal()}
        />
        <main id="org-content" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </div>
    </div>
  );
}
