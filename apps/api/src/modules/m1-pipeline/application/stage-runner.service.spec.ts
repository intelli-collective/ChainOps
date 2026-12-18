import type { CallContext, RunId, RunOutcome, StageName } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import { StageLog } from "../domain/stage-log.js";
import type { BuildStageService } from "./build-stage.service.js";
import type { CheckoutStageService } from "./checkout-stage.service.js";
import { StageRunnerService } from "./stage-runner.service.js";
import type { RunSandboxService } from "./run-sandbox.service.js";
import type { TestStageService } from "./test-stage.service.js";

const runId = "r" as RunId;
const ctx = {} as CallContext;

type Case = {
  readonly name: string;
  readonly build?: "passed" | "compile_failed";
  readonly test?: "passed" | "test_failed" | "execution_error";
  readonly policy?: "allowed" | "review_required" | "blocked";
  /** The outcome the first deciding stage sets; undefined while the run goes on. */
  readonly outcome: RunOutcome | undefined;
};

// ADR-026 rule 2 / Shared-Enums rule-2 table: the first failing stage decides the outcome.
const cases: readonly Case[] = [
  { name: "build fails", build: "compile_failed", outcome: "compile_failed" },
  { name: "test fails", test: "test_failed", outcome: "test_failed" },
  { name: "test hits a limit", test: "execution_error", outcome: "execution_error" },
  { name: "policy blocks", policy: "blocked", outcome: "policy_blocked" },
  { name: "policy allows", policy: "allowed", outcome: "passed" },
  { name: "policy needs review", policy: "review_required", outcome: "passed" },
];

function runner(
  c: Case,
  open: () => Promise<unknown> = () => Promise.resolve({ runId, close: () => undefined }),
  runSlither?: () => Promise<unknown>,
) {
  const build = {
    build: vi.fn(() =>
      Promise.resolve(
        c.build === "compile_failed"
          ? { status: "failed", summary: "Compile failed", outcome: "compile_failed" }
          : { status: "passed" },
      ),
    ),
  };
  const test = {
    test: vi.fn(() =>
      Promise.resolve(
        c.test === "test_failed" || c.test === "execution_error"
          ? { status: "failed", summary: "x", outcome: c.test }
          : { status: "passed" },
      ),
    ),
  };
  const stages = {
    runSlither: vi.fn(runSlither ?? (() => Promise.resolve({ status: "passed", scanId: "s" }))),
    evaluatePolicy: vi.fn(() =>
      Promise.resolve({
        ok: true,
        value: { decision: c.policy ?? "allowed", policyEvaluationId: "pe-1" },
      }),
    ),
  };
  const service = new StageRunnerService(
    {
      getEvidence: () => Promise.resolve({ ok: true, value: { projectId: "p", commitSha: "c" } }),
    } as never,
    stages as never,
    {
      checkout: () => Promise.resolve({ status: "passed", containerId: "d".repeat(64) }),
      remove: () => Promise.resolve(true),
    } as unknown as CheckoutStageService,
    build as unknown as BuildStageService,
    test as unknown as TestStageService,
    { open } as unknown as RunSandboxService,
  );
  return service.forRun(ctx, runId);
}

/** Runs stages in order, as the worker does, until one sets the outcome. */
async function outcomeOf(c: Case): Promise<RunOutcome | undefined> {
  const stages = runner(c);
  const order: StageName[] = ["checkout", "build", "test", "slither", "policy"];
  for (const name of order) {
    const result = await stages.run(name, new StageLog(10_000));
    if (result.outcome !== undefined) return result.outcome;
  }
  return undefined;
}

describe("stage to run outcome", () => {
  it("[ADR-022 r3.1] the Policy stage passes on its evaluation id for the approval handoff", async () => {
    const stages = runner({ name: "policy", policy: "allowed", outcome: "passed" });
    await stages.run("checkout", new StageLog(10_000));
    await stages.run("slither", new StageLog(10_000));
    expect(await stages.run("policy", new StageLog(10_000))).toMatchObject({
      policyEvaluationId: "pe-1",
    });
  });

  it.each(cases)("[AC-M1.4.F01] $name → $outcome", async (c) => {
    expect(await outcomeOf(c)).toBe(c.outcome);
  });
});

describe("Slither stage sandbox (C-008)", () => {
  const policy: Case = { name: "x", outcome: undefined };

  it("[C-008] hands M4 an open sandbox and closes it when the stage ends", async () => {
    const close = vi.fn();
    const sandbox = { runId, close };
    const stages = runner(
      policy,
      () => Promise.resolve(sandbox),
      () => {
        expect(close).not.toHaveBeenCalled();
        return Promise.resolve({ status: "passed", scanId: "s" });
      },
    );
    await stages.run("checkout", new StageLog(10_000));
    expect(await stages.run("slither", new StageLog(10_000))).toMatchObject({ status: "passed" });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("[C-008] closes the sandbox when M4 throws", async () => {
    const close = vi.fn();
    const stages = runner(
      policy,
      () => Promise.resolve({ runId, close }),
      () => Promise.reject(new Error("docker down")),
    );
    await stages.run("checkout", new StageLog(10_000));
    await expect(stages.run("slither", new StageLog(10_000))).rejects.toThrow("docker down");
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("[C-008] fails the stage, without calling M4, when there is no run container", async () => {
    const open = vi.fn();
    const stages = runner(policy, open);
    expect(await stages.run("slither", new StageLog(10_000))).toMatchObject({
      status: "failed",
      outcome: "execution_error",
    });
    expect(open).not.toHaveBeenCalled();
  });

  it("[C-008] fails the stage when the run's pipeline settings are gone", async () => {
    const stages = runner(policy, () => Promise.resolve(undefined));
    await stages.run("checkout", new StageLog(10_000));
    expect(await stages.run("slither", new StageLog(10_000))).toMatchObject({ status: "failed" });
  });
});
