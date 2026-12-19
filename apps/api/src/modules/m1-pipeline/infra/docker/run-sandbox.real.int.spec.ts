// C-008 against the REAL runner image (Slither 0.11.6, ADR-015). Skipped unless
// CHAINOPS_REAL_RUNNER_IMAGE names a locally built runner image (docker/runner/README.md): the image is
// several GB and every `chainops-stage` call copies its 1.4 GB compiler cache, so CI's
// test-integration does not build it. This is the only test that shows the adapter and the real tool
// together; the unit spec (run-sandbox.service.spec.ts) uses a fake Docker client.
// The container is made by M1's own container-spec builder through the real socket proxy. The
// repository is the committed ChainVault fixture; nothing reads a platform environment file.
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";
import type { ProjectId } from "@chainops/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeTar } from "../../../../../test/support/m1/tar.js";
import { m1Ids } from "../../../../../test/support/stand-ins/m1/index.js";
import { RunContainerSandbox } from "../../application/run-sandbox.service.js";
import { repackSource } from "../../domain/source-tar.js";
import { StageLog } from "../../domain/stage-log.js";
import { stageExecSpec } from "./exec-spec.js";
import type { RunnerSettings } from "./container-spec.js";
import { RunDockerClient } from "./run-docker.client.js";

const image = process.env["CHAINOPS_REAL_RUNNER_IMAGE"];
const exec = promisify(execFile);
const docker = async (...args: string[]) =>
  (await exec("docker", args, { maxBuffer: 8 * 1024 * 1024 })).stdout.trim();
const FIXTURE = resolve("test/fixtures/chainvault");

async function fixtureEntries(directory = FIXTURE): Promise<{ path: string; content: Buffer }[]> {
  const out: { path: string; content: Buffer }[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.name.startsWith(".env") || entry.name === "node_modules") continue;
    if (entry.isDirectory()) out.push(...(await fixtureEntries(path)));
    else if (entry.isFile()) {
      out.push({
        path: relative(FIXTURE, path).split("\\").join("/"),
        content: await readFile(path),
      });
    }
  }
  return out;
}

