// Policy result, comparison and search on the project scans reads (#538).
import { readFileSync } from "node:fs";
import type { INestApplication } from "@nestjs/common";
import type { CommitSha } from "@chainops/contracts";
import { desc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  seedApprovalFixtureRun,
  seedGovernanceRuns,
} from "../../../../test/support/m1/governance-runs.js";
import { approvalFixtureCookie } from "../../../../test/support/m5/approval-session.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { normalizeDetectors } from "../domain/finding-normalization.js";
import { finishSucceededScanInTx } from "../infra/scan-observations.repository.js";
import { policyEvaluations } from "../infra/tables/policy-evaluations.table.js";
import { policyVersions } from "../infra/tables/policy-versions.table.js";
import { securityScans } from "../infra/tables/security-scans.table.js";

const projectId = fx.project.chainVault.id;

function detectors() {
  const raw = JSON.parse(
    readFileSync(
      new URL("../../../../test/fixtures/slither/chainvault-slither-0.11.6.json", import.meta.url),
      "utf8",
    ),
  ) as { results: { detectors: unknown[] } };
  return raw.results.detectors;
}
const observe = (from: number, to: number) => {
  const observations = normalizeDetectors(detectors().slice(from, to));
  if (!observations) throw new Error("Expected the golden output to normalize");
  return observations;
};

type Item = {
  scanId: string;
  runNumber: number | null;
  branch: string;
  status: string;
  policy: { decision: string; policyVersion: number } | null;
  changes: { baselineScanId: string; added: number; persistent: number; fixed: number } | null;
};

