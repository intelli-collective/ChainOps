"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  Archive,
  ArrowLeft,
  Bell,
  Box,
  Braces,
  CheckCircle,
  Database,
  FileText,
  GitBranch,
  LayoutGrid,
  Settings,
  ShieldCheck,
  Upload,
  Users,
  ChevronDown,
} from "lucide-react";
import { links } from "@chainops/contracts";
import { isCurrent, type NavigationItem, type ProjectContext } from "#shell/navigation";
import type { ShellOrganization } from "#shell/stand-in-context";
import { ContextSwitcher } from "#shell/context-switcher";
import styles from "./shell.module.css";

const icons = {
  overview: LayoutGrid,
  build: GitBranch,
  artifacts: Box,
  scans: ShieldCheck,
  approvals: CheckCircle,
  deployments: Upload,
  registry: Database,
  monitoring: Activity,
  alerts: Bell,
  environments: Archive,
  variables: Braces,
  audit: FileText,
  team: Users,
  settings: Settings,
};

function NavigationLink({
  item,
  pathname,
  onNavigate,
  expanded,
  onExpanded,
  level = "main",
}: {
  readonly level?: "main" | "submenu";
  readonly item: NavigationItem;
  readonly pathname: string;
  readonly onNavigate: () => void;
  readonly expanded: Readonly<Record<string, boolean>>;
  readonly onExpanded: (id: string, open: boolean) => void;
}) {
  const Icon = icons[item.icon as keyof typeof icons];
  const current = isCurrent(pathname, item.href);
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={level === "main" ? styles.navLink : styles.submenuLink}
      aria-current={current ? "page" : undefined}
    >
      {level === "main" && Icon && <Icon size={16} aria-hidden="true" />}
      <span>{item.label}</span>
    </Link>
  );
  if (!item.children?.length) return link;
  return (
    <details
      open={expanded[item.id] ?? false}
      onToggle={(event) => onExpanded(item.id, event.currentTarget.open)}
    >
      <summary
        className={styles.nestedSummary}
        role="button"
        aria-expanded={expanded[item.id] ?? false}
      >
        {Icon && <Icon size={16} aria-hidden="true" />}
        <span>{item.label}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <ul className={styles.nested}>
        {item.children.map((child) => (
          <li key={child.id}>
            <NavigationLink
              expanded={expanded}
              onExpanded={onExpanded}
              item={child}
              pathname={pathname}
              onNavigate={onNavigate}
              level="submenu"
            />
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Sidebar({
  context,
  organizations,
  items,
  pathname,
  onNavigate,
  expanded,
  onExpanded,
}: {
  readonly context: ProjectContext;
  readonly organizations: readonly ShellOrganization[];
  readonly items: readonly NavigationItem[];
  readonly pathname: string;
  readonly onNavigate: () => void;
  readonly expanded: Readonly<Record<string, boolean>>;
  readonly onExpanded: (id: string, open: boolean) => void;
}) {
  const sections = [...new Set(items.map((item) => item.section))];
  return (
    <div className={styles.sidebarContent}>
      <Image
        src="/chainops-brand.png"
        alt="ChainOps"
        width={165}
        height={51}
        className={styles.brand}
        priority
      />
      <Link
        href={links.orgProjects(context.orgSlug)}
        className={styles.allProjects}
        onClick={onNavigate}
      >
        <ArrowLeft size={16} aria-hidden="true" />
        All Projects
      </Link>
      <ContextSwitcher context={context} organizations={organizations} onNavigate={onNavigate} />
      <nav aria-label="Project navigation" className={styles.navigation}>
        {sections.map((section) => (
          <section key={section} aria-label={section || "Overview"} className={styles.navSection}>
            {section && <h2>{section}</h2>}
            <ul>
              {items
                .filter((item) => item.section === section)
                .map((item) => (
                  <li key={item.id}>
                    <NavigationLink
                      item={item}
                      pathname={pathname}
                      onNavigate={onNavigate}
                      expanded={expanded}
                      onExpanded={onExpanded}
                    />
                  </li>
                ))}
            </ul>
          </section>
        ))}
        {!items.length && (
          <p className={styles.unavailable}>
            Module navigation becomes available as screens are delivered.
          </p>
        )}
      </nav>
      <div className={styles.profile}>Account integration unavailable</div>
    </div>
  );
}
