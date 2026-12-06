import {
  RUN_OUTCOME_VALUES,
  RUN_STATUS_VALUES,
  STAGE_STATUS_VALUES,
  type StageStatus,
} from "@chainops/contracts";
import { expect, it } from "vitest";
import { canTransitionRun, canTransitionStage, STAGE_ORDER } from "./run-status.js";

it("[AC-M1.4.F02] accepts only the legal run state and outcome transitions", () => {
  const outcomes = [null, ...RUN_OUTCOME_VALUES];
  const states = RUN_STATUS_VALUES.flatMap((status) =>
    outcomes.map((outcome) => ({ status, outcome })),
  );
  const allowed = new Set([
    "queued:null -> running:null",
    "queued:null -> finished:cancelled",
    ...RUN_OUTCOME_VALUES.flatMap((outcome) => [
      `running:null -> running:${outcome}`,
      `running:${outcome} -> finished:${outcome}`,
    ]),
  ]);
  for (const from of states) {
    for (const to of states) {
      const key = `${from.status}:${from.outcome} -> ${to.status}:${to.outcome}`;
      expect(canTransitionRun(from, to), key).toBe(allowed.has(key));
    }
  }
});

it("[AC-M1.4.F02] keeps the canonical six-stage order", () => {
  expect(STAGE_ORDER).toEqual(["checkout", "build", "test", "slither", "policy", "cleanup"]);
});

type Edge = `${StageStatus} -> ${StageStatus}`;
const stageCompletion = ["running -> passed", "running -> failed", "running -> cancelled"] as const;
const cleanupCompletion = ["running -> passed", "running -> failed"] as const;

it.each<{
  label: string;
  run: Parameters<typeof canTransitionStage>[0];
  normal: readonly Edge[];
  cleanup: readonly Edge[];
}>([
  {
    label: "queued cancellation",
    run: { status: "queued", outcome: null },
    normal: ["pending -> skipped"],
    cleanup: ["pending -> skipped"],
  },
  {
    label: "running before outcome",
    run: { status: "running", outcome: null },
    normal: ["pending -> running", ...stageCompletion],
    cleanup: [],
  },
  {
    label: "running after failure",
    run: { status: "running", outcome: "test_failed" },
    normal: ["pending -> skipped", ...stageCompletion],
    cleanup: ["pending -> running", ...cleanupCompletion],
  },
  {
    label: "running after success",
    run: { status: "running", outcome: "passed" },
    normal: stageCompletion,
    cleanup: ["pending -> running", ...cleanupCompletion],
  },
  {
    label: "finished run",
    run: { status: "finished", outcome: "passed" },
    normal: [],
    cleanup: [],
  },
])("[AC-M1.4.F02] checks all stage pairs during $label", ({ run, normal, cleanup }) => {
  for (const name of STAGE_ORDER) {
    const allowed = name === "cleanup" ? cleanup : normal;
    for (const from of STAGE_STATUS_VALUES) {
      for (const to of STAGE_STATUS_VALUES) {
        const edge = `${from} -> ${to}` as const;
        expect(canTransitionStage(run, name, from, to), `${name}: ${edge}`).toBe(
          allowed.includes(edge),
        );
      }
    }
  }
});
