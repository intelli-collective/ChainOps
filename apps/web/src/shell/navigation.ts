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
  return [
    {
      id: "overview",
      label: "Overview",
      section: "",
      icon: "overview",
      href: links.projectOverview(org, project),
    },
    {
      id: "build",
      label: "Build (CI) Pipeline",
      section: "Build",
      icon: "build",
      href: links.builds(org, project),
    },
    {
      id: "artifacts",
      label: "Artifacts",
      section: "Build",
      icon: "artifacts",
      href: links.artifacts(org, project),
    },
    {
      id: "scans",
      label: "Security Scans",
      section: "Security",
      icon: "scans",
      href: links.scans(org, project),
    },
    {
      id: "approvals",
      label: "Approvals",
      section: "Security",
      icon: "approvals",
      href: links.approvals(org, project),
    },
    {
      id: "deployments",
      label: "Release (CD) Pipelines",
      section: "Deploy",
      icon: "deployments",
      href: links.deployments(org, project),
    },
    {
      id: "registry",
      label: "Contract Registry",
      section: "Deploy",
      icon: "registry",
      href: links.registry(org, project),
    },
    {
      id: "monitoring",
      label: "Monitoring",
      section: "Operate",
      icon: "monitoring",
      href: links.monitoring(org, project),
    },
    {
      id: "alerts",
      label: "Alerts",
      section: "Operate",
      icon: "alerts",
      href: links.alerts(org, project),
    },
    {
      id: "environments",
      label: "Environments",
      section: "Manage",
      icon: "environments",
      href: links.environments(org, project),
    },
    {
      id: "variables",
      label: "Environment Variables",
      section: "Manage",
      icon: "variables",
      href: links.variables(org, project),
    },
    {
      id: "audit",
      label: "Audit",
      section: "Manage",
      icon: "audit",
      href: links.audit(org, project),
    },
    {
      id: "team",
      label: "Team Info",
      section: "Manage",
      icon: "team",
      href: links.team(org, project),
    },
    {
      id: "settings",
      label: "Settings",
      section: "Manage",
      icon: "settings",
      href: links.projectSettings(org, project, "general"),
    },
  ];
}

export function isCurrent(pathname: string, href: string): boolean {
  const base = href.endsWith("/settings/general") ? href.slice(0, -8) : href;
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function availableNavigation(
  items: readonly NavigationItem[],
  preview: boolean,
): NavigationItem[] {
  // Future module tickets explicitly enable their stable IDs here after shipping screens.
  const implemented: ReadonlySet<string> = new Set();
  return items
    .filter((item) => preview || implemented.has(item.id))
    .map((item) => ({
      ...item,
      ...(item.children ? { children: availableNavigation(item.children, preview) } : {}),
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
