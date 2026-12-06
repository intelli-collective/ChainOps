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
  return rows.map(([id, label, section, href]) => ({
    id,
    label,
    section,
    icon: id,
    href: href(org, project),
  }));
}

export function isCurrent(pathname: string, href: string): boolean {
  const base = href.endsWith("/settings/general") ? href.slice(0, -8) : href;
  return pathname === base || pathname.startsWith(`${base}/`);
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
