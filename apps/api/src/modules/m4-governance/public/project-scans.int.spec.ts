// C-016 contract suite: scan reads (ADR-027 rule 3.6, TST-11), against the real service and the
// stand-in, plus the run scan route.
import { readFileSync } from "node:fs";

import type { INestApplication } from "@nestjs/common";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  seedGovernanceRuns,
  setGovernanceFixtureArchived,
} from "../../../../test/support/m1/governance-runs.js";
import { approvalFixtureCookie } from "../../../../test/support/m5/approval-session.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { normalizeDetectors } from "../domain/finding-normalization.js";
import { finishSucceededScanInTx } from "../infra/scan-observations.repository.js";
import { securityScans } from "../infra/tables/security-scans.table.js";

const projectId = fx.project.chainVault.id;
type Item = { ordinal: number; severity: string };
type Page = { items: Item[]; nextCursor: string | null };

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

describe("project scans routes", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let db: DatabaseService;
  let runs: Awaited<ReturnType<typeof seedGovernanceRuns>>;
  let scanIds: { full: string; clean: string; other: string };
  let cookie: string;
  let outsider: string;
  let base: string;

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
    app = await createApi();
    db = app.get(DatabaseService);
    runs = await db.withTransaction(seedGovernanceRuns);
    const ids: string[] = [];
    const twinStart = sql`'2026-01-01 00:00:00.123456+00'::timestamptz`;
    for (const [run, observations, twin] of [
      [runs.first, realObservations(), true],
      [runs.next, [], true],
      [runs.other, [], false],
    ] as const) {
      const [scan] = await db.db
        .insert(securityScans)
        .values({
          runId: run.runId,
          projectId: run.projectId,
          commitSha: run.commitSha,
          branch: run.branch,
          ...(twin ? { startedAt: twinStart } : {}),
        })
        .returning();
      if (!scan) throw new Error("Expected a scan");
      await db.withTransaction((tx) => finishSucceededScanInTx(tx, scan, observations, "0.11.6"));
      ids.push(scan.id);
    }
    scanIds = { full: ids[0] as string, clean: ids[1] as string, other: ids[2] as string };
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

  it("[AC-M4.1.F02-02] lists this project's scans with their run facts, newest first", async () => {
    const response = await get();
    expect(response.status).toBe(200);
    const { items, nextCursor } = (await response.json()) as {
      items: { scanId: string; runNumber: number | null; branch: string }[];
      nextCursor: string | null;
    };
    expect(items.map((item) => item.scanId).sort()).toEqual([scanIds.full, scanIds.clean].sort());
    expect(items.every((item) => typeof item.branch === "string")).toBe(true);
    expect(nextCursor).toBeNull();
  });

  it("[AC-M4.1.F02-02] pages the list without repeats and filters by status", async () => {
    const first = (await (await get("?limit=1")).json()) as {
      items: { scanId: string }[];
      nextCursor: string | null;
      total: number;
    };
    expect(first.items).toHaveLength(1);
    // The total counts every matching scan, not just the page, so the footer can say "of N".
    expect(first.total).toBe(2);
    expect(first.nextCursor).not.toBeNull();
    const second = (await (
      await get(`?limit=1&cursor=${encodeURIComponent(first.nextCursor as string)}`)
    ).json()) as { items: { scanId: string }[]; nextCursor: string | null };
    expect(second.items).toHaveLength(1);
    expect(second.items[0]?.scanId).not.toBe(first.items[0]?.scanId);
    expect(second.nextCursor).toBeNull();
    const failed = (await (await get("?status=failed")).json()) as Page & { total: number };
    expect(failed.items).toEqual([]);
    expect(failed.total).toBe(0);
    expect((await get("?status=nope")).status).toBe(400);
    expect((await get("?cursor=abc")).status).toBe(400);
  });

  it("[AC-M4.1.F02-02] scans that share a started_at to the microsecond are paged without loss", async () => {
    // The two scans of this project are inserted with one microsecond-precision
    // started_at. The cursor must keep the microseconds, or a page boundary skips the twin row.
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const query: string = `?limit=1${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
      const page = (await (await get(query)).json()) as {
        items: { scanId: string }[];
        nextCursor: string | null;
      };
      seen.push(...page.items.map((item) => item.scanId));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen.sort()).toEqual([scanIds.full, scanIds.clean].sort());
  });

  it("[AC-M4.1.F02-02] project scoping: another project's scan and an outsider are not found", async () => {
    expect((await get(`/${scanIds.other}`)).status).toBe(404);
    expect((await get(`/${scanIds.other}/findings`)).status).toBe(404);
    expect((await get(`/${scanIds.full}`, outsider)).status).toBe(404);
    expect((await get("", outsider)).status).toBe(404);
    expect((await get(`/${scanIds.full}/findings/1`, outsider)).status).toBe(404);
    expect((await get(`/${scanIds.full}`, "")).status).toBe(401);
    expect((await get(`/not-a-uuid`)).status).toBe(400);
  });

  it("[AC-M4.1.F02-01] reads a scan, filters its findings by severity and opens one finding", async () => {
    const detail = (await (await get(`/${scanIds.full}`)).json()) as {
      scan: { findingCounts: Record<string, number>; status: string };
    };
    expect(detail.scan.status).toBe("succeeded");
    expect(detail.scan.findingCounts).toMatchObject({ high: 1, medium: 2, low: 1 });

    const mediums = (await (await get(`/${scanIds.full}/findings?severity=medium`)).json()) as Page;
    expect(mediums.items).toHaveLength(2);
    expect(mediums.items.every((item) => item.severity === "medium")).toBe(true);
    expect((await get(`/${scanIds.full}/findings?severity=nope`)).status).toBe(400);

    const ordinal = (mediums.items[0] as Item).ordinal;
    const opened = (await (await get(`/${scanIds.full}/findings/${ordinal}`)).json()) as {
      scan: { scanId: string };
      finding: { ordinal: number; severity: string; title: string; file: string | null };
    };
    expect(opened.scan.scanId).toBe(scanIds.full);
    expect(opened.finding).toMatchObject({ ordinal, severity: "medium" });
    expect((await get(`/${scanIds.full}/findings/9999`)).status).toBe(404);
    expect((await get(`/${scanIds.full}/findings/0x`)).status).toBe(400);
    expect((await get(`/${scanIds.full}/findings/99999999999`)).status).toBe(404);
    expect((await get(`/${scanIds.full}/findings/0`)).status).toBe(404);
    expect((await get(`/${scanIds.full}/findings?cursor=99999999999`)).status).toBe(400);
  });

  it("[AC-#222] returns the finding's state and history on main, newest first", async () => {
    type Tracking = {
      presence: string;
      firstSeen: { scanId: string };
      fixedIn: { scanId: string; runNumber: number | null } | null;
      history: { event: string; scanId: string }[];
    };
    const { tracking } = (await (await get(`/${scanIds.full}/findings/1`)).json()) as {
      tracking: Tracking | null;
    };
    // The later clean scan of this project no longer reports it.
    expect(tracking?.presence).toBe("fixed");
    expect(tracking?.firstSeen.scanId).toBe(scanIds.full);
    expect(tracking?.fixedIn?.scanId).toBe(scanIds.clean);
    expect(typeof tracking?.fixedIn?.runNumber).toBe("number");
    expect(tracking?.history.map((entry) => [entry.event, entry.scanId])).toEqual([
      ["fixed", scanIds.clean],
      ["first_seen", scanIds.full],
    ]);
  });

  it("[AC-M4.1.F02-03] a scan with no findings is an empty page, not an error", async () => {
    expect(await (await get(`/${scanIds.clean}/findings`)).json()).toEqual({
      items: [],
      nextCursor: null,
    });
  });

  it("[#220] archived projects keep their scans readable", async () => {
    await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, new Date()));
    try {
      expect((await get(`/${scanIds.full}`)).status).toBe(200);
      expect((await get(`/${scanIds.full}/findings`)).status).toBe(200);
    } finally {
      await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, null));
    }
  });
});