describe("scan policy, comparison and search reads", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let db: DatabaseService;
  let cookie: string;
  let outsider: string;
  let base: string;
  // Scans by run number: 901 A, 902 B (re-evaluated), 903 failed, 904 D (no policy), 905 other branch,
  // 906 newest on main with a newer fingerprint version (no policy).
  const scan: Record<number, string> = {};
  let stageEvaluationId: string;
  let reevaluationId: string;
  let versionNumber: number;

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
    app = await createApi();
    db = app.get(DatabaseService);

    await db.withTransaction(seedGovernanceRuns);

    // Identities must differ for the expectations below to mean anything.
    const fingerprints = observe(0, 5).map((row) => row.fingerprint);
    expect(new Set(fingerprints).size).toBe(fingerprints.length);

    const plan = [
      { number: 901, branch: "main", observations: observe(0, 3), version: "0.11.6" },
      { number: 902, branch: "main", observations: observe(1, 5), version: "0.11.7" },
      { number: 903, branch: "main", observations: null, version: "0.11.7" },
      { number: 904, branch: "main", observations: observe(1, 5), version: "0.11.7" },
      {
        number: 905,
        branch: "feature/policy-panel",
        observations: observe(0, 2),
        version: "0.11.7",
      },
      {
        number: 906,
        branch: "main",
        observations: observe(1, 5).map((row) => ({ ...row, fingerprintVersion: 2 })),
        version: "0.11.7",
      },
    ] as const;
    const runIds: Record<number, string> = {};
    for (const [index, step] of plan.entries()) {
      const run = await db.withTransaction((tx) =>
        seedApprovalFixtureRun(tx, step.number, { branch: step.branch }),
      );
      runIds[step.number] = run.runId;
      const [row] = await db.db
        .insert(securityScans)
        .values({
          runId: run.runId,
          projectId,
          commitSha: String(index + 1).repeat(40) as CommitSha,
          branch: step.branch,
          startedAt: sql`now() - ${plan.length - index} * interval '1 hour'`,
        })
        .returning();
      if (!row) throw new Error("Expected a scan");
      if (step.observations) {
        await db.withTransaction((tx) =>
          finishSucceededScanInTx(tx, row, step.observations, step.version),
        );
      } else {
        await db.db
          .update(securityScans)
          .set({ status: "failed", failureReason: "timeout", finishedAt: sql`now()` })
          .where(eq(securityScans.id, row.id));
      }
      scan[step.number] = row.id;
    }

    const [latest] = await db.db
      .select()
      .from(policyVersions)
      .where(eq(policyVersions.projectId, projectId))
      .orderBy(desc(policyVersions.version))
      .limit(1);
    versionNumber = (latest?.version ?? 0) + 1;
    const [version] = await db.db
      .insert(policyVersions)
      .values({
        projectId,
        version: versionNumber,
        rules: {
          schemaVersion: 1,
          blockOnSeverities: ["high"],
          reviewOnSeverities: ["medium"],
          extraRules: [],
        },
        reevaluatePendingRequested: false,
        createdByUserId: fx.user.developer.id,
      })
      .returning();
    if (!version) throw new Error("Expected a policy version");
    const evaluate = async (
      number: number,
      decision: "allowed" | "review_required" | "blocked",
      reasons: string[],
      extra: { trigger?: "stage" | "reevaluation"; supersedes?: string } = {},
    ) => {
      const [row] = await db.db
        .insert(policyEvaluations)
        .values({
          runId: runIds[number] as never,
          projectId,
          policyVersionId: version.id,
          scanId: scan[number] as never,
          decision,
          reasons,
          trigger: extra.trigger ?? "stage",
          supersedesEvaluationId: (extra.supersedes ?? null) as never,
        })
        .returning();
      if (!row) throw new Error("Expected an evaluation");
      return row.id;
    };
    await evaluate(901, "blocked", ["1 high severity finding: the policy blocks high findings."]);
    stageEvaluationId = await evaluate(902, "allowed", []);
    reevaluationId = await evaluate(902, "review_required", ["Re-read after a policy change."], {
      trigger: "reevaluation",
      supersedes: stageEvaluationId,
    });
    await evaluate(903, "blocked", ["Slither did not finish."]);
    await evaluate(905, "allowed", []);

    [cookie, outsider] = await db.withTransaction(async (tx) => [
      await approvalFixtureCookie(app, tx, fx.user.developer.id),
      await approvalFixtureCookie(app, tx, fx.user.member.id),
    ]);
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1/projects/${projectId}/security/scans`;
  });
  afterAll(async () => {
    await app?.close();
    await database?.stop();
    vi.unstubAllEnvs();
  });

  const get = (path = "", session: string | undefined = cookie) =>
    fetch(`${base}${path}`, session ? { headers: { cookie: session } } : {});
  const list = async (query = "") => {
    const response = await get(`?limit=100${query}`);
    expect(response.status).toBe(200);
    return ((await response.json()) as { items: Item[] }).items;
  };
  const byRun = (items: Item[], number: number) => items.find((i) => i.runNumber === number);

  it("[AC-M4.3.F02-04] the list shows each run's current policy decision and version", async () => {
    const items = await list();
    expect(byRun(items, 901)?.policy).toMatchObject({
      decision: "blocked",
      policyVersion: versionNumber,
    });
    // The re-evaluation supersedes the stage result: it is the current one.
    expect(byRun(items, 902)?.policy?.decision).toBe("review_required");
    // No evaluation is "not evaluated", never "allowed".
    expect(byRun(items, 904)?.policy).toBeNull();
  });

  it("[#538] filters the list by current policy decision, including not evaluated", async () => {
    const runs = async (query: string) => (await list(query)).map((i) => i.runNumber).sort();
    expect(await runs("&policy=blocked")).toEqual([901, 903]);
    expect(await runs("&policy=review_required")).toEqual([902]);
    expect(await runs("&policy=allowed")).toEqual([905]);
    expect(await runs("&policy=not_evaluated")).toEqual([904, 906]);
    expect((await get("?policy=approved")).status).toBe(400);
  });

  it("[#538] counts the matching scans, not the page, when searching and filtering", async () => {
    const total = async (query: string) => {
      const response = await get(`?limit=1${query}`);
      expect(response.status).toBe(200);
      const page = (await response.json()) as { items: unknown[]; total: number };
      return { shown: page.items.length, total: page.total };
    };
    expect(await total("")).toEqual({ shown: 1, total: 6 });
    expect(await total("&policy=blocked")).toEqual({ shown: 1, total: 2 });
    expect(await total("&policy=not_evaluated")).toEqual({ shown: 1, total: 2 });
    expect(await total("&search=feature")).toEqual({ shown: 1, total: 1 });
    expect(await total("&search=main&policy=blocked")).toEqual({ shown: 1, total: 2 });
    expect(await total("&status=failed")).toEqual({ shown: 1, total: 1 });
    expect(await total("&search=%25")).toEqual({ shown: 0, total: 0 });
  });

  it("[#538] searches by branch and commit prefix, treating wildcards as plain text", async () => {
    const runs = async (query: string) => (await list(query)).map((i) => i.runNumber).sort();
    expect(await runs("&search=feature")).toEqual([905]);
    expect(await runs("&search=FEATURE")).toEqual([905]);
    expect(await runs(`&search=${"1".repeat(8)}`)).toEqual([901]);
    expect(await runs("&search=%25")).toEqual([]);
    expect(await runs("&search=_")).toEqual([]);
    expect((await get(`?search=${"x".repeat(101)}`)).status).toBe(400);
  });

  it("[#538] counts what changed against the previous succeeded scan of the branch", async () => {
    const items = await list();
    expect(byRun(items, 901)?.changes).toBeNull();
    expect(byRun(items, 902)?.changes).toEqual({
      baselineScanId: scan[901],
      added: 2,
      persistent: 2,
      fixed: 1,
    });
    // 903 failed: it is never a baseline and has no comparison of its own.
    expect(byRun(items, 903)?.changes).toBeNull();
    expect(byRun(items, 904)?.changes).toEqual({
      baselineScanId: scan[902],
      added: 0,
      persistent: 4,
      fixed: 0,
    });
    // The other branch has no earlier scan of its own.
    expect(byRun(items, 905)?.changes).toBeNull();
  });

  it("[#538] lists the new, still present and fixed findings with the scan each is read from", async () => {
    const response = await get(`/${scan[902]}/comparison`);
    expect(response.status).toBe(200);
    const { comparison } = (await response.json()) as {
      comparison: {
        comparable: true;
        caveats: string[];
        baseline: { scanId: string; runNumber: number };
        added: { scanId: string; title: string; fingerprint: string }[];
        persistent: { scanId: string }[];
        fixed: { scanId: string; file: string | null }[];
      };
    };
    expect(comparison.comparable).toBe(true);
    expect(comparison.baseline).toMatchObject({ scanId: scan[901], runNumber: 901 });
    expect(comparison.added).toHaveLength(2);
    expect(comparison.persistent).toHaveLength(2);
    expect(comparison.fixed).toHaveLength(1);
    expect(comparison.added.every((row) => row.scanId === scan[902])).toBe(true);
    // A fixed finding exists only in the baseline, so it is read from there.
    expect(comparison.fixed[0]?.scanId).toBe(scan[901]);
    expect(comparison.added[0]?.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    // The Slither version changed between the two scans: the reader is told.
    expect(comparison.caveats).toEqual(["slither_version_changed"]);
  });

  it("[AC-M4.2.F01-04] a failed scan is not compared and is never a baseline", async () => {
    const failed = (await (await get(`/${scan[903]}/comparison`)).json()) as {
      comparison: { comparable: boolean; reason: string };
    };
    expect(failed.comparison).toEqual({ comparable: false, reason: "scan_not_succeeded" });
    const next = (await (await get(`/${scan[904]}/comparison`)).json()) as {
      comparison: { comparable: boolean; baseline: { scanId: string }; caveats: string[] };
    };
    expect(next.comparison.baseline.scanId).toBe(scan[902]);
    expect(next.comparison.caveats).toEqual([]);
  });

  it("[#538] does not compare scans whose fingerprints were made by different versions", async () => {
    // Scan 906 is the newest on main and carries version 2 fingerprints; its baseline carries version 1.
    const body = await (await get(`/${scan[906]}/comparison`)).json();
    expect(body).toEqual({
      comparison: { comparable: false, reason: "fingerprint_version_changed" },
    });
    // The list agrees: no counts rather than counts that mix two identities.
    expect(byRun(await list(), 906)?.changes).toBeNull();
  });

  it("[#538] says there is nothing to compare when no earlier scan exists on the branch", async () => {
    for (const number of [901, 905]) {
      const body = await (await get(`/${scan[number]}/comparison`)).json();
      expect(body).toEqual({ comparison: { comparable: false, reason: "no_baseline" } });
    }
  });

  it("[AC-M4.3.F02-04] the policy panel keeps the version, rules, reasons, time and evidence", async () => {
    const response = await get(`/${scan[901]}/policy`);
    expect(response.status).toBe(200);
    const { policy } = (await response.json()) as {
      policy: {
        current: {
          decision: string;
          policyVersion: number;
          reasons: string[];
          evaluatedAt: string;
          rules: { kind: string; severity: string; count: number; triggered: boolean }[] | null;
        };
        earlier: unknown[];
        evidence: {
          scanId: string;
          commitSha: string;
          findingCounts: { high: number; medium: number };
        };
      };
    };
    expect(policy.current).toMatchObject({
      decision: "blocked",
      policyVersion: versionNumber,
      reasons: ["1 high severity finding: the policy blocks high findings."],
    });
    expect(Number.isNaN(Date.parse(policy.current.evaluatedAt))).toBe(false);
    // Each rule reports the scan's own count for its severity and whether it fired.
    const { high, medium } = policy.evidence.findingCounts;
    expect(policy.current.rules).toEqual([
      { kind: "block", severity: "high", count: high, triggered: high > 0 },
      { kind: "review", severity: "medium", count: medium, triggered: medium > 0 },
    ]);
    expect(policy.earlier).toEqual([]);
    expect(policy.evidence).toMatchObject({ scanId: scan[901] });
    expect(policy.evidence.commitSha).toMatch(/^[0-9a-f]{40}$/);
  });

  it("[AC-M4.3.F02-04] a re-evaluation is current and the superseded result stays in the history", async () => {
    const { policy } = (await (await get(`/${scan[902]}/policy`)).json()) as {
      policy: {
        current: { policyEvaluationId: string; supersedesEvaluationId: string | null };
        earlier: { policyEvaluationId: string; decision: string; trigger: string }[];
      };
    };
    expect(policy.current.policyEvaluationId).toBe(reevaluationId);
    expect(policy.current.supersedesEvaluationId).toBe(stageEvaluationId);
    expect(policy.earlier).toEqual([
      expect.objectContaining({
        policyEvaluationId: stageEvaluationId,
        decision: "allowed",
        trigger: "stage",
      }),
    ]);
  });

  it("[#538] a scan that did not succeed has a decision but no rule outcomes, and no evaluation is null", async () => {
    const failed = (await (await get(`/${scan[903]}/policy`)).json()) as {
      policy: { current: { decision: string; rules: unknown }; evidence: { scanStatus: string } };
    };
    expect(failed.policy.current.decision).toBe("blocked");
    expect(failed.policy.current.rules).toBeNull();
    expect(failed.policy.evidence.scanStatus).toBe("failed");
    expect(await (await get(`/${scan[904]}/policy`)).json()).toEqual({ policy: null });
  });

  it("[#538] applies the project scoping to the new routes", async () => {
    for (const path of [`/${scan[901]}/policy`, `/${scan[901]}/comparison`]) {
      expect((await get(path, "")).status).toBe(401);
      expect((await get(path, outsider)).status).toBe(404);
    }
    const missing = "01900000-0000-7000-8000-000000000000";
    expect((await get(`/${missing}/policy`)).status).toBe(404);
    expect((await get(`/${missing}/comparison`)).status).toBe(404);
  });

  it("[#538] a finding carries the fingerprint it is matched on", async () => {
    const page = (await (await get(`/${scan[901]}/findings`)).json()) as {
      items: { fingerprint: string }[];
    };
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items.every((row) => /^[0-9a-f]{64}$/.test(row.fingerprint))).toBe(true);
  });
});
