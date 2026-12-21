// Pure rules for the members list of the People page (#150). No React, no network.
import type { OrgRole, ProjectRole } from "@chainops/contracts";

/**
 * ASSUMPTION: these shapes mirror `MemberListResponse` in
 * apps/api/src/modules/m5-platform/http/members.controller.ts. The generated api-client has no
 * response types for these routes, so the web parses them here.
 */
export type MemberProject = {
  readonly name: string;
  readonly role: ProjectRole;
  /** This person is the project's only PM. */
  readonly solePm: boolean;
};

export type Member = {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: OrgRole;
  readonly joinedAt: string;
  /** The signed-in user's own row. */
  readonly self: boolean;
  readonly projects: readonly MemberProject[];
};

export type RoleCounts = Readonly<Record<OrgRole, number>>;

export type MemberPage = {
  readonly items: readonly Member[];
  readonly nextCursor: string | null;
  readonly roleCounts: RoleCounts;
};

export class UnreadableMembersError extends Error {
  constructor() {
    super("The members response could not be read.");
    this.name = "UnreadableMembersError";
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isOrgRole = (value: unknown): value is OrgRole =>
  value === "owner" || value === "admin" || value === "member";

function parseProject(value: unknown): MemberProject {
  if (
    !isRecord(value) ||
    typeof value["name"] !== "string" ||
    (value["role"] !== "pm" && value["role"] !== "developer") ||
    typeof value["solePm"] !== "boolean"
  ) {
    throw new UnreadableMembersError();
  }
  return { name: value["name"], role: value["role"], solePm: value["solePm"] };
}

function parseMember(value: unknown): Member {
  if (
    !isRecord(value) ||
    typeof value["userId"] !== "string" ||
    typeof value["name"] !== "string" ||
    typeof value["email"] !== "string" ||
    !isOrgRole(value["role"]) ||
    typeof value["joinedAt"] !== "string" ||
    Number.isNaN(Date.parse(value["joinedAt"])) ||
    typeof value["self"] !== "boolean" ||
    !Array.isArray(value["projects"])
  ) {
    throw new UnreadableMembersError();
  }
  return {
    userId: value["userId"],
    name: value["name"],
    email: value["email"],
    role: value["role"],
    joinedAt: value["joinedAt"],
    self: value["self"],
    projects: (value["projects"] as unknown[]).map(parseProject),
  };
}

export function parseMemberPage(value: unknown): MemberPage {
  if (!isRecord(value) || !Array.isArray(value["items"]) || !isRecord(value["roleCounts"])) {
    throw new UnreadableMembersError();
  }
  const { owner, admin, member } = value["roleCounts"];
  if (typeof owner !== "number" || typeof admin !== "number" || typeof member !== "number") {
    throw new UnreadableMembersError();
  }
  return {
    items: (value["items"] as unknown[]).map(parseMember),
    nextCursor: typeof value["nextCursor"] === "string" ? value["nextCursor"] : null,
    roleCounts: { owner, admin, member },
  };
}

export type RowActions = {
  /** Open "Manage": change the role, and for someone else also remove them. */
  readonly manage: boolean;
  readonly remove: boolean;
  /** Own row only. `blocked` = shown but disabled, with `blockedReason`. */
  readonly leave: "allowed" | "blocked" | null;
  /** Why Remove or Leave is disabled (BR-024, Error-Codes `SOLE_PM`); null when neither is. */
  readonly blockedReason: string | null;
};

/**
 * UX only, never an authorization decision (the API checks every command). Owner and Admin manage
 * everyone but the Owner; anyone may leave, except the Owner (BR-024, ADR-027 r5).
 */
export function rowActions(viewer: OrgRole, member: Member): RowActions {
  const manage = (viewer === "owner" || viewer === "admin") && member.role !== "owner";
  const remove = manage && !member.self;
  const blockedReason = remove || member.self ? blockedReasonFor(member) : null;
  return {
    manage,
    remove,
    leave: member.self ? (blockedReason ? "blocked" : "allowed") : null,
    blockedReason,
  };
}

/** Why this person can't be removed and can't leave, or null. */
function blockedReasonFor(member: Member): string | null {
  if (member.self && member.role === "owner") return "Transfer ownership before leaving.";
  const projects = member.projects.filter((project) => project.solePm);
  if (projects.length === 0) return null;
  const names = projects.map((project) => project.name).join(", ");
  const who = member.self ? "You are" : `${member.name} is`;
  return `${who} the only PM of ${names}. Assign another PM first.`;
}

export const ORG_ROLE_LABELS: Readonly<Record<OrgRole, string>> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
};

/** "ChainVault · Developer, Treasury · Project Manager", or a dash. */
export function projectsLabel(projects: readonly MemberProject[]): string {
  if (projects.length === 0) return "—";
  return projects
    .map(({ name, role }) => `${name} · ${role === "pm" ? "Project Manager" : "Developer"}`)
    .join(", ");
}

export function joinedLabel(joinedAt: string): string {
  return new Date(joinedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function memberCount(count: number): string {
  return `${count} ${count === 1 ? "member" : "members"}`;
}
