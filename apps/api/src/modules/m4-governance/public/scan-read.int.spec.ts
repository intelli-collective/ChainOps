// C-016 contract suite: scan reads (ADR-027 rule 3.6, TST-11), against the real service and the
// stand-in, plus the run scan route.
import { readFileSync } from "node:fs";
import { m4, type RunId } from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  seedGovernanceRuns,
  setGovernanceFixtureArchived,
} from "../../../../test/support/m1/governance-runs.js";
import { approvalFixtureCookie } from "../../../../test/support/m5/approval-session.js";
import {
  cleanScanSummary,
  m4Runs,
  ScanReadServiceStandIn,
} from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ScanReadService } from "../application/scan-read.service.js";
import { normalizeDetectors } from "../domain/finding-normalization.js";
import { finishSucceededScanInTx } from "../infra/scan-observations.repository.js";
import { securityScans } from "../infra/tables/security-scans.table.js";

const ctx = userCtx(fx.user.developer.id);
const projectId = fx.project.chainVault.id;
const counts = { high: 1, medium: 2, low: 1, informational: 4, optimization: 0 };

function realObservations() {
  const raw = JSON.parse(
    readFileSync(
      new URL("../../../../test/fixtures/slither/chainvault-slither-0.11.6.json", import.meta.url),
      "utf8",
    ),
  ) as { results: { detectors: unknown[] } };
  const observations = normalizeDetectors(raw.results.detectors);
  if (!observations) throw new Error("Expected the golden output to normalize");
  return observations;
}

type Subject = { scans: m4.ScanReadService; scannedRunId: RunId };

const scanContract = defineContractSuite<Subject>("ScanReadService", (subject) => {
  it("[C-016] returns the scan summary of a scanned run", async () => {
    const { scans, scannedRunId } = subject();
    expect(await scans.getForRun(ctx, scannedRunId)).toMatchObject({
      runId: scannedRunId,
      status: "succeeded",
    });
  });

  it("[C-016] returns null for a run that never reached Slither", async () => {
    expect(await subject().scans.getForRun(ctx, m4Runs.unknown)).toBeNull();
  });
});

scanContract("stand-in", () => ({
  scans: new ScanReadServiceStandIn([cleanScanSummary(m4Runs.r128)]),
  scannedRunId: m4Runs.r128,
}));

