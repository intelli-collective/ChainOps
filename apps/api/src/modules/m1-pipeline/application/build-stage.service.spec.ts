import { ConfigService } from "@nestjs/config";
import type { ProjectId, RunId } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import { StageLog } from "../domain/stage-log.js";
import { ArchiveTooLargeError, type RunDockerClient } from "../infra/docker/run-docker.client.js";
import { BuildStageService } from "./build-stage.service.js";
import type { ArtifactIngestService } from "./artifact-ingest.service.js";
import type { StageCommandResult, StageCommandService } from "./stage-command.service.js";

const projectId = "p" as ProjectId;
const runId = "r" as RunId;
const run = { projectId, runId, containerId: "c".repeat(64) };
const settings = {
  rootDirectory: "./contracts-app",
  installCommand: "npm ci",
  buildCommand: "npx hardhat compile",
};

function setup(
  options: {
    results?: StageCommandResult[];
    archive?: Uint8Array | undefined | Error;
    ingest?: Awaited<ReturnType<ArtifactIngestService["ingestFromTar"]>>;
    settings?: typeof settings | undefined;
    detach?: Error;
  } = {},
) {
  const calls: string[] = [];
  const results = [...(options.results ?? ["succeeded", "succeeded"])];
  const docker = {
    attachBuildNetwork: vi.fn(() => (calls.push("attach"), Promise.resolve())),
    killProcesses: vi.fn(() => (calls.push("kill"), Promise.resolve())),
    detachNetworks: vi.fn(() => {
      calls.push("detach");
      return options.detach ? Promise.reject(options.detach) : Promise.resolve();
    }),
    getArchive: vi.fn<(...args: unknown[]) => Promise<Uint8Array | undefined>>(() => {
      calls.push("archive");
      return options.archive instanceof Error
        ? Promise.reject(options.archive)
        : Promise.resolve("archive" in options ? options.archive : new Uint8Array([1]));
    }),
  };
  const commands = {
    run: vi.fn((_t: unknown, command: { command: string }) => {
      calls.push(command.command);
      return Promise.resolve(results.shift() ?? "succeeded");
    }),
  };
  const ingest = {
    ingestFromTar: vi.fn(() => {
      calls.push("ingest");
      return Promise.resolve(
        options.ingest ?? { ok: true as const, artifacts: [1, 2] as never, reused: false },
      );
    }),
  };
  const findById = vi.fn<(...args: unknown[]) => Promise<typeof settings | undefined>>(() =>
    Promise.resolve("settings" in options ? options.settings : settings),
  );
  const service = new BuildStageService(
    { withTransaction: (fn: (tx: unknown) => unknown) => Promise.resolve(fn({})) } as never,
    { findByIdsInTx: () => Promise.resolve([{ configVersionId: "v7" }]) } as never,
    { findByIdInTx: findById } as never,
    commands as unknown as StageCommandService,
    docker as unknown as RunDockerClient,
    ingest as unknown as ArtifactIngestService,
    new ConfigService({
      CHAINOPS_STAGE_TIMEOUT_BUILD_MINUTES: 9,
      CHAINOPS_RUN_ARTIFACTS_MAX_MB: 50,
    }),
    { SAMPLE: "x" },
  );
  return { service, calls, docker, commands, ingest, findById };
}

const build = async (s: ReturnType<typeof setup>) => {
  const log = new StageLog(1_000_000);
  return { result: await s.service.build(run, log), text: log.finish().text };
};

describe("Build stage", () => {
  it("[ADR-015 r7.3] installs, compiles, cuts the network, then stores the artifacts", async () => {
    const s = setup();
    expect((await build(s)).result).toEqual({ status: "passed" });
    expect(s.calls).toEqual([
      "attach",
      "npm ci",
      "npx hardhat compile",
      "kill",
      "detach",
      "archive",
      "ingest",
    ]);
    expect(s.docker.getArchive).toHaveBeenCalledWith(
      run.containerId,
      runId,
      "/workspace/contracts-app/artifacts",
      100 * 1024 * 1024,
      expect.any(AbortSignal),
    );
  });

  it("[ADR-026 r4] runs the settings version the run was created with", async () => {
    const s = setup();
    await build(s);
    expect(s.findById).toHaveBeenCalledWith(expect.anything(), projectId, "v7");
    expect(s.commands.run).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ rootDirectory: "./contracts-app", env: { SAMPLE: "x" } }),
      expect.anything(),
      expect.any(AbortSignal),
    );
    const { result } = await build(setup({ settings: undefined }));
    expect(result).toMatchObject({ status: "failed", outcome: "execution_error" });
  });

  it("[ADR-026 r3.1] a failed install ends Compile failed and never compiles", async () => {
    const s = setup({ results: ["failed"] });
    const { result, text } = await build(s);
    expect(result).toEqual({
      status: "failed",
      summary: "Dependency install failed",
      outcome: "compile_failed",
    });
    expect(text).toContain("Dependency install failed");
    expect(s.calls).toEqual(["attach", "npm ci", "detach"]);
  });

  it("[#210] a compile error ends Compile failed with the network still cut", async () => {
    const s = setup({ results: ["succeeded", "failed"] });
    expect((await build(s)).result).toMatchObject({
      summary: "Compile failed",
      outcome: "compile_failed",
    });
    expect(s.calls).toEqual(["attach", "npm ci", "npx hardhat compile", "detach"]);
    expect(s.docker.getArchive).not.toHaveBeenCalled();
  });

  it("[ADR-015 r10] a timeout or a rejected compiler cache is an Execution error", async () => {
    for (const [result, summary] of [
      ["timed_out", "Build timed out"],
      ["cache_rejected", "Compiler cache check failed"],
    ] as const) {
      expect((await build(setup({ results: [result] }))).result).toEqual({
        status: "failed",
        summary,
        outcome: "execution_error",
      });
    }
  });

  it("[ADR-015 r7.3] when the network cannot be cut the run ends and nothing is stored", async () => {
    const s = setup({ detach: new Error("still attached") });
    await expect(build(s)).rejects.toThrow("still attached");
    expect(s.docker.getArchive).not.toHaveBeenCalled();
    expect(s.ingest.ingestFromTar).not.toHaveBeenCalled();
  });

  it("[ADR-015 r11] no artifacts, too much output or an unusable archive end the stage", async () => {
    expect((await build(setup({ archive: undefined }))).result).toMatchObject({
      summary: "Compile produced no artifacts",
      outcome: "compile_failed",
    });
    expect((await build(setup({ archive: new ArchiveTooLargeError() }))).result).toMatchObject({
      summary: "Build output is too large",
      outcome: "execution_error",
    });
    const unusable = setup({
      ingest: { ok: false, reason: "unsafe_archive", message: "contains /etc/passwd" },
    });
    const { result, text } = await build(unusable);
    expect(result).toMatchObject({
      summary: "Build output cannot be used: unsafe_archive",
      outcome: "execution_error",
    });
    expect(text).not.toContain("/etc/passwd");
  });
});
