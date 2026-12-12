// Pure rules for the GitHub connection screens (M1.1.F01). No React, no network.
import type { ErrorMessageTable } from "#api/error-display";

/** Messages from Error-Codes.md. Keys are checked against the Rule-0 ErrorCode union. */
export const githubMessages: ErrorMessageTable = {
  M1_SETUP_TOKEN_INVALID: "Setup token missing or wrong.",
  M1_SETUP_ALREADY_COMPLETED: "The GitHub App is already set up.",
  M1_GITHUB_NOT_CONNECTED:
    "The ChainOps GitHub App is not set up, or some of its values are missing. Ask the person who runs this install to check /setup and the GitHub App values in .env.",
  M1_INSTALLATION_NOT_ACCESSIBLE: "We couldn't confirm access to that GitHub installation.",
  M1_INSTALLATION_ALREADY_LINKED:
    "This GitHub installation is already linked to another organization.",
};

export class UnreadableResponseError extends Error {
  constructor(what: string) {
    super(`Unreadable ${what} response`);
    this.name = "UnreadableResponseError";
  }
}

const STATUSES = ["connected", "disconnected", "not_connected"] as const;
const LIVE_ACCESS = ["granted", "suspended", "removed", "unknown"] as const;

export type GitHubConnection = {
  readonly status: (typeof STATUSES)[number];
  readonly accountLogin: string | null;
  readonly liveAccess: (typeof LIVE_ACCESS)[number] | null;
  readonly grantedRepositoryCount: number | null;
  readonly manageUrl: string | null;
  readonly canManage: boolean;
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function oneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return (values as readonly unknown[]).includes(value);
}
/** Links and redirects from the API may only lead to GitHub. */
function githubUrl(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("https://github.com/");
}

/** The generated api-client has no response types for M1 routes, so they are checked here. */
export function parseConnection(value: unknown): GitHubConnection {
  if (
    !record(value) ||
    !oneOf(STATUSES, value["status"]) ||
    (value["accountLogin"] !== null && typeof value["accountLogin"] !== "string") ||
    (value["liveAccess"] !== null && !oneOf(LIVE_ACCESS, value["liveAccess"])) ||
    (value["grantedRepositoryCount"] !== null &&
      typeof value["grantedRepositoryCount"] !== "number") ||
    (value["manageUrl"] !== null && !githubUrl(value["manageUrl"])) ||
    typeof value["canManage"] !== "boolean"
  ) {
    throw new UnreadableResponseError("GitHub connection");
  }
  return {
    status: value["status"],
    accountLogin: value["accountLogin"],
    liveAccess: value["liveAccess"],
    grantedRepositoryCount: value["grantedRepositoryCount"],
    manageUrl: value["manageUrl"],
    canManage: value["canManage"],
  };
}

export function parseGitHubUrl(value: unknown): string {
  if (!record(value) || !githubUrl(value["githubUrl"])) {
    throw new UnreadableResponseError("GitHub connect");
  }
  return value["githubUrl"];
}

export type InstallationChoice = {
  readonly githubInstallationId: string;
  readonly accountLogin: string;
};
export type InstallOutcome =
  | { readonly kind: "connected" }
  | { readonly kind: "install-required"; readonly githubUrl: string }
  | { readonly kind: "choose"; readonly installations: readonly InstallationChoice[] };

export function parseInstallOutcome(value: unknown): InstallOutcome {
  if (record(value)) {
    if (value["outcome"] === "connected") return { kind: "connected" };
    if (value["outcome"] === "install_required") {
      return { kind: "install-required", githubUrl: parseGitHubUrl(value) };
    }
    if (value["outcome"] === "choose" && Array.isArray(value["installations"])) {
      const installations = (value["installations"] as unknown[]).map((item) => {
        if (
          !record(item) ||
          typeof item["githubInstallationId"] !== "string" ||
          typeof item["accountLogin"] !== "string"
        ) {
          throw new UnreadableResponseError("GitHub connect");
        }
        return {
          githubInstallationId: item["githubInstallationId"],
          accountLogin: item["accountLogin"],
        };
      });
      return { kind: "choose", installations };
    }
  }
  throw new UnreadableResponseError("GitHub connect");
}

export function parseConfigured(value: unknown): boolean {
  if (!record(value) || typeof value["configured"] !== "boolean") {
    throw new UnreadableResponseError("setup status");
  }
  return value["configured"];
}

export type SetupSession = { readonly state: string; readonly webhookProxyUrl: string | null };

export function parseSetupSession(value: unknown): SetupSession {
  if (!record(value) || typeof value["state"] !== "string") {
    throw new UnreadableResponseError("setup");
  }
  const proxy = value["webhookProxyUrl"];
  return { state: value["state"], webhookProxyUrl: typeof proxy === "string" ? proxy : null };
}

