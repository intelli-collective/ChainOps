// @provider platform (lead, packages/contracts)
// @consumers tests only
/// <reference types="node" />
// AC-T-P-006-01: every interface and type of contracts.d.ts §5–§16 is declared exactly once, in the
// folder of its provider module. AC-T-P-006-02: one DI token (Symbol) per facade, in the provider folder.
// contracts.d.ts is read at test time, so a later edit on either side fails here until both agree.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, expectTypeOf, it } from "vitest";
import type { AuditAction } from "./common/enums.js";
import type { NotificationDataByType, RecipientHints } from "./jobs/notifications.js";
import * as contracts from "./index.js";

const dts = readFileSync(
  new URL("../../../docs/predev/04-Contracts/contracts.d.ts", import.meta.url),
  "utf8",
);

type Folder = "m1" | "m2" | "m3" | "m4" | "m5";
const FOLDERS: readonly Folder[] = ["m1", "m2", "m3", "m4", "m5"];

/** Provider folder per contracts.d.ts section (section headers name the provider). */
const SECTION_PROVIDER: Readonly<Record<number, Folder | "by-name">> = {
  5: "m5",
  6: "m5",
  7: "m5",
  8: "m1",
  9: "m1",
  10: "m1",
  11: "m1",
  12: "m4",
  13: "m2",
  14: "m3",
  15: "by-name",
  16: "m5",
};

/** §15 mixes providers: each module owns its dashboard provider type; M5 owns the composition. */
const SECTION_15_PROVIDER: Readonly<Record<string, Folder>> = {
  PipelineDashboardProvider: "m1",
  GovernanceDashboardProvider: "m4",
  DeploymentDashboardProvider: "m2",
  MonitoringDashboardProvider: "m3",
};

/** §5–§16 names already ported by T-P-005 (#82) into `common/` or `jobs/`; only these may live there. */
const PORTED_BY_82: ReadonlySet<string> = new Set([
  "AuditAction",
  "AuditResourceType",
  "NotificationType",
  "NotificationDataByType",
  "RecipientHints",
  "JobEnvelope",
  "ExecuteRunPayload",
  "CancelRunPayload",
  "CancelRunsForArchivePayload",
  "SweepOrphanContainersPayload",
  "GenerateWalletPayload",
  "ProcessGitHubEventPayload",
  "SubmitDeploymentPayload",
  "ConfirmDeploymentPayload",
  "SyncRegistryPayload",
  "ReconcileDeploymentPayload",
  "CheckLocalResetPayload",
  "InitWatcherPayload",
  "StartWatcherPayload",
  "BackfillSubscriptionPayload",
  "StopWatcherPayload",
  "RecoverWatchersPayload",
  "PauseWatchersForArchivePayload",
  "ResumeWatchersForRestorePayload",
  "DeliverNotificationPayload",
  "SendEmailPayload",
  "CleanupPayload",
  "QueuePayloads",
  "QueueName",
  "DeadLetterQueueName",
  "ModulePrefix",
]);

/** Names of `export interface|type` per section of contracts.d.ts §5–§16. */
function dtsNamesBySection(): Map<string, number> {
  const names = new Map<string, number>();
  let section = 0;
  for (const line of dts.split("\n")) {
    const header = /^\/\/ (\d+)\. /.exec(line);
    if (header) section = Number(header[1]);
    const decl = /^export (?:interface|type) (\w+)/.exec(line);
    if (decl?.[1] && section >= 5 && section <= 16) names.set(decl[1], section);
  }
  return names;
}

const srcDir = new URL("./", import.meta.url);
const sourceFiles = readdirSync(srcDir, { recursive: true })
  .map(String)
  .filter((f) => f.endsWith(".ts") && !f.endsWith(".spec.ts"));

/** Every `export interface|type Name` declared in src (re-exports are not declarations). */
function declarations(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const file of sourceFiles) {
    const text = readFileSync(new URL(file, srcDir), "utf8");
    for (const m of text.matchAll(/^export (?:interface|type) (\w+)/gm)) {
      const name = m[1] ?? "";
      found.set(name, [...(found.get(name) ?? []), file]);
    }
  }
  return found;
}

