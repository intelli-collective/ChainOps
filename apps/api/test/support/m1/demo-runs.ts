// C-05 development fixtures only. No jobs, builds, governance or deployments run here.
import type { RunId, RunOutcome, StageStatus } from "@chainops/contracts";
import { and, eq, inArray, or } from "drizzle-orm";
import { isDeepStrictEqual } from "node:util";
import type { DemoSeedStep } from "../../../scripts/demo-seed/provision.js";
import { STAGE_ORDER } from "../../../src/modules/m1-pipeline/domain/run-status.js";
import { pipelineConfigs } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-configs.table.js";
import { pipelineRuns } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-runs.table.js";
import { pipelineStages } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-stages.table.js";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { fx } from "../fixtures/index.js";
import { m1Ids } from "../stand-ins/m1/ids.js";
import { run128Evidence, run128Summary } from "../stand-ins/m1/run-read.stand-in.js";
import { STAND_IN_CORRELATION_ID } from "../stand-ins/m5/call-context-factory.stand-in.js";

export const demoRunNumbers = [128, 129, 130, 131, 132, 133, 134, 135] as const;
export const demoRunId = (number: number) =>
  `${m1Ids.run128.slice(0, -4)}${String(number).padStart(4, "0")}` as RunId;
const projectId = fx.project.chainVault.id;
const config = {
  id: m1Ids.configV1,
  projectId,
  version: 1,
  rootDirectory: "./",
  nodeVersion: "24",
  installCommand: "npm ci",
  buildCommand: "npx hardhat compile",
  testCommand: "npx hardhat test",
  triggerBranch: "main",
  createdByUserId: fx.user.pm.id,
} as const;
const baseTime = new Date(run128Summary.createdAt).getTime();
const at = (seconds: number) => new Date(baseTime + seconds * 1000);
const outcomes: Record<number, RunOutcome> = {
  128: "passed",
  131: "policy_blocked",
  132: "compile_failed",
  133: "test_failed",
  134: "cancelled",
  135: "execution_error",
};

function fixture(number: number, phase = 0) {
  const live = number === 130;
  const queued = number === 129;
  const finished = !queued && (!live || phase === 3);
  const outcome = live ? (phase >= 2 ? ("passed" as const) : null) : (outcomes[number] ?? null);
  const statuses: StageStatus[] = queued
    ? ["pending", "pending", "pending", "pending", "pending", "pending"]
    : live
      ? phase === 0
        ? ["passed", "running", "pending", "pending", "pending", "pending"]
        : phase === 1
          ? ["passed", "passed", "running", "pending", "pending", "pending"]
          : ["passed", "passed", "passed", "passed", "passed", phase === 2 ? "running" : "passed"]
      : number === 128
        ? ["passed", "passed", "passed", "passed", "passed", "passed"]
        : number === 131
          ? ["passed", "passed", "passed", "passed", "failed", "passed"]
          : number === 132
            ? ["passed", "failed", "skipped", "skipped", "skipped", "passed"]
            : number === 133
              ? ["passed", "passed", "failed", "skipped", "skipped", "passed"]
              : number === 134
                ? ["passed", "cancelled", "skipped", "skipped", "skipped", "passed"]
                : ["failed", "skipped", "skipped", "skipped", "skipped", "passed"];
  const run = {
    id: demoRunId(number),
    projectId,
    runNumber: number,
    trigger: number === 128 ? run128Evidence.trigger : ("manual" as const),
    triggeredByUserId: number === 128 ? run128Evidence.triggeredByUserId : fx.user.developer.id,
    commitSha: queued ? null : run128Evidence.commitSha,
    branch: live ? "all" : queued ? "feature/demo-runs" : "main",
    configVersionId: config.id,
    rerunOfRunId: null,
    githubPusherLogin: null,
    cancelRequestedByUserId: null,
    cancelRequestedAt: null,
    status: queued ? ("queued" as const) : finished ? ("finished" as const) : ("running" as const),
    outcome,
    outcomeReason: null,
    testsPassed: outcome === "passed" ? run128Evidence.tests.passed : null,
    testsFailed: outcome === "test_failed" ? 1 : outcome === "passed" ? 0 : null,
    correlationId: STAND_IN_CORRELATION_ID,
    toolVersions: number === 128 ? run128Evidence.toolVersions : null,
    buildVariableNames: number === 128 ? [...run128Evidence.buildVariableNames] : [],
    createdAt: at(0),
    startedAt: queued ? null : at(number === 128 ? 0 : 1),
    outcomeAt: outcome === null ? null : at(12),
    finishedAt: finished ? (number === 128 ? new Date(run128Summary.finishedAt!) : at(14)) : null,
  };
  const stages = STAGE_ORDER.map((name, index) => {
    const status = statuses[index]!;
    const started = status !== "pending" && status !== "skipped";
    const ended = started && status !== "running";
    return {
      runId: run.id,
      projectId,
      name,
      position: index + 1,
      status,
      startedAt: started ? at(index === 5 ? 13 : index * 2 + 1) : null,
      finishedAt: ended ? at(index === 5 ? 14 : index * 2 + 2) : null,
      durationMs: ended ? 1000 : null,
      summary: `C-05 demo fixture: ${name} ${status}. No execution performed.`,
      logStorageKey: null,
      isLogTruncated: false,
    };
  });
  return { run, stages };
}

