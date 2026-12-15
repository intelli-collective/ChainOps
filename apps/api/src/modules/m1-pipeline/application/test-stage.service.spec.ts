import { ConfigService } from "@nestjs/config";
import type { ProjectId, RunId } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import { StageLog } from "../domain/stage-log.js";
import type { RunDockerClient } from "../infra/docker/run-docker.client.js";
import type { StageCommandResult, StageCommandService } from "./stage-command.service.js";
import { TestStageService } from "./test-stage.service.js";

const projectId = "p" as ProjectId;
const runId = "r" as RunId;
const run = { projectId, runId, containerId: "c".repeat(64) };
const settings = { rootDirectory: "./contracts-app", testCommand: "npx hardhat test" };

function setup(
  options: { result?: StageCommandResult; settings?: typeof settings | undefined } = {},
) {
  const commands = { run: vi.fn(() => Promise.resolve(options.result ?? "succeeded")) };
  const docker = { killProcesses: vi.fn(() => Promise.resolve()) };
  const findById = vi.fn<(...args: unknown[]) => Promise<typeof settings | undefined>>(() =>
    Promise.resolve("settings" in options ? options.settings : settings),
  );
  const service = new TestStageService(
    { withTransaction: (fn: (tx: unknown) => unknown) => Promise.resolve(fn({})) } as never,
    { findByIdsInTx: () => Promise.resolve([{ configVersionId: "v7" }]) } as never,
    { findByIdInTx: findById } as never,
    commands as unknown as StageCommandService,
    docker as unknown as RunDockerClient,
    new ConfigService({ CHAINOPS_STAGE_TIMEOUT_TEST_MINUTES: 9 }),
  );
  return { service, commands, docker, findById };
}

const test = async (s: ReturnType<typeof setup>) => {
  const log = new StageLog(1_000_000);
  return { result: await s.service.test(run, log), text: log.finish().text };
};

describe("Test stage", () => {
  it("[ADR-026 r5] passing tests pass the stage, run with the settings version of the run", async () => {
    const s = setup();
    expect((await test(s)).result).toEqual({ status: "passed" });
    expect(s.findById).toHaveBeenCalledWith(expect.anything(), projectId, "v7");
    expect(s.commands.run).toHaveBeenCalledWith(
      { containerId: run.containerId, runId },
      { command: "npx hardhat test", rootDirectory: "./contracts-app", env: {} },
      expect.anything(),
      expect.any(AbortSignal),
    );
  });

  it("[#224] a failing test ends Test failed", async () => {
    const { result, text } = await test(setup({ result: "failed" }));
    expect(result).toEqual({ status: "failed", summary: "Tests failed", outcome: "test_failed" });
    expect(text).toContain("Tests failed");
  });

  it("[ADR-015 r10] a test past the time limit is killed and ends Execution error", async () => {
    const s = setup({ result: "timed_out" });
    const { result, text } = await test(s);
    expect(result).toEqual({
      status: "failed",
      summary: "Test timed out",
      outcome: "execution_error",
    });
    expect(text).toContain("Test timed out");
    expect(s.docker.killProcesses).toHaveBeenCalledWith(run.containerId, runId);
  });

  it("[ADR-015 r10] a failed kill after a timeout does not hide the outcome", async () => {
    const s = setup({ result: "timed_out" });
    s.docker.killProcesses.mockRejectedValueOnce(new Error("gone"));
    expect((await test(s)).result).toMatchObject({ outcome: "execution_error" });
  });

  it("[ADR-015 r2.5] a rejected compiler cache is an Execution error", async () => {
    expect((await test(setup({ result: "cache_rejected" }))).result).toMatchObject({
      outcome: "execution_error",
    });
  });

  it("[ADR-026 r4] missing settings end Execution error without running anything", async () => {
    const s = setup({ settings: undefined });
    expect((await test(s)).result).toMatchObject({ outcome: "execution_error" });
    expect(s.commands.run).not.toHaveBeenCalled();
  });
});
