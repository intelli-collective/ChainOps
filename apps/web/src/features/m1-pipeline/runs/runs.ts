import {
  type m1,
  type IsoUtcString,
  type StageName,
  type StageStatus,
  RUN_STATUS_VALUES,
  RUN_OUTCOME_VALUES,
  RUN_TRIGGER_VALUES,
  STAGE_NAME_VALUES,
  STAGE_STATUS_VALUES,
} from "@chainops/contracts";

export type RunSummary = m1.RunSummary;
// Mirrors the existing runs HTTP response; OpenAPI currently omits its response body schema.
export type RunStage = {
  readonly name: StageName;
  readonly position: number;
  readonly status: StageStatus;
  readonly startedAt: IsoUtcString | null;
  readonly finishedAt: IsoUtcString | null;
  readonly durationMs: number | null;
  readonly isLogTruncated: boolean;
  readonly summary: string | null;
};
export type RunDetail = RunSummary & {
  readonly stages: readonly RunStage[];
  readonly outcomeReason: string | null;
};
export type RunsPage = {
  readonly items: readonly RunSummary[];
  readonly nextCursor: string | null;
};

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const nullableString = (value: unknown) => value === null || typeof value === "string";
const timestamp = (value: unknown) =>
  typeof value === "string" && Number.isFinite(Date.parse(value));
const nullableTime = (value: unknown) => value === null || timestamp(value);
const duration = (value: unknown) =>
  value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
const member = (value: unknown, values: readonly string[]) =>
  typeof value === "string" && values.includes(value);

function summary(value: unknown): value is RunSummary & Record<string, unknown> {
  return (
    record(value) &&
    typeof value["runId"] === "string" &&
    typeof value["projectId"] === "string" &&
    Number.isSafeInteger(value["runNumber"]) &&
    Number(value["runNumber"]) > 0 &&
    member(value["status"], RUN_STATUS_VALUES) &&
    (value["outcome"] === null || member(value["outcome"], RUN_OUTCOME_VALUES)) &&
    typeof value["branch"] === "string" &&
    nullableString(value["commitSha"]) &&
    member(value["trigger"], RUN_TRIGGER_VALUES) &&
    nullableString(value["triggeredByUserId"]) &&
    timestamp(value["createdAt"]) &&
    nullableTime(value["finishedAt"]) &&
    duration(value["durationMs"])
  );
}
export function parseRunsPage(value: unknown): RunsPage {
  if (
    !record(value) ||
    !Array.isArray(value["items"]) ||
    !value["items"].every(summary) ||
    !nullableString(value["nextCursor"])
  ) {
    throw new Error("Unreadable runs response");
  }
  return value as RunsPage;
}
export function parseRunDetail(value: unknown): RunDetail {
  if (
    !summary(value) ||
    !nullableString(value["outcomeReason"]) ||
    !Array.isArray(value["stages"]) ||
    !value["stages"].every(
      (stage: unknown) =>
        record(stage) &&
        member(stage["name"], STAGE_NAME_VALUES) &&
        member(stage["status"], STAGE_STATUS_VALUES) &&
        Number.isSafeInteger(stage["position"]) &&
        nullableTime(stage["startedAt"]) &&
        nullableTime(stage["finishedAt"]) &&
        duration(stage["durationMs"]) &&
        typeof stage["isLogTruncated"] === "boolean" &&
        nullableString(stage["summary"]),
    )
  ) {
    throw new Error("Unreadable run response");
  }
  return {
    ...value,
    outcomeReason: value["outcomeReason"],
    stages: value["stages"] as RunStage[],
  };
}
export function parseStageLog(value: unknown): { text: string; truncated: boolean } {
  if (
    !record(value) ||
    typeof value["text"] !== "string" ||
    typeof value["truncated"] !== "boolean"
  ) {
    throw new Error("Unreadable log response");
  }
  return { text: value["text"], truncated: value["truncated"] };
}
export const isRunTerminal = (run: Pick<RunSummary, "status">) => run.status === "finished";
export function formatRunDuration(ms: number | null): string {
  if (ms === null) return "—";
  const seconds = Math.floor(ms / 1000);
  return seconds >= 60 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : `${seconds}s`;
}
// Reason codes from Shared-Enums SM-1. Any other reason is a stage summary and is shown as it is.
const outcomeReasonLabels = new Map([["worker_interrupted", "Worker interrupted"]]);
export const outcomeReasonLabel = (reason: string) => outcomeReasonLabels.get(reason) ?? reason;
export const stageLabels: Record<StageName, string> = {
  checkout: "Checkout",
  build: "Build",
  test: "Test",
  slither: "Slither",
  policy: "Policy",
  cleanup: "Cleanup",
};
