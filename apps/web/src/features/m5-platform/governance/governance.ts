// Pure helpers for the project Governance tab (ticket #414, FR-M5-089). No React, no network.
// The generated client has no response types for these routes, so responses are parsed here.

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class UnreadableGovernanceError extends Error {
  constructor() {
    super("The governance settings could not be read.");
  }
}

/** `{ allowSelfApproval }` from GET and POST `/projects/{projectId}/governance…`. */
export function parseSelfApproval(data: unknown): boolean {
  if (!record(data) || typeof data["allowSelfApproval"] !== "boolean") {
    throw new UnreadableGovernanceError();
  }
  return data["allowSelfApproval"];
}

export type EditAccess = {
  readonly visibility: "shown" | "disabled" | "hidden";
  readonly reason: string | null;
};

/**
 * Reads `project.selfApproval.edit` from the project permissions list (ADR-027 r5). Anything
 * unreadable counts as hidden: the API still refuses the call, so this only decides what is drawn.
 */
export function parseSelfApprovalAccess(data: unknown): EditAccess {
  const hidden: EditAccess = { visibility: "hidden", reason: null };
  if (!record(data) || !Array.isArray(data["items"])) return hidden;
  const entry = (data["items"] as unknown[]).find(
    (item) => record(item) && item["action"] === "project.selfApproval.edit",
  );
  if (!record(entry)) return hidden;
  const visibility = entry["visibility"];
  if (visibility !== "shown" && visibility !== "disabled") return hidden;
  const reason = entry["reason"];
  return {
    visibility,
    reason: record(reason) && typeof reason["message"] === "string" ? reason["message"] : null,
  };
}

/** Shown under a switch the viewer cannot change. */
export const READ_ONLY_NOTE = "Only the Project Manager can change this.";

export const SAVED_TOAST = {
  title: "Governance settings saved",
  message: "Change recorded in the audit trail.",
} as const;
