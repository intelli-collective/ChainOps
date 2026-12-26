import { links, type ProjectId } from "@chainops/contracts";

export type ProjectContext = { readonly orgSlug: string; readonly projectId: ProjectId };
export type NavigationItem = {
  readonly id: string;
  readonly label: string;
  readonly section: string;
  readonly icon: string;
  readonly href: string;
  readonly children?: readonly NavigationItem[];
};

/** ADR-003 r6; labels follow finalized Figma. No report or invented configuration item. */
export function navigation({ orgSlug: org, projectId: project }: ProjectContext): NavigationItem[] {
  const rows: readonly [string, string, string, (org: string, project: ProjectId) => string][] = [
    ["overview", "Overview", "", links.projectOverview],
    ["build", "Build (CI) Pipeline", "Build", links.builds],
    ["artifacts", "Artifacts", "Build", links.artifacts],
    ["scans", "Security Scans", "Security", links.scans],
    ["approvals", "Approvals", "Security", links.approvals],
    ["deployments", "Release (CD) Pipelines", "Deploy", links.deployments],
    ["registry", "Contract Registry", "Deploy", links.registry],
    ["monitoring", "Monitoring", "Operate", links.monitoring],
    ["alerts", "Alerts", "Operate", links.alerts],
    ["environments", "Environments", "Manage", links.environments],
    ["variables", "Environment Variables", "Manage", links.variables],
    ["audit", "Audit", "Manage", links.audit],
    ["team", "Team Info", "Manage", links.team],
    [
      "settings",
      "Settings",
      "Manage",
      (org, project) => links.projectSettings(org, project, "general"),
    ],
  ];
  const scansHref = links.scans(org, project);
  // ASSUMPTION: The policy editor stays beside scans until a shared route helper is approved.
  const policiesHref = scansHref.replace(/\/scans$/, "/policies");
  return rows.map(([id, label, section, href]) => ({
    id,
    label,
    section,
    icon: id,
    href: href(org, project),
    ...(id === "scans" && {
      children: [
        { id: "security-scan-list", label: "Scans", section, icon: "scans", href: scansHref },
        { id: "security-policies", label: "Policies", section, icon: "scans", href: policiesHref },
      ],
    }),
    ...(id === "build"
      ? {
          children: [
            {
              id: "build-runs",
              label: "Runs",
              section,
              icon: "build",
              href: links.builds(org, project),
            },
          ],
        }
      : id === "monitoring"
        ? {
            children: [
              {
                id: "monitoring-overview",
                label: "Overview",
                section,
                icon: "monitoring",
                href: links.monitoring(org, project),
              },
              {
                id: "monitoring-events",
                label: "Events",
                section,
                icon: "monitoring",
                href: links.events(org, project),
              },
              {
                id: "monitoring-watchers",
                label: "Watchers",
                section,
                icon: "monitoring",
                href: `${links.monitoring(org, project)}/watchers`,
              },
              {
                id: "monitoring-failures",
                label: "Failures",
                section,
                icon: "monitoring",
                href: links.failures(org, project),
              },
            ],
          }
        : id === "alerts"
          ? {
              children: [
                {
                  id: "alert-inbox",
                  label: "Inbox",
                  section,
                  icon: "alerts",
                  href: links.alerts(org, project),
                },
                {
                  id: "alert-rules",
                  label: "Rules",
                  section,
                  icon: "alerts",
                  href: links.alertRules(org, project),
                },
              ],
            }
          : {}),
  }));
}

export function isCurrent(pathname: string, href: string): boolean {
  const base = href.endsWith("/settings/general") ? href.slice(0, -8) : href;
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function isActiveNavigationItem(pathname: string, item: NavigationItem): boolean {
  if (item.id === "alert-inbox" && isCurrent(pathname, `${item.href}/rules`)) return false;
  return isCurrent(pathname, item.href);
}

export function availableNavigation(
  items: readonly NavigationItem[],
  availability: Readonly<Record<string, boolean>>,
): NavigationItem[] {
  return items
    .filter((item) => availability[item.id] === true)
    .map((item) => ({
      ...item,
      ...(item.children ? { children: availableNavigation(item.children, availability) } : {}),
    }));
}

export function settingsNavigation(context: ProjectContext) {
  return (["general", "integrations", "governance", "danger-zone"] as const).map((tab) => ({
    label: {
      general: "General",
      integrations: "Integrations",
      governance: "Governance",
      "danger-zone": "Danger zone",
    }[tab],
    href: links.projectSettings(context.orgSlug, context.projectId, tab),
  }));
}

export type NavigationExpansion = {
  readonly pathname: string;
  readonly expanded: Readonly<Record<string, boolean>>;
};

/** Reconcile only route changes, preserving manual toggles on unrelated renders. */
export function navigationExpansion(
  previous: NavigationExpansion | undefined,
  pathname: string,
  items: readonly NavigationItem[],
): NavigationExpansion {
  if (previous?.pathname === pathname) return previous;
  const expanded = { ...previous?.expanded };
  const visit = (entries: readonly NavigationItem[]) => {
    for (const item of entries)
      if (item.children?.length) {
        expanded[item.id] =
          isCurrent(pathname, item.href) ||
          item.children.some((child) => isActiveNavigationItem(pathname, child)) ||
          expanded[item.id] ||
          false;
        visit(item.children);
      }
  };
  visit(items);
  return { pathname, expanded };
}

/** Organization-level navigation (Figma 6290:39941 sidebar): Projects, People / Roles, Integrations, Settings. */
export function orgNavigation(orgSlug: string): NavigationItem[] {
  return [
    {
      id: "projects",
      label: "Projects",
      section: "",
      icon: "projects",
      href: links.orgProjects(orgSlug),
    },
    {
      id: "people",
      label: "People / Roles",
      section: "",
      icon: "people",
      href: links.orgPeople(orgSlug),
    },
    {
      id: "integrations",
      label: "Integrations",
      section: "",
      icon: "integrations",
      href: links.orgIntegrations(orgSlug),
    },
    {
      id: "settings",
      label: "Settings",
      section: "",
      icon: "settings",
      href: links.orgSettings(orgSlug),
    },
  ];
}