describe.skipIf(!image)("RunSandbox on the real runner image", () => {
  const suffix = randomUUID();
  const proxyName = `chainops-proxy-sandbox-${suffix}`;
  const runId = m1Ids.run128;
  const projectId = randomUUID() as ProjectId;
  let directory: string;
  let client: RunDockerClient;
  let containerId: string;
  let sandbox: RunContainerSandbox;
  const log = new StageLog(1_000_000);

  // One `chainops-stage` call copies the compiler cache, so setup steps are combined.
  const inContainer = async (command: string) => {
    let output = "";
    const result = await client.exec(
      containerId,
      runId,
      stageExecSpec({ command, rootDirectory: ".", env: {} }),
      (text) => {
        output = (output + text).slice(-2000);
      },
      AbortSignal.timeout(300_000),
    );
    if (result !== 0) throw new Error(`exec failed (${result}): ${command}\n${output}`);
  };
  const scan = async (name: string) => {
    const result = await sandbox.runTool(
      "slither",
      { target: ".", jsonOutPath: name },
      { timeoutMs: 540_000 },
    );
    return result;
  };
  const detectors = async (name: string) => {
    const json = JSON.parse(new TextDecoder().decode(await sandbox.readWorkspaceFile(name))) as {
      results: { detectors: { impact: string }[] };
    };
    return json.results.detectors;
  };
  const code = async (run: () => Promise<unknown>) => {
    try {
      await run();
    } catch (error) {
      return (error as { code?: string }).code;
    }
    return undefined;
  };

  beforeAll(async () => {
    directory = await mkdtemp(resolve(tmpdir(), "chainops-sandbox-real-"));
    const emptyEnv = resolve(directory, "empty-env");
    await writeFile(emptyEnv, "");
    const config = JSON.parse(
      await docker(
        "compose",
        "--env-file",
        emptyEnv,
        "-f",
        resolve("../../infra/compose/compose.yaml"),
        "config",
        "--format",
        "json",
        "--no-env-resolution",
        "--no-interpolate",
      ),
    ) as { services: Record<string, { image: string; environment: Record<string, string> }> };
    const proxy = config.services["run-docker-proxy"]!;
    await docker("pull", proxy.image);
    const id = JSON.parse(await docker("image", "inspect", image!)) as Array<{ Id: string }>;
    const imageId = id[0]!.Id;
    const env = Object.entries(proxy.environment).flatMap(([k, v]) => ["-e", `${k}=${v}`]);
    await docker(
      "run",
      "-d",
      "--name",
      proxyName,
      "-p",
      "127.0.0.1::2375",
      "-v",
      "/var/run/docker.sock:/var/run/docker.sock:ro",
      ...env,
      proxy.image,
    );
    const endpoint = `http://${await docker("port", proxyName, "2375/tcp")}`;
    const settings: RunnerSettings = {
      installId: suffix,
      imageRepository: "chainops-runner/real",
      cpus: 2,
      memoryMb: 3072,
      pidsLimit: 512,
    };
    // Only the Image value is replaced (a local image id); every hardening field stays as built.
    const substituteImage: typeof fetch = (url, init) => {
      const href = url instanceof URL ? url.href : typeof url === "string" ? url : url.url;
      if (href.includes("/containers/create?") && typeof init?.body === "string") {
        const body = JSON.parse(init.body) as { Image: string };
        body.Image = imageId;
        return fetch(url, { ...init, body: JSON.stringify(body) });
      }
      return fetch(url, init);
    };
    client = new RunDockerClient(endpoint, settings, substituteImage);
    for (let attempt = 0; attempt < 40; attempt++) {
      try {
        if ((await fetch(`${endpoint}/v1.47/containers/json`)).ok) break;
      } catch {
        /* startup */
      }
      await new Promise((wait) => setTimeout(wait, 250));
    }
    containerId = await client.create({
      runId,
      imageDigest: imageId,
      deadline: Math.floor(Date.now() / 1000) + 3000,
    });
    await client.start(containerId, runId);
    const { tar } = repackSource(
      gzipSync(makeTar((await fixtureEntries()).map((e) => ({ ...e, path: `repo/${e.path}` })))),
      {
        maxTotalBytes: 50 * 1024 * 1024,
        maxFileBytes: 10 * 1024 * 1024,
        maxFiles: 2000,
      },
    );
    await client.putArchive(containerId, runId, tar, AbortSignal.timeout(60_000));
    // Build output for Slither (offline, from the image's compiler cache; ADR-015 r2.3).
    await inContainer(
      "ln -s /opt/chainops/hh3/node_modules node_modules && node_modules/.bin/hardhat compile --force",
    );
    sandbox = new RunContainerSandbox(
      { projectId, runId, containerId },
      ".",
      log,
      client,
      540_000,
      Date.now() + 3_600_000,
      { warn: () => undefined },
    );
  }, 900_000);

  afterAll(async () => {
    if (containerId) await client.remove(containerId, runId).catch(() => undefined);
    await docker("rm", "-f", proxyName).catch(() => undefined);
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  it("[C-008] reports the pinned Slither version", async () => {
    expect(await sandbox.toolVersions()).toEqual({ slither: "0.11.6" });
  }, 300_000);

  it("[C-008] scans the ChainVault fixture: exit 255 and the same 8 findings the golden test holds", async () => {
    const result = await scan(".chainops-slither-a.json");
    expect(result).toMatchObject({ exitCode: 255, timedOut: false });
    const found = await detectors(".chainops-slither-a.json");
    const byImpact = (impact: string) => found.filter((d) => d.impact === impact).length;
    expect([
      byImpact("High"),
      byImpact("Medium"),
      byImpact("Low"),
      byImpact("Informational"),
    ]).toEqual([1, 2, 1, 4]);
    expect(log.finish().text).toContain("result(s) found");
  }, 600_000);

  it("[D2] a repository slither.config.json, a foundry.toml and a planted output do not change the result", async () => {
    await inContainer(
      `printf '%s' '{"detectors_to_run":"naming-convention"}' > slither.config.json && printf '[profile.default]\\n' > foundry.toml && printf '%s' '{"success":true,"results":{"detectors":[]}}' > .chainops-forged.json`,
    );
    expect((await scan(".chainops-slither-b.json")).exitCode).toBe(255);
    expect(await detectors(".chainops-slither-b.json")).toHaveLength(8);
    // Slither fails when there is no build output; the file planted at the output path must be gone,
    // not returned as the result.
    await inContainer("rm -rf artifacts/build-info");
    const failed = await scan(".chainops-forged.json");
    expect(failed.exitCode).not.toBe(0);
    expect(failed.exitCode).not.toBe(255);
    expect(await code(() => sandbox.readWorkspaceFile(".chainops-forged.json"))).toBe(
      "PLATFORM_NOT_FOUND",
    );
  }, 900_000);

  it("[C-008] refuses a symlinked file and a symlinked folder, and an oversized file during retrieval", async () => {
    await inContainer(
      "ln -s /etc/passwd link.json && ln -s /etc linkdir && head -c 21000000 /dev/zero > big.json",
    );
    expect(await code(() => sandbox.readWorkspaceFile("link.json"))).toBe(
      "M1_SANDBOX_PATH_REJECTED",
    );
    expect(await code(() => sandbox.readWorkspaceFile("linkdir/passwd"))).toBe(
      "M1_SANDBOX_PATH_REJECTED",
    );
    expect(await code(() => sandbox.readWorkspaceFile("big.json"))).toBe(
      "M1_SANDBOX_FILE_TOO_LARGE",
    );
  }, 600_000);

  it("[T-23] a nested project next to a same-named root file is attributed to its own file", async () => {
    await inContainer(
      // The root keeps its own contracts/Escrow.sol. The nested project has a different file of the
      // same name (one extra line), built in place as Build does.
      'mkdir -p packages/c/contracts && sed "1i // nested copy" contracts/Escrow.sol > packages/c/contracts/Escrow.sol && cp hardhat.config.js package.json packages/c/ && ln -s /opt/chainops/hh3/node_modules packages/c/node_modules && cd packages/c && node_modules/.bin/hardhat compile --force',
    );
    const nested = new RunContainerSandbox(
      { projectId, runId, containerId },
      "packages/c",
      log,
      client,
      540_000,
      Date.now() + 3_600_000,
      { warn: () => undefined },
    );
    const result = await nested.runTool(
      "slither",
      { target: ".", jsonOutPath: ".chainops-slither-n.json" },
      { timeoutMs: 540_000 },
    );
    expect(result.exitCode).toBe(255);
    const json = JSON.parse(
      new TextDecoder().decode(await nested.readWorkspaceFile(".chainops-slither-n.json")),
    ) as {
      results: {
        detectors: {
          elements: {
            source_mapping?: {
              filename_absolute: string;
              filename_relative: string;
              lines: number[];
            };
          }[];
        }[];
        console?: unknown;
      };
    };
    // Only the nested project's one contract was analysed: 4 findings, not the root's 8.
    expect(json.results.detectors).toHaveLength(4);
    const mappings = json.results.detectors.flatMap((d) =>
      d.elements.flatMap((e) => (e.source_mapping ? [e.source_mapping] : [])),
    );
    expect([...new Set(mappings.map((m) => m.filename_absolute))]).toEqual([
      "/workspace/packages/c/contracts/Escrow.sol",
    ]);
    // Slither's relative name is project-relative; M4 uses the absolute path to place the file.
    expect([...new Set(mappings.map((m) => m.filename_relative))]).toEqual([
      "contracts/Escrow.sol",
    ]);
    // The nested copy has one extra line, so its findings start one line below the root file's.
    expect(Math.min(...mappings.map((m) => m.lines[0] ?? 0))).toBe(45);
    // D5: the console summary is present and names the contract count.
    expect(JSON.stringify(json.results.console)).toMatch(/analyzed \(1 contracts? with/);
  }, 900_000);

  it("[C-008] every method throws M1_SANDBOX_CLOSED after Cleanup", async () => {
    sandbox.close();
    expect(await code(() => scan("x.json"))).toBe("M1_SANDBOX_CLOSED");
    expect(await code(() => sandbox.readWorkspaceFile("x.json"))).toBe("M1_SANDBOX_CLOSED");
    expect(await code(() => sandbox.toolVersions())).toBe("M1_SANDBOX_CLOSED");
  });
});