function matches(actual: object, expected: object) {
  return Object.entries(expected).every(([key, value]) =>
    isDeepStrictEqual((actual as Record<string, unknown>)[key], value),
  );
}

async function snapshot(tx: Tx) {
  const ids = demoRunNumbers.map(demoRunId);
  const configs = await tx
    .select()
    .from(pipelineConfigs)
    .where(
      or(
        eq(pipelineConfigs.id, config.id),
        and(eq(pipelineConfigs.projectId, projectId), eq(pipelineConfigs.version, 1)),
      ),
    );
  const runs = await tx
    .select()
    .from(pipelineRuns)
    .where(
      or(
        inArray(pipelineRuns.id, ids),
        and(
          eq(pipelineRuns.projectId, projectId),
          inArray(pipelineRuns.runNumber, [...demoRunNumbers]),
        ),
      ),
    );
  const stages = await tx.select().from(pipelineStages).where(inArray(pipelineStages.runId, ids));
  return { configs, runs, stages };
}

/**
 * #130 is seeded as Running with an old start time and no worker behind it, so a real worker's
 * sweeper ends it (#240). That is expected, not a conflict. Before phase 2 the sweeper writes
 * Execution error; in phase 2 it keeps the decided Passed. Only the end time is its own then.
 */
function isEndedBySweeper(stored: typeof pipelineRuns.$inferSelect): boolean {
  const { finishedAt, outcomeAt, outcomeReason } = stored;
  const ended = { status: "finished", finishedAt };
  const undecided = {
    ...fixture(130, 0).run,
    ...ended,
    outcome: "execution_error",
    outcomeAt,
    outcomeReason,
  };
  if (matches(stored, undecided)) return true;
  // Phase 3 has a fixed end time; its stages are still checked in full.
  const isPhase3 = isDeepStrictEqual(finishedAt, fixture(130, 3).run.finishedAt);
  return !isPhase3 && matches(stored, { ...fixture(130, 2).run, ...ended });
}

