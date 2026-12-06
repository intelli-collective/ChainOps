"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { ProjectContext } from "#shell/navigation";
import { availableNavigation, navigation, navigationExpansion } from "#shell/navigation";
import { featureAvailability } from "#shell/feature-availability";
import type { ShellOrganization } from "#shell/stand-in-context";
import { Sidebar } from "#shell/sidebar";
import { Header } from "#shell/header";
import styles from "./shell.module.css";

export function AppShell({
  context,
  organizations,
  development,
  children,
}: {
  readonly context: ProjectContext;
  readonly organizations: readonly ShellOrganization[];
  readonly development: boolean;
  readonly children: ReactNode;
}) {
  const pathname = usePathname();
  const menu = navigation(context);
  const [expansion, setExpansion] = useState(() => navigationExpansion(undefined, pathname, menu));
  const reconciled = navigationExpansion(expansion, pathname, menu);
  // Guarded render-time adjustment avoids an effect committing stale collapsed UI.
  if (reconciled !== expansion) setExpansion(reconciled);
  const onExpanded = (id: string, open: boolean) =>
    setExpansion((previous) =>
      previous.expanded[id] === open
        ? previous
        : { ...previous, expanded: { ...previous.expanded, [id]: open } },
    );
  const [preview, setPreview] = useState(false);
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
  const items = availableNavigation(menu, featureAvailability(development, preview));
  const sidebar = (
    <Sidebar
      expanded={reconciled.expanded}
      onExpanded={onExpanded}
      context={context}
      organizations={organizations}
      items={items}
      pathname={pathname}
      onNavigate={close}
    />
  );
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#project-content">
        Skip to content
      </a>
      <aside className={styles.desktopSidebar}>{sidebar}</aside>
      <dialog
        ref={drawer}
        className={styles.drawer}
        aria-label="Project navigation drawer"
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
          development={development}
          preview={preview}
          onPreview={() => setPreview((value) => !value)}
          onMenu={() => drawer.current?.showModal()}
        />
        <main id="project-content" tabIndex={-1} className={styles.main}>
          {children}
        </main>
      </div>
    </div>
  );
}