describe("module facade interfaces", () => {
  const expected = dtsNamesBySection();
  const declared = declarations();

  it("[AC-T-P-006-01] contracts.d.ts §5–§16 has the names this test expects", () => {
    expect(expected.size).toBeGreaterThan(100);
    expect(expected.get("PermissionService")).toBe(5);
    expect(expected.get("MembershipCommands")).toBe(16);
  });

  it.each([...expected.keys()])("[AC-T-P-006-01] %s is declared exactly once", (name) => {
    expect(declared.get(name) ?? []).toHaveLength(1);
  });

  it.each([...expected.entries()])(
    "[AC-T-P-006-01] %s (§%i) lives in its provider folder",
    (name, section) => {
      const [file = ""] = declared.get(name) ?? [];
      const folder = file.split("/")[0];
      const rule = SECTION_PROVIDER[section];
      const provider = rule === "by-name" ? (SECTION_15_PROVIDER[name] ?? "m5") : rule;
      // `common/` and `jobs/` hold only the names ported by T-P-005 (#82) that payloads and enums need.
      const allowed = PORTED_BY_82.has(name) ? ["common", "jobs"] : [provider];
      expect(allowed).toContain(folder);
    },
  );

  it("[AC-T-P-006-01] no implementation: provider folders hold only types and tokens", () => {
    for (const file of sourceFiles.filter((f) => FOLDERS.some((d) => f.startsWith(`${d}/`)))) {
      const text = readFileSync(new URL(file, srcDir), "utf8");
      expect(text, file).not.toMatch(/^export (?:async )?function /m);
      expect(text, file).not.toMatch(/^export (?:abstract )?class /m);
      for (const m of text.matchAll(/^export const (\w+)/gm)) {
        expect(m[1], file).toMatch(/^[A-Z0-9_]+$/);
        expect(file, m[1]).toMatch(/\/tokens\.ts$/);
      }
    }
  });

  it("[AC-T-P-006-01] AuditDetailsByAction keys equal the AuditAction list", () => {
    expectTypeOf<keyof contracts.m5.AuditDetailsByAction>().toEqualTypeOf<AuditAction>();
  });

  it("[AC-T-P-006-01] m5 re-exports the notification types from jobs/ (not redefined)", () => {
    expectTypeOf<contracts.m5.NotificationDataByType>().toEqualTypeOf<NotificationDataByType>();
    expectTypeOf<contracts.m5.RecipientHints>().toEqualTypeOf<RecipientHints>();
  });
});

/** DI token names from contracts.d.ts §18. */
const tokenNames = [...dts.matchAll(/^export declare const (\w+): unique symbol;/gm)].map(
  (m) => m[1] ?? "",
);

/** §18 tokens that are NOT in this package: SIGNER is exported only from
 *  `@chainops/m1/signer-internal` (contracts.d.ts §18, ADR-017 rule 1.2). */
const INTERNAL_TOKENS: readonly string[] = ["SIGNER"];
const publicTokenNames = tokenNames.filter((n) => !INTERNAL_TOKENS.includes(n));

/** Provider of each token = the `@provider` of the facade it injects (Contract-Catalogue). */
const TOKEN_PROVIDER: Readonly<Record<string, Folder>> = {
  PERMISSION_SERVICE: "m5",
  PROJECT_LIFECYCLE_SERVICE: "m5",
  MEMBERS_DIRECTORY: "m5",
  CALL_CONTEXT_FACTORY: "m5",
  AUDIT_SERVICE: "m5",
  NOTIFICATION_SERVICE: "m5",
  PROJECT_LIFECYCLE_COMMANDS: "m5",
  MEMBERSHIP_COMMANDS: "m5",
  IDEMPOTENCY_STORE: "m5",
  QUEUE_SERVICE: "m1",
  RUN_READ_SERVICE: "m1",
  ARTIFACT_READ_SERVICE: "m1",
  ENVIRONMENT_READ_SERVICE: "m1",
  RPC_CLIENT_FACTORY: "m1",
  GITHUB_STATUS_SERVICE: "m1",
  PROJECT_SETUP_SERVICE: "m1",
  PIPELINE_LIFECYCLE_HOOKS: "m1",
  PIPELINE_DASHBOARD: "m1",
  STAGE_SERVICE: "m4",
  GOVERNANCE_SERVICE: "m4",
  APPROVAL_SERVICE: "m4",
  DEPLOYMENT_GATE: "m4",
  POLICY_SERVICE: "m4",
  SCAN_READ_SERVICE: "m4",
  GOVERNANCE_DASHBOARD: "m4",
  DEPLOYMENT_ATTEMPT_PORT: "m2",
  DEPLOYMENT_LIFECYCLE_HOOKS: "m2",
  REGISTRY_READ_SERVICE: "m2",
  DEPLOYMENT_DASHBOARD: "m2",
  WATCHER_READ_SERVICE: "m3",
  MONITORING_MEMBER_HOOKS: "m3",
  MONITORING_DASHBOARD: "m3",
};

describe("DI tokens", () => {
  it("[AC-T-P-006-02] the provider map covers exactly the §18 tokens", () => {
    expect(tokenNames).toHaveLength(33);
    expect(Object.keys(TOKEN_PROVIDER).sort()).toEqual([...publicTokenNames].sort());
  });

  it.each(INTERNAL_TOKENS)(
    "[AC-T-P-006-02] %s is not exported by any provider folder (ADR-017 rule 1.2)",
    (name) => {
      for (const f of FOLDERS) expect(name in contracts[f], f).toBe(false);
    },
  );

  it.each(publicTokenNames)(
    "[AC-T-P-006-02] %s is a symbol exported only by its provider folder",
    (name) => {
      const owners = FOLDERS.filter((f) => name in contracts[f]);
      expect(owners).toEqual([TOKEN_PROVIDER[name]]);
      const token: unknown = (contracts[owners[0] ?? "m1"] as Record<string, unknown>)[name];
      expect(typeof token).toBe("symbol");
      expect(Symbol.keyFor(token as symbol)).toBe(`chainops.${TOKEN_PROVIDER[name]}.${name}`);
    },
  );

  it("[AC-T-P-006-02] tokens are not on the package root", () => {
    for (const name of tokenNames) expect(name in contracts).toBe(false);
  });
});