async function inspect(tx: Tx): Promise<"empty" | "complete" | "conflict"> {
  const { configs, runs, stages } = await snapshot(tx);
  if (configs.length === 0 && runs.length === 0 && stages.length === 0) return "empty";
  // #203's released seedRun128 is another recognized baseline. Preserve its evidence verbatim.
  if (
    configs.length === 1 &&
    matches(configs[0]!, config) &&
    runs.length === 1 &&
    stages.length === STAGE_ORDER.length &&
    matchesRelease(runs[0]!, stages)
  )
    return "empty";
  if (
    configs.length !== 1 ||
    !matches(configs[0]!, config) ||
    runs.length !== demoRunNumbers.length ||
    stages.length !== demoRunNumbers.length * STAGE_ORDER.length
  ) {
    return "conflict";
  }
  for (const number of demoRunNumbers) {
    const stored = runs.find((run) => run.id === demoRunId(number));
    const storedStages = stages.filter((stage) => stage.runId === demoRunId(number));
    if (number === 130 && stored && isEndedBySweeper(stored)) continue;
    const phases = number === 130 ? [0, 1, 2, 3] : [0];
    if (
      !stored ||
      !phases.some((phase) => {
        const expected = fixture(number, phase);
        return (
          (matches(stored, expected.run) &&
            expected.stages.every((stage) =>
              storedStages.some((actual) => matches(actual, stage)),
            )) ||
          (number === 128 && matchesRelease(stored, storedStages))
        );
      })
    )
      return "conflict";
  }
  return "complete";
}

export const demoRunsStep: DemoSeedStep = {
  inspect,
  async insert(tx) {
    const existing = await snapshot(tx);
    if (!existing.configs.length) await tx.insert(pipelineConfigs).values(config);
    for (const number of demoRunNumbers) {
      if (
        number === 128 &&
        existing.runs.length === 1 &&
        matchesRelease(existing.runs[0]!, existing.stages)
      )
        continue;
      const { run, stages } = fixture(number);
      await tx.insert(pipelineRuns).values(run);
      await tx.insert(pipelineStages).values(stages);
    }
  },
};

function matchesRelease(run: object, stages: readonly object[]) {
  const expected = fixture(128);
  return (
    matches(run, { ...expected.run, outcomeAt: expected.run.finishedAt }) &&
    stages.length === STAGE_ORDER.length &&
    expected.stages.every((stage) =>
      stages.some((actual) =>
        matches(actual, {
          ...stage,
          startedAt: null,
          finishedAt: null,
          durationMs: null,
          summary: null,
        }),
      ),
    )
  );
}

/** Move only the verified C-05 fixture #130 forward. Never reset a finished run. */
export function advanceDemoRunStep(): DemoSeedStep {
  let targetPhase: number | undefined;
  async function phase(tx: Tx) {
    const { runs, stages } = await snapshot(tx);
    const stored = runs.find((run) => run.id === demoRunId(130));
    return [0, 1, 2, 3].find((value) => {
      const expected = fixture(130, value);
      return (
        stored &&
        matches(stored, expected.run) &&
        expected.stages.every((stage) => stages.some((actual) => matches(actual, stage)))
      );
    });
  }
  return {
    async inspect(tx) {
      const stored = (await snapshot(tx)).runs.find((run) => run.id === demoRunId(130));
      if ((await inspect(tx)) !== "complete") return "conflict";
      if (stored && isEndedBySweeper(stored)) return "complete";
      const current = await phase(tx);
      if (targetPhase !== undefined) return current === targetPhase ? "complete" : "conflict";
      return current === 3 ? "complete" : "empty";
    },
    async insert(tx) {
      const current = await phase(tx);
      if (current === undefined || current >= 3) throw new Error("Invalid C-05 demo fixture.");
      targetPhase = current + 1;
      const { run, stages } = fixture(130, targetPhase);
      await tx
        .update(pipelineRuns)
        .set({
          status: run.status,
          outcome: run.outcome,
          testsPassed: run.testsPassed,
          testsFailed: run.testsFailed,
          outcomeAt: run.outcomeAt,
          finishedAt: run.finishedAt,
          updatedAt: new Date(),
        })
        .where(eq(pipelineRuns.id, run.id));
      for (const stage of stages) {
        await tx
          .update(pipelineStages)
          .set({
            status: stage.status,
            startedAt: stage.startedAt,
            finishedAt: stage.finishedAt,
            durationMs: stage.durationMs,
            summary: stage.summary,
            updatedAt: new Date(),
          })
          .where(and(eq(pipelineStages.runId, run.id), eq(pipelineStages.name, stage.name)));
      }
    },
  };
}
