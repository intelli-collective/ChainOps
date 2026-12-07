// C-007 contract suite: run reads (ADR-026 rule 13.3, TST-11), against the real service
// (T-M1-022) and the stand-in.
import { type m1, type ProjectId, STAGE_STATUS_VALUES } from "@chainops/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRun128 } from "../../../../test/support/m1/runs.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { m1Ids, RunReadServiceStandIn } from "../../../../test/support/stand-ins/m1/index.js";
import { PermissionStandIn, userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { RunReadServiceImpl } from "../application/run-read.service.js";
import { RunsRepository } from "../infra/runs.repository.js";

type RunReadService = m1.RunReadService;

const ctx = userCtx(fx.user.developer.id);
/** A project with no runs (same UUIDv7 layout as the fixtures). */
const otherProjectId = "019ae000-0000-7000-8000-000000000399" as ProjectId;

const runReadContract = defineContractSuite<RunReadService>("RunReadService", (runs) => {
  it("[C-007] returns the evidence of a finished run", async () => {
    const result = await runs().getEvidence(ctx, m1Ids.run128);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({ runId: m1Ids.run128, runNumber: 128, branch: "main" });
    expect(STAGE_STATUS_VALUES).toContain(result.value.build.status);
  });

  it("[C-007] evidence carries build variable names only, never values", async () => {
    const result = await runs().getEvidence(ctx, m1Ids.run128);
    if (!result.ok) throw new Error("expected evidence");
    for (const name of result.value.buildVariableNames) expect(name).not.toContain("=");
  });

  it("[C-007] a run not in scope is not found", async () => {
    const result = await runs().getEvidence(ctx, m1Ids.unknownRun);
    expect(result).toMatchObject({ ok: false, error: { code: "PLATFORM_NOT_FOUND" } });
  });

  it("[C-007] batched summaries omit runs not in scope", async () => {
    const summaries = await runs().getRunSummaries(ctx, [m1Ids.run128, m1Ids.unknownRun]);
    expect([...summaries.keys()]).toEqual([m1Ids.run128]);
    expect(summaries.get(m1Ids.run128)).toMatchObject({ status: "finished", outcome: "passed" });
  });
});

runReadContract("stand-in", () => new RunReadServiceStandIn());

describe("RunReadService (real, own database)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let db: DatabaseService | undefined;
  let service: RunReadServiceImpl | undefined;

  beforeAll(async () => {
    // A private database: the seed is committed and must not reach other suites (#353).
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    db = new DatabaseService("api");
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedRun128(tx);
    });
    // The facade checks scope only; permissions are the calling module's job (C-007).
    service = new RunReadServiceImpl(db, new RunsRepository(), new PermissionStandIn());
  });

  afterAll(async () => {
    try {
      await db?.onApplicationShutdown();
    } finally {
      await database?.stop();
    }
  });

  runReadContract("real", () => {
    if (!service) throw new Error("database not ready");
    return service;
  });

  it("[C-007] a context for another project sees no runs", async () => {
    if (!service) throw new Error("database not ready");
    const other = userCtx(fx.user.developer.id, otherProjectId);
    expect(await service.getEvidence(other, m1Ids.run128)).toMatchObject({ ok: false });
    expect((await service.getRunSummaries(other, [m1Ids.run128])).size).toBe(0);
  });
});
