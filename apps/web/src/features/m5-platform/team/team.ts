// Pure rules for the project Team page (#168). No React, no network.
import type { ProjectRole } from "@chainops/contracts";

/**
 * ASSUMPTION: these shapes mirror `ProjectTeamResponse` in
 * apps/api/src/modules/m5-platform/http/project-members.controller.ts. The generated api-client
 * has no response types for these routes, so the web parses them here.
 */
export type TeamMember = {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: ProjectRole;
  readonly joinedAt: string;
  /** The signed-in user's own row. */
  readonly self: boolean;
  /** This person is the project's only PM, so they can't be demoted or removed. */
  readonly solePm: boolean;
};

export type Team = {
  readonly projectName: string;
  readonly archived: boolean;
  readonly members: readonly TeamMember[];
};

export class UnreadableTeamError extends Error {
  constructor() {
    super("The team response could not be read.");
    this.name = "UnreadableTeamError";
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function parseMember(value: unknown): TeamMember {
  if (
    !isRecord(value) ||
    typeof value["userId"] !== "string" ||
    typeof value["name"] !== "string" ||
    typeof value["email"] !== "string" ||
    (value["role"] !== "pm" && value["role"] !== "developer") ||
    typeof value["joinedAt"] !== "string" ||
    Number.isNaN(Date.parse(value["joinedAt"])) ||
    typeof value["self"] !== "boolean" ||
    typeof value["solePm"] !== "boolean"
  ) {
    throw new UnreadableTeamError();
  }
  return {
    userId: value["userId"],
    name: value["name"],
    email: value["email"],
    role: value["role"],
    joinedAt: value["joinedAt"],
    self: value["self"],
    solePm: value["solePm"],
  };
}

export function parseTeam(value: unknown): Team {
  if (!isRecord(value) || !isRecord(value["project"]) || !Array.isArray(value["items"])) {
    throw new UnreadableTeamError();
  }
  const { name, lifecycle } = value["project"];
  if (typeof name !== "string" || (lifecycle !== "active" && lifecycle !== "archived")) {
    throw new UnreadableTeamError();
  }
  return {
    projectName: name,
    archived: lifecycle === "archived",
    members: (value["items"] as unknown[]).map(parseMember),
  };
}

/** What the viewer may do with members (ADR-027 r5): decides what is drawn, never what is allowed. */
export type ManageAccess =
  | { readonly visibility: "shown" }
  | { readonly visibility: "disabled"; readonly reason: string | null }
  | { readonly visibility: "hidden" };

/**
 * Reads `project.member.manage` from the project permissions list. Anything unreadable counts as
 * hidden: the API still refuses the call, so this only decides what is drawn.
 */
export function parseManageAccess(data: unknown): ManageAccess {
  if (!isRecord(data) || !Array.isArray(data["items"])) return { visibility: "hidden" };
  const entry = (data["items"] as unknown[]).find(
    (item) => isRecord(item) && item["action"] === "project.member.manage",
  );
  if (!isRecord(entry)) return { visibility: "hidden" };
  if (entry["visibility"] === "shown") return { visibility: "shown" };
  if (entry["visibility"] !== "disabled") return { visibility: "hidden" };
  const reason = entry["reason"];
  return {
    visibility: "disabled",
    reason: isRecord(reason) && typeof reason["message"] === "string" ? reason["message"] : null,
  };
}

export const ROLE_LABELS: Readonly<Record<ProjectRole, string>> = {
  pm: "Project Manager",
  developer: "Developer",
};

export type RowActions = {
  /** Open "Manage" (role change; Remove for someone else). */
  readonly manage: boolean;
  readonly remove: boolean;
  /** Why the role can't be lowered and the person can't be removed, or null (`SOLE_PM`). */
  readonly blockedReason: string | null;
};

/** UX only: the API checks every command and the last-PM rule under a lock. */
export function rowActions(access: ManageAccess, member: TeamMember): RowActions {
  if (access.visibility !== "shown") return { manage: false, remove: false, blockedReason: null };
  return {
    manage: true,
    remove: !member.self,
    blockedReason: member.solePm
      ? `${member.self ? "You are" : `${member.name} is`} the only Project Manager. Assign another PM first.`
      : null,
  };
}

export function joinedLabel(joinedAt: string): string {
  return new Date(joinedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "ChainVault · 3 members". */
export function summaryLine(team: Team): string {
  const count = team.members.length;
  return `${team.projectName} · ${count} ${count === 1 ? "member" : "members"}`;
}
