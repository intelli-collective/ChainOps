// Pure rules for the project audit log screen (M5.8.F01, M5.8.F02, #147). No React, no network.
import {
  AUDIT_RESOURCE_TYPE_VALUES,
  links,
  type AlertId,
  type AuditResourceType,
  type DeploymentAttemptId,
  type EnvironmentId,
  type ProjectId,
  type WatcherId,
} from "@chainops/contracts";

/**
 * ASSUMPTION: these shapes mirror `AuditLogItem` / `AuditLogPage` in
 * apps/api/src/modules/m5-platform/application/audit-log.service.ts. The generated api-client has
 * no response types for this route, so the web parses them here. If the API shape changes, the
 * parser throws `UnreadableAuditError` and the screen shows its error state.
 */
export type AuditActor =
  | { readonly kind: "user"; readonly userId: string; readonly displayName: string | null }
  | {
      readonly kind: "system";
      readonly component: string;
      readonly onBehalfOf: { readonly userId: string; readonly displayName: string | null } | null;
    };

export type AuditItem = {
  readonly id: string;
  readonly occurredAt: string;
  readonly actor: AuditActor;
  readonly action: string;
  readonly resource: { readonly type: AuditResourceType; readonly id: string };
};

export type AuditPage = {
  readonly items: readonly AuditItem[];
  readonly nextCursor: string | null;
};

export class UnreadableAuditError extends Error {
  constructor() {
    super("The audit log response could not be read.");
    this.name = "UnreadableAuditError";
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): string => {
  if (typeof value !== "string") throw new UnreadableAuditError();
  return value;
};
const nameOrNull = (value: unknown): string | null => (typeof value === "string" ? value : null);

function parseActor(value: unknown): AuditActor {
  if (!isRecord(value)) throw new UnreadableAuditError();
  if (value.kind === "user") {
    return { kind: "user", userId: text(value.userId), displayName: nameOrNull(value.displayName) };
  }
  if (value.kind !== "system") throw new UnreadableAuditError();
  const behalf = value.onBehalfOf;
  return {
    kind: "system",
    component: text(value.component),
    onBehalfOf: isRecord(behalf)
      ? { userId: text(behalf.userId), displayName: nameOrNull(behalf.displayName) }
      : null,
  };
}

function parseItem(value: unknown): AuditItem {
  if (!isRecord(value) || !isRecord(value.resource)) throw new UnreadableAuditError();
  const type = text(value.resource.type);
  if (!(AUDIT_RESOURCE_TYPE_VALUES as readonly string[]).includes(type)) {
    throw new UnreadableAuditError();
  }
  return {
    id: text(value.id),
    occurredAt: text(value.occurredAt),
    actor: parseActor(value.actor),
    action: text(value.action),
    resource: { type: type as AuditResourceType, id: text(value.resource.id) },
  };
}

export function parseAuditPage(value: unknown): AuditPage {
  if (!isRecord(value) || !Array.isArray(value.items)) throw new UnreadableAuditError();
  const next = value.nextCursor;
  if (next !== null && typeof next !== "string") throw new UnreadableAuditError();
  return { items: value.items.map(parseItem), nextCursor: next };
}

/** "m4.run.approved" → "Run approved"; the module prefix is not for people. */
export function actionLabel(action: string): string {
  const words = action.split(".").slice(1).join(" ").replaceAll("_", " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : action;
}

export function actorLabel(actor: AuditActor): string {
  if (actor.kind === "user") return actor.displayName ?? "Unknown user";
  const who = actor.onBehalfOf ? ` for ${actor.onBehalfOf.displayName ?? "a user"}` : "";
  return `System (${actor.component})${who}`;
}

const resourceNames: Partial<Record<AuditResourceType, string>> = {
  github_installation: "GitHub installation",
  pipeline_config: "Pipeline config",
  registry_entry: "Registry entry",
  alert_rule: "Alert rule",
  policy_version: "Policy version",
};

export function resourceLabel(resource: AuditItem["resource"]): string {
  const name =
    resourceNames[resource.type] ??
    resource.type.charAt(0).toUpperCase() + resource.type.slice(1).replaceAll("_", " ");
  // The last characters: a UUIDv7 starts with its timestamp, so the first ones repeat.
  return `${name} ${resource.id.slice(-8)}`;
}

/**
 * A link only where the ID alone is enough. A run link needs its run number, which the audit
 * row does not carry, so runs show text. Access is checked again when the page opens.
 */
export function resourceHref(
  orgSlug: string,
  projectId: string,
  resource: AuditItem["resource"],
): string | null {
  const project = projectId as ProjectId;
  switch (resource.type) {
    case "project":
      return links.projectOverview(orgSlug, project);
    case "deployment":
      return links.deployment(orgSlug, project, resource.id as DeploymentAttemptId);
    case "environment":
      return links.environment(orgSlug, project, resource.id as EnvironmentId);
    case "watcher":
      return links.watcher(orgSlug, project, resource.id as WatcherId);
    case "alert":
      return links.alert(orgSlug, project, resource.id as AlertId);
    default:
      return null;
  }
}

const utc = (timestamp: string, options: Intl.DateTimeFormatOptions): string | null => {
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time)) return null;
  return new Intl.DateTimeFormat("en-US", {
    ...options,
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(time);
};

/** The table's "Time (UTC)" cell, as in the frame: "Oct 26, 14:32". */
export function formatAuditTime(timestamp: string): string {
  return (
    utc(timestamp, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) ?? "—"
  );
}

/** The full value, with the year and seconds, for the cell's tooltip (ADR-005). */
export function formatAuditTimeFull(timestamp: string): string {
  const full = utc(timestamp, { dateStyle: "medium", timeStyle: "medium" });
  return full === null ? "—" : `${full} UTC`;
}