// --- Returning from GitHub -------------------------------------------------------------------

/** Query values GitHub adds when it sends the browser back to /setup. */
export type SetupQuery = {
  readonly code?: string;
  readonly state?: string;
  readonly installationId?: string;
  readonly setupAction?: string;
  /** Set when the user pressed Cancel on GitHub's authorize page. */
  readonly error?: string;
};

/** What this browser remembers while the user is on GitHub, so /setup knows the organization. */
export type PendingInstall = {
  readonly state: string;
  readonly orgId: string;
  readonly orgSlug: string;
  /** The account the user chose when GitHub listed several. The API checks it again. */
  readonly installationId?: string;
};

export const PENDING_INSTALL_KEY = "chainops.m1.pending-install";
export const PENDING_SETUP_KEY = "chainops.m1.pending-setup";

export function parsePendingInstall(text: string | null): PendingInstall | null {
  if (!text) return null;
  try {
    const value: unknown = JSON.parse(text);
    if (
      record(value) &&
      typeof value["state"] === "string" &&
      typeof value["orgId"] === "string" &&
      typeof value["orgSlug"] === "string"
    ) {
      const chosen = value["installationId"];
      return {
        state: value["state"],
        orgId: value["orgId"],
        orgSlug: value["orgSlug"],
        ...(typeof chosen === "string" ? { installationId: chosen } : {}),
      };
    }
  } catch {
    /* unreadable storage counts as nothing stored */
  }
  return null;
}

export type SetupIntent =
  | { readonly kind: "setup" }
  | { readonly kind: "finish-app"; readonly code: string; readonly state: string }
  | {
      readonly kind: "finish-install";
      readonly code: string;
      readonly state: string;
      readonly installationId?: string;
      readonly orgId: string;
      readonly orgSlug: string;
    }
  | {
      /** `requested`: a GitHub owner must approve first. `unmatched`: not started in this tab. */
      readonly kind: "install-stopped";
      readonly reason: "requested" | "cancelled" | "unmatched";
      readonly orgSlug: string | null;
    };

/**
 * /setup is the one return page for both GitHub flows. The organization comes from this browser's
 * memory only when the returned `state` is the one it started with; the API still checks the
 * session, the role and the single-use state (ADR-018 rules 1.1 and 1.2).
 */
export function readSetupIntent(
  query: SetupQuery,
  pending: PendingInstall | null,
  setupState: string | null,
): SetupIntent {
  const { code, state, setupAction } = query;
  const orgSlug = pending?.orgSlug ?? null;
  if (Object.values(query).every((value) => value === undefined)) return { kind: "setup" };
  if (setupAction === "request") return { kind: "install-stopped", reason: "requested", orgSlug };
  if (state && state === pending?.state) {
    if (query.error) return { kind: "install-stopped", reason: "cancelled", orgSlug };
    if (code) {
      const { orgId, orgSlug: slug } = pending;
      const installationId = query.installationId ?? pending.installationId;
      return {
        kind: "finish-install",
        code,
        state,
        orgId,
        orgSlug: slug,
        ...(installationId === undefined ? {} : { installationId }),
      };
    }
  }
  if (code && state && state === setupState) return { kind: "finish-app", code, state };
  return { kind: "install-stopped", reason: "unmatched", orgSlug };
}

// --- Creating the App (manifest flow, ADR-016 r6) ----------------------------------------------

function isLocal(url: URL): boolean {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

/** GitHub must reach the webhook URL, so a local install needs the tunnel (Local-Setup §3). */
export function webhookUrl(origin: string, proxyUrl: string | null): string | null {
  if (proxyUrl) return proxyUrl;
  return isLocal(new URL(origin)) ? null : `${origin}/api/v1/github/webhook`;
}

/**
 * ASSUMPTION: `public: false`, so the App installs only on the account that owns it, as the shared
 * test App does (Local-Setup §3.1). If one install must serve several GitHub accounts, change it,
 * and add a way to the install page: today it opens only when GitHub lists no installation.
 */
export function buildManifest(origin: string, hookUrl: string, suffix: string) {
  return {
    name: `ChainOps ${suffix}`,
    url: origin,
    hook_attributes: { url: hookUrl, active: true },
    redirect_url: `${origin}/setup`,
    callback_urls: [`${origin}/setup`],
    request_oauth_on_install: true,
    public: false,
    default_permissions: { contents: "read", metadata: "read" },
    default_events: ["push"],
  };
}

/** GitHub account names: letters, digits and single hyphens, at most 39 characters. */
export function validGitHubOrg(name: string): boolean {
  return /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(name);
}

export function manifestAction(githubOrg: string, state: string): string {
  const owner = githubOrg ? `organizations/${encodeURIComponent(githubOrg)}/` : "";
  return `https://github.com/${owner}settings/apps/new?state=${encodeURIComponent(state)}`;
}
