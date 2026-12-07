import { SCAN_FAILURE_REASON_VALUES } from "@chainops/contracts";
import { and, eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import {
  deleteGovernanceFixtureRun,
  seedGovernanceRuns,
} from "../../../../../test/support/m1/governance-runs.js";
import {
  expectEvidencePrivileges,
  expectPgError,
  missingId,
} from "../../../../../test/support/db/evidence-constraints.js";
import { securityScans } from "./security-scans.table.js";

const zeroCounts = { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 };

it("[AC-M4.1.F02-02] saves exact run evidence and enforces the run and project keys", () =>
  withRollbackTx(async (tx) => {
    const { next } = await seedGovernanceRuns(tx);
    const [saved] = await tx.insert(securityScans).values(next).returning();
    expect(saved).toMatchObject({
      ...next,
      status: "running",
      tool: "slither",
      toolVersion: null,
      failureReason: null,
      findingCounts: zeroCounts,
      finishedAt: null,
    });
    expect(
      await tx.select().from(securityScans).where(eq(securityScans.runId, next.runId)),
    ).toEqual([saved]);
    await expectPgError(
      tx,
      (sp) => sp.insert(securityScans).values(next),
      "23505",
      "security_scans_run_id_key",
    );
    await expectPgError(
      tx,
      (sp) =>
        sp.insert(securityScans).values({
          ...next,
          runId: sql`${missingId}`,
        }),
      "23503",
      "security_scans_run_id_fkey",
    );
    await expectPgError(
      tx,
      (sp) => deleteGovernanceFixtureRun(sp, next.runId),
      "23001",
      "security_scans_run_id_fkey",
    );
  }));

it("[R161-02] requires nonblank branch and tool version when present", () =>
  withRollbackTx(async (tx) => {
    const { first } = await seedGovernanceRuns(tx);
    for (const [field, constraint] of [
      ["branch", "security_scans_branch_check"],
      ["toolVersion", "security_scans_tool_version_check"],
    ] as const) {
      for (const blank of ["", " ", "\t\r\n\v\f", "\u0085\u00a0\u2003\u3000"]) {
        await expectPgError(
          tx,
          (sp) => sp.insert(securityScans).values({ ...first, [field]: blank }),
          "23514",
          constraint,
        );
      }
    }
    const [saved] = await tx
      .insert(securityScans)
      .values({ ...first, toolVersion: "slither 0.11.5" })
      .returning();
    expect(saved).toMatchObject({ branch: first.branch, toolVersion: "slither 0.11.5" });
  }));

it("[AC-M4.1.F02-03] distinguishes running, failed, and successful zero-count scans", () =>
  withRollbackTx(async (tx) => {
    const { first, next, other } = await seedGovernanceRuns(tx);
    await tx.insert(securityScans).values([first, next, other]);
    await tx
      .update(securityScans)
      .set({
        status: "succeeded",
        toolVersion: "0.11.5",
        finishedAt: sql`now()`,
        updatedAt: sql`now()`,
      })
      .where(and(eq(securityScans.runId, next.runId), eq(securityScans.status, "running")));
    await tx
      .update(securityScans)
      .set({
        status: "failed",
        failureReason: "timeout",
        finishedAt: sql`now()`,
        updatedAt: sql`now()`,
      })
      .where(and(eq(securityScans.runId, other.runId), eq(securityScans.status, "running")));
    const rows = await tx.select().from(securityScans);
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          runId: first.runId,
          status: "running",
          findingCounts: zeroCounts,
          failureReason: null,
          finishedAt: null,
        }),
        expect.objectContaining({
          runId: next.runId,
          status: "succeeded",
          findingCounts: zeroCounts,
          failureReason: null,
          toolVersion: "0.11.5",
        }),
        expect.objectContaining({
          runId: other.runId,
          status: "failed",
          findingCounts: zeroCounts,
          failureReason: "timeout",
          toolVersion: null,
        }),
      ]),
    );
    for (const run of [next, other]) {
      expect(rows.find(({ runId }) => runId === run.runId)?.finishedAt).toBeInstanceOf(Date);
      const where = eq(securityScans.runId, run.runId);
      expect(
        await tx
          .update(securityScans)
          .set({ updatedAt: sql`updated_at` })
          .where(where)
          .returning(),
      ).toHaveLength(1);
      await expectPgError(
        tx,
        (sp) => sp.update(securityScans).set({ toolVersion: "rewritten" }).where(where),
        "23514",
        "security_scans_terminal_immutable",
      );
    }
  }));