describe("real scan reads", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let db: DatabaseService;
  let runs: Awaited<ReturnType<typeof seedGovernanceRuns>>;

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
    app = await createApi();
    db = app.get(DatabaseService);
    runs = await db.withTransaction(seedGovernanceRuns);
    // The first run holds the real ChainVault observations (counts must equal them).
    const real = realObservations();
    for (const [run, observations] of [
      [runs.first, real],
      [runs.other, []],
    ] as const) {
      const [scan] = await db.db
        .insert(securityScans)
        .values({
          runId: run.runId,
          projectId: run.projectId,
          commitSha: run.commitSha,
          branch: run.branch,
        })
        .returning();
      if (!scan) throw new Error("Expected a scan");
      await db.withTransaction((tx) => finishSucceededScanInTx(tx, scan, observations, "0.11.6"));
    }
    await app.listen(0, "127.0.0.1");
  });
  afterAll(async () => {
    await app?.close();
    await database?.stop();
    vi.unstubAllEnvs();
  });

  scanContract("real", () => ({
    scans: app.get(m4.SCAN_READ_SERVICE),
    scannedRunId: runs.first.runId,
  }));

  it("binds the real service and hides another project's scan", async () => {
    const scans = app.get<m4.ScanReadService>(m4.SCAN_READ_SERVICE);
    expect(scans).toBeInstanceOf(ScanReadService);
    expect(await scans.getForRun(ctx, runs.other.runId)).toBeNull();
    expect(await scans.getForRun(userCtx(fx.user.member.id), runs.first.runId)).toBeNull();
  });

  it("[AC-M4.1.F02-02] serves the counts of one run, only to who may view the project", async () => {
    const [cookie, outsider] = await db.withTransaction(async (tx) => [
      await approvalFixtureCookie(app, tx, fx.user.developer.id),
      await approvalFixtureCookie(app, tx, fx.user.member.id),
    ]);
    const base = `${await app.getUrl()}/api/v1/projects/${projectId}/runs`;
    const get = (runId: string, session?: string) =>
      fetch(`${base}/${runId}/scan`, session ? { headers: { cookie: session } } : {});

    const found = await get(runs.first.runId, cookie);
    expect(found.status).toBe(200);
    expect(await found.json()).toMatchObject({
      scan: { runId: runs.first.runId, status: "succeeded", findingCounts: counts },
    });
    // No scan yet: null, which is not the same as zero findings.
    expect(await (await get(runs.next.runId, cookie)).json()).toEqual({ scan: null });
    expect((await get(runs.other.runId, cookie)).status).toBe(404);
    expect((await get(runs.first.runId, outsider)).status).toBe(404);
    expect((await get(runs.first.runId)).status).toBe(401);

    await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, new Date()));
    expect((await get(runs.first.runId, cookie)).status).toBe(200);
  });

  it("[AC-M4.1.F02-02] pages the stored findings of a scan and hides them from others", async () => {
    const [cookie, outsider] = await db.withTransaction(async (tx) => [
      await approvalFixtureCookie(app, tx, fx.user.developer.id),
      await approvalFixtureCookie(app, tx, fx.user.member.id),
    ]);
    const base = `${await app.getUrl()}/api/v1/projects/${projectId}/runs`;
    const get = (runId: string, query = "", session?: string) =>
      fetch(
        `${base}/${runId}/scan/findings${query}`,
        session ? { headers: { cookie: session } } : {},
      );

    const page = (await (await get(runs.first.runId, "?limit=3", cookie)).json()) as {
      items: { ordinal: number; severity: string; file: string | null }[];
      nextCursor: string | null;
    };
    expect(page.items.map((item) => item.ordinal)).toEqual([1, 2, 3]);
    expect(page.nextCursor).toBe("3");
    const rest = (await (await get(runs.first.runId, "?cursor=3&limit=50", cookie)).json()) as {
      items: { ordinal: number; severity: string; file: string | null }[];
      nextCursor: string | null;
    };
    expect(rest.items.map((item) => item.ordinal)).toEqual([4, 5, 6, 7, 8]);
    expect(rest.nextCursor).toBeNull();
    const all = [...page.items, ...rest.items];
    const bySeverity = (severity: string) => all.filter((i) => i.severity === severity).length;
    expect([
      bySeverity("high"),
      bySeverity("medium"),
      bySeverity("low"),
      bySeverity("informational"),
    ]).toEqual([1, 2, 1, 4]);
    expect(all.every((item) => item.file === null || item.file.startsWith("hh3/contracts/"))).toBe(
      true,
    );
    // No scan, or a scan with zero findings, is an empty page; another project's run is a 404.
    expect(await (await get(runs.next.runId, "", cookie)).json()).toEqual({
      items: [],
      nextCursor: null,
    });
    expect((await get(runs.other.runId, "", cookie)).status).toBe(404);
    expect((await get(runs.first.runId, "", outsider)).status).toBe(404);
    expect((await get(runs.first.runId)).status).toBe(401);
    expect((await get(runs.first.runId, "?limit=0", cookie)).status).toBe(400);
    expect((await get(runs.first.runId, "?cursor=abc", cookie)).status).toBe(400);
  });

  it("[AC-M4.1.F02-02] archived projects keep their findings readable", async () => {
    const cookie = await db.withTransaction((tx) =>
      approvalFixtureCookie(app, tx, fx.user.developer.id),
    );
    const url = `${await app.getUrl()}/api/v1/projects/${projectId}/runs/${runs.first.runId}/scan/findings`;
    await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, new Date()));
    try {
      const response = await fetch(url, { headers: { cookie } });
      expect(response.status).toBe(200);
      expect(((await response.json()) as { items: unknown[] }).items).toHaveLength(8);
    } finally {
      await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, null));
    }
  });
});
