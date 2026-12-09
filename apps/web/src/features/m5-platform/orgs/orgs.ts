// Pure rules for the organization screens (M5.3.F01, M5.3.F02). No React, no network.
import type { OrgRole } from "@chainops/contracts";

/**
 * ASSUMPTION: these shapes mirror `OrganizationResponse` / `ProjectResponse` in
 * apps/api/src/modules/m5-platform/http/orgs.controller.ts. The generated api-client has no
 * response types for these routes, so the web parses them here. If the API shape changes, the
 * parser below throws `UnreadableResponseError` and the screen shows its error state instead of
 * rendering wrong data.
 */
export type Organization = {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly teamSize: string;
  readonly role: OrgRole;
};

export type OrgProject = {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly framework: string;
  readonly lifecycle: "active" | "archived";
  readonly createdAt: string;
};

export type OrgProjects = {
  readonly organization: Organization;
  readonly projects: readonly OrgProject[];
};

export class UnreadableResponseError extends Error {
  constructor(what: string) {
    super(`Unreadable ${what} response`);
    this.name = "UnreadableResponseError";
  }
}

/** ASSUMPTION: the value set owned by M5 (org-slug.rules.ts TEAM_SIZE_VALUES); informational only. */
export const TEAM_SIZES = [
  { value: "just-me", label: "Just me" },
  { value: "2-10", label: "2–10 people" },
  { value: "11-50", label: "11–50 people" },
  { value: "51+", label: "51+ people" },
] as const;
export type TeamSize = (typeof TEAM_SIZES)[number]["value"];

const ORG_ROLES: readonly string[] = ["owner", "admin", "member"];

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseOrganization(value: unknown): Organization {
  if (
    !record(value) ||
    typeof value["id"] !== "string" ||
    typeof value["name"] !== "string" ||
    typeof value["slug"] !== "string" ||
    typeof value["teamSize"] !== "string" ||
    typeof value["role"] !== "string" ||
    !ORG_ROLES.includes(value["role"])
  ) {
    throw new UnreadableResponseError("organization");
  }
  return {
    id: value["id"],
    name: value["name"],
    slug: value["slug"],
    teamSize: value["teamSize"],
    role: value["role"] as OrgRole,
  };
}

export function parseOrganizationList(value: unknown): readonly Organization[] {
  if (!record(value) || !Array.isArray(value["items"])) {
    throw new UnreadableResponseError("organization list");
  }
  return (value["items"] as unknown[]).map(parseOrganization);
}

function parseProject(value: unknown): OrgProject {
  if (
    !record(value) ||
    typeof value["id"] !== "string" ||
    typeof value["name"] !== "string" ||
    (value["description"] !== null && typeof value["description"] !== "string") ||
    typeof value["framework"] !== "string" ||
    (value["lifecycle"] !== "active" && value["lifecycle"] !== "archived") ||
    typeof value["createdAt"] !== "string"
  ) {
    throw new UnreadableResponseError("project");
  }
  return {
    id: value["id"],
    name: value["name"],
    description: value["description"],
    framework: value["framework"],
    lifecycle: value["lifecycle"],
    createdAt: value["createdAt"],
  };
}

export function parseOrgProjects(value: unknown): OrgProjects {
  if (!record(value) || !Array.isArray(value["projects"])) {
    throw new UnreadableResponseError("project list");
  }
  return {
    organization: parseOrganization(value["organization"]),
    projects: (value["projects"] as unknown[]).map(parseProject),
  };
}

/**
 * Suggests a slug from the name (FR-M5-033). The user may edit it; the server stays the
 * authority on length, characters and reserved words (org-slug.rules.ts), so this only
 * lower-cases and joins words with single hyphens.
 */
export function suggestSlug(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export type ProjectFilter = "all" | "active";

/** Client-side search and status filter over the already authorized list. */
export function filterProjects(
  projects: readonly OrgProject[],
  query: string,
  filter: ProjectFilter,
): readonly OrgProject[] {
  const needle = query.trim().toLowerCase();
  return projects.filter(
    (project) =>
      (filter === "all" || project.lifecycle === "active") &&
      (needle === "" ||
        project.name.toLowerCase().includes(needle) ||
        (project.description ?? "").toLowerCase().includes(needle)),
  );
}

/**
 * UX only, never an authorization decision (the API enforces `project.create`, K5). Permission
 * Catalogue row 8: Owner and Admin may create projects; ADR-027 r5.1 hides what a role can never do.
 */
export function canCreateProject(role: OrgRole): boolean {
  return role === "owner" || role === "admin";
}

export function frameworkLabel(framework: string): string {
  return framework === "hardhat" ? "Hardhat" : framework;
}
