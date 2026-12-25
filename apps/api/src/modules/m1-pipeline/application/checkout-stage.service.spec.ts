import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { ProjectId, RunId } from "@chainops/contracts";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import { StageLog } from "../domain/stage-log.js";
import type { RunDockerClient } from "../infra/docker/run-docker.client.js";
import { SourceUnavailableError } from "../infra/github/source-archive.client.js";
import type { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import type { RunExecutionRepository } from "../infra/run-execution.repository.js";
import { CheckoutStageService } from "./checkout-stage.service.js";
import type { InstallationTokenService } from "./installation-token.service.js";

const TOKEN = "ghs_placeholder_checkout_token";
const SHA = "b".repeat(40);
const HEAD = "e".repeat(40);
const run = {
  projectId: "01900000-0000-7000-8000-000000000001" as ProjectId,
  runId: "01900000-0000-7000-8000-000000000002" as RunId,
  commitSha: SHA,
  branch: "main",
};

/** One file under GitHub's top folder. */
function tarball(): Buffer {
  const header = Buffer.alloc(512);
  header.write("top/a.sol");
  header.write("00000000001", 124);
  header.write("0", 156);
  header.fill(" ", 148, 156);
  const sum = header.reduce((total, byte) => total + byte, 0);
  header.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148);
  const data = Buffer.alloc(512);
  data.write("x");
  return gzipSync(Buffer.concat([header, data, Buffer.alloc(1024)]));
}

function setup({ digest = `sha256:${"c".repeat(64)}`, status = "connected" } = {}) {
  const tokens = {
    mintCheckoutToken: vi.fn(() => Promise.resolve({ token: TOKEN, expiresAt: "" })),
    revoke: vi.fn(() => Promise.resolve()),
  };
  const source = {
    resolveHead: vi.fn(() => Promise.resolve(HEAD)),
    download: vi.fn(() => Promise.resolve<Uint8Array>(tarball())),
  };
  const runs = { recordCommitInTx: vi.fn(() => Promise.resolve()) };
  const docker = {
    create: vi.fn(() => Promise.resolve("d".repeat(64))),
    start: vi.fn(() => Promise.resolve()),
    putArchive: vi.fn(() => Promise.resolve()),
    remove: vi.fn(() => Promise.resolve()),
  };
  const repositories = {
    findProjectSourceInTx: () =>
      Promise.resolve({
        repository: { fullName: "owner/repo", githubRepoId: 42n, status: "connected" },
        installationStatus: status,
        githubInstallationId: 9n,
      }),
  };
  const config = new ConfigService({
    CHAINOPS_RUNNER_IMAGE_DIGEST: digest === "" ? undefined : digest,
    CHAINOPS_RUN_SOURCE_ARCHIVE_MAX_MB: 100,
    CHAINOPS_STAGE_TIMEOUT_CHECKOUT_MINUTES: 2,
    CHAINOPS_RUN_TIMEOUT_MINUTES: 20,
  });
  const service = new CheckoutStageService(
    {
      withTransaction: (op: (tx: never) => unknown) => op({} as never),
    } as unknown as DatabaseService,
    repositories as unknown as GithubRepositoriesRepository,
    tokens as unknown as InstallationTokenService,
    source,
    docker as unknown as RunDockerClient,
    config,
    runs as unknown as RunExecutionRepository,
  );
  return { service, tokens, source, docker, runs };
}