it("[SM-6] checks scan codes, binding, finish time, and failure reasons", () =>
  withRollbackTx(async (tx) => {
    const { first, next } = await seedGovernanceRuns(tx);
    for (const [label, values] of [
      ["project_id_fkey", { projectId: sql`${missingId}` }],
      ["commit_sha_check", { commitSha: sql`'incomplete'` }],
      ["tool_check", { tool: sql`'other'` }],
      ["status_check", { status: sql`'unknown'`, finishedAt: sql`now()` }],
      [
        "failure_reason_check",
        { status: sql`'failed'`, failureReason: sql`'unknown'`, finishedAt: sql`now()` },
      ],
      ["status_failure_reason_check", { failureReason: sql`'tool_error'` }],
      ["status_failure_reason_check", { status: sql`'failed'`, finishedAt: sql`now()` }],
      ["status_finished_at_check", { finishedAt: sql`now()` }],
      ["status_finished_at_check", { status: sql`'succeeded'` }],
      [
        "status_finished_at_check",
        { status: sql`'succeeded'`, finishedAt: sql`now() - interval '1 second'` },
      ],
      ["finding_counts_check", { findingCounts: { ...zeroCounts, high: 1 } }],
      [
        "finding_counts_check",
        {
          status: sql`'failed'`,
          failureReason: sql`'timeout'`,
          finishedAt: sql`now()`,
          findingCounts: { ...zeroCounts, high: 1 },
        },
      ],
    ] as const) {
      await expectPgError(
        tx,
        (sp) => sp.insert(securityScans).values({ ...first, ...values }),
        label.endsWith("_fkey") ? "23503" : "23514",
        `security_scans_${label}`,
      );
    }
    await tx.insert(securityScans).values(first);
    const where = eq(securityScans.runId, first.runId);
    for (const change of [
      { id: sql`uuidv7()` },
      { runId: next.runId },
      { projectId: sql`${missingId}` },
      { commitSha: sql`repeat('b', 40)` },
      { branch: "another" },
      { tool: sql`'other'` },
      { startedAt: sql`now() - interval '1 second'` },
      { createdAt: sql`now() - interval '1 second'` },
    ]) {
      await expectPgError(
        tx,
        (sp) => sp.update(securityScans).set(change).where(where),
        "23514",
        "security_scans_binding_immutable",
      );
    }
    for (const failureReason of SCAN_FAILURE_REASON_VALUES) {
      await expect(
        tx.transaction(async (sp) => {
          const [failed] = await sp
            .update(securityScans)
            .set({ status: "failed", failureReason, finishedAt: sql`now()` })
            .where(where)
            .returning();
          expect(failed?.failureReason).toBe(failureReason);
          sp.rollback();
        }),
      ).rejects.toThrow("Rollback");
    }
  }));

it("[C-009] stores only five safe integer counts", () =>
  withRollbackTx(async (tx) => {
    const { first } = await seedGovernanceRuns(tx);
    const succeeded = { ...first, status: "succeeded" as const, finishedAt: sql`now()` };
    for (const badCounts of [
      { high: 0 },
      { ...zeroCounts, extra: 0 },
      null,
      42,
      { ...zeroCounts, high: null },
      { ...zeroCounts, high: "1" },
      { ...zeroCounts, high: [1] },
      { ...zeroCounts, high: 0.5 },
      { ...zeroCounts, high: -1 },
      { ...zeroCounts, high: Number.MAX_SAFE_INTEGER + 1 },
    ]) {
      await expectPgError(
        tx,
        (sp) =>
          sp.insert(securityScans).values({
            ...succeeded,
            findingCounts: sql`${JSON.stringify(badCounts)}::jsonb`,
          }),
        "23514",
        "security_scans_finding_counts_check",
      );
    }
    const findingCounts = { ...zeroCounts, high: Number.MAX_SAFE_INTEGER, low: 1 };
    const [saved] = await tx
      .insert(securityScans)
      .values({ ...succeeded, findingCounts })
      .returning();
    expect(saved?.findingCounts).toEqual(findingCounts);
  }));

it("[DB-37] permits scan writes and bars app-role deletion and DDL", () =>
  withRollbackTx((tx) => expectEvidencePrivileges(tx, "security_scans")));