describe("CheckoutStageService", () => {
  afterEach(() => vi.restoreAllMocks());

  it("[AC-M1.4.F01] puts the exact commit into a container and revokes the token", async () => {
    const { service, tokens, source, docker } = setup();
    const log = new StageLog(10_000);
    const result = await service.checkout(run, log);

    expect(result).toEqual({ status: "passed", containerId: "d".repeat(64) });
    expect(tokens.mintCheckoutToken).toHaveBeenCalledWith(9n, 42n);
    expect(source.download).toHaveBeenCalledWith(
      expect.objectContaining({ fullName: "owner/repo", commitSha: SHA, token: TOKEN }),
    );
    expect(tokens.revoke).toHaveBeenCalledWith(TOKEN);
    // Revoked before the container exists (ADR-015 rule 8.3).
    expect(tokens.revoke.mock.invocationCallOrder[0]).toBeLessThan(
      docker.create.mock.invocationCallOrder[0]!,
    );
    expect(docker.putArchive).toHaveBeenCalledOnce();
    expect(log.finish().text).toBe(`Checked out commit ${SHA}: 1 files.\n`);
  });

  it("[AC-M1.4.F01] a run with no commit takes the head of its branch and records it", async () => {
    const { service, source, runs } = setup();
    const log = new StageLog(10_000);
    const result = await service.checkout({ ...run, commitSha: "" }, log);

    expect(result.status).toBe("passed");
    expect(source.resolveHead).toHaveBeenCalledWith(
      expect.objectContaining({ fullName: "owner/repo", branch: "main", token: TOKEN }),
    );
    expect(runs.recordCommitInTx).toHaveBeenCalledWith(
      expect.anything(),
      { projectId: run.projectId, runId: run.runId },
      HEAD,
    );
    expect(source.download).toHaveBeenCalledWith(expect.objectContaining({ commitSha: HEAD }));
    expect(log.finish().text).toContain(`Checked out commit ${HEAD}`);
  });

  it("[AC-M1.4.F01] keeps the commit a run already has", async () => {
    const { service, source, runs } = setup();
    await service.checkout(run, new StageLog(10_000));
    expect(source.resolveHead).not.toHaveBeenCalled();
    expect(runs.recordCommitInTx).not.toHaveBeenCalled();
  });

  it("[AC-M1.4.F01] a deleted commit fails, revokes the token and creates no container", async () => {
    const { service, tokens, source, docker } = setup();
    source.download.mockRejectedValue(new SourceUnavailableError("not_found"));
    const result = await service.checkout(run, new StageLog(10_000));
    expect(result).toEqual({ status: "failed", summary: "Commit not found on GitHub" });
    expect(tokens.revoke).toHaveBeenCalledWith(TOKEN);
    expect(docker.create).not.toHaveBeenCalled();
  });

  it("[AC-M1.4.F01] says why an archive is refused", async () => {
    const { service, source, docker } = setup();
    source.download.mockResolvedValue(Buffer.from("<html>"));
    await expect(service.checkout(run, new StageLog(10_000))).resolves.toEqual({
      status: "failed",
      summary: "Source archive cannot be used: it cannot be read",
    });
    expect(docker.create).not.toHaveBeenCalled();
  });

  it("[AC-M1.4.F01] keeps the token out of the stage log and the logger", async () => {
    const written: unknown[] = [];
    for (const level of ["log", "warn", "error"] as const) {
      vi.spyOn(Logger.prototype, level).mockImplementation((...args) => void written.push(args));
    }
    const { service, tokens, docker } = setup();
    tokens.revoke.mockRejectedValue(new Error("revoke failed"));
    docker.putArchive.mockRejectedValue(new Error("upload failed"));
    const log = new StageLog(10_000);
    await service.checkout(run, log);
    log.writeLine(`echo ${TOKEN}`);
    expect(log.finish().text).not.toContain(TOKEN);
    expect(written.length).toBeGreaterThan(0);
    expect(JSON.stringify(written)).not.toContain(TOKEN);
  });

  it("[AC-M1.4.F01] returns the container to remove when the upload fails", async () => {
    const { service, docker } = setup();
    docker.putArchive.mockRejectedValue(new Error("upload failed"));
    const result = await service.checkout(run, new StageLog(10_000));
    expect(result).toEqual({
      status: "failed",
      summary: "Checkout failed",
      containerId: "d".repeat(64),
    });
  });

  it.each([
    ["the runner image is not set up", { digest: "" }, "Runner image is not set up"],
    ["GitHub is disconnected", { status: "disconnected" }, "Repository is not connected"],
  ])("[AC-M1.4.F01] mints no token when %s", async (_name, options, summary) => {
    const { service, tokens } = setup(options);
    await expect(service.checkout(run, new StageLog(10_000))).resolves.toEqual({
      status: "failed",
      summary,
    });
    expect(tokens.mintCheckoutToken).not.toHaveBeenCalled();
  });
});
