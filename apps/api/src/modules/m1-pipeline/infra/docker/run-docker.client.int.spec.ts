// Real Docker + the exact proxy image/ACLs from Compose. Runs automatically in test-integration.
// No untrusted repository is executed and no platform environment file is read.
import { execFile } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { gzipSync } from "node:zlib";
import type { ProjectId, RunId } from "@chainops/contracts";
import { ConfigService } from "@nestjs/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { m1Ids } from "../../../../../test/support/stand-ins/m1/ids.js";
import { BuildStageService } from "../../application/build-stage.service.js";
import { TestStageService } from "../../application/test-stage.service.js";
import { StageCommandService } from "../../application/stage-command.service.js";
import { repackSource } from "../../domain/source-tar.js";
import { StageLog } from "../../domain/stage-log.js";
import { readTarFiles, ArtifactTarError } from "../../domain/artifact-tar.js";
import { containerSpec, type RunnerSettings } from "./container-spec.js";
import { ArchiveTooLargeError, RunDockerClient } from "./run-docker.client.js";

const exec = promisify(execFile);
const docker = async (...args: string[]) =>
  (await exec("docker", args, { maxBuffer: 4 * 1024 * 1024 })).stdout.trim();
type ComposeService = {
  image: string;
  environment: Record<string, string>;
  networks: Record<string, unknown>;
  ports?: unknown[];
};

describe("Docker runner control plane", () => {
  const suffix = randomUUID();
  const proxyName = `chainops-proxy-test-${suffix}`;
  const imageTag = `chainops-runner-control-test:${suffix}`;
  let directory: string;
  let endpoint: string;
  let settings: RunnerSettings;
  let client: RunDockerClient;
  let id: string | undefined;
  let foreignId: string | undefined;
  let workspace: string | undefined;
  let config: {
    services: Record<string, ComposeService>;
    networks: Record<string, { internal?: boolean }>;
  };
  const run = {
    runId: m1Ids.run128,
    imageDigest: "",
    deadline: Math.floor(Date.now() / 1000) + 300,
  };

  beforeAll(async () => {
    directory = await mkdtemp(resolve(tmpdir(), "chainops-runner-control-"));
    const emptyEnv = resolve(directory, "empty-env");
    await writeFile(emptyEnv, "");
    config = JSON.parse(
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
    ) as typeof config;
    const proxy = config.services["run-docker-proxy"]!;
    await docker("pull", proxy.image);
    // Build/pull is done by the CI operator, never through the worker's proxy.
    await docker("build", "-t", imageTag, resolve("test/fixtures/runner-control"));
    const image = JSON.parse(await docker("image", "inspect", imageTag)) as Array<{ Id: string }>;
    settings = {
      installId: suffix,
      imageRepository: "chainops-runner-control-test/fixture",
      cpus: 0.5,
      memoryMb: 128,
      pidsLimit: 64,
    };
    run.imageDigest = image[0]!.Id;
    // Docker accepts the local image ID as an immutable reference; the transport test substitutes
    // only that Image value, retaining every production hardening/identity field.
    const fixtureFetch: typeof fetch = (url, init) => {
      const href = url instanceof URL ? url.href : typeof url === "string" ? url : url.url;
      if (href.includes("/containers/create?") && typeof init?.body === "string") {
        const body = JSON.parse(init.body) as { Image: string };
        body.Image = image[0]!.Id;
        return fetch(url, { ...init, body: JSON.stringify(body) });
      }
      return fetch(url, init);
    };
    const env = Object.entries(proxy.environment).flatMap(([key, value]) => [
      "-e",
      `${key}=${value}`,
    ]);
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
    const published = await docker("port", proxyName, "2375/tcp");
    endpoint = `http://${published}`;
    client = new RunDockerClient(endpoint, settings, fixtureFetch);
    // Wait for the allowed containers endpoint; PING is deliberately disabled.
    for (let attempt = 0; attempt < 40; attempt++) {
      try {
        if ((await fetch(`${endpoint}/v1.47/containers/json`)).ok) return;
      } catch {
        /* startup */
      }
      await new Promise((resolveWait) => setTimeout(resolveWait, 250));
    }
    throw new Error("Test socket proxy did not become ready");
  }, 180_000);

  afterAll(async () => {
    // Exact test-created resources only, even if the tested cleanup failed.
    for (const resource of [id, foreignId, proxyName])
      if (resource) await docker("rm", "-f", resource).catch(() => undefined);
    if (workspace) await docker("volume", "rm", workspace).catch(() => undefined);
    await docker("image", "rm", imageTag).catch(() => undefined);
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  it("[AC-T-M1-014] Compose isolates the proxy from every service except the worker", () => {
    expect(config.services["run-docker-proxy"]!.ports ?? []).toEqual([]);
    expect(config.networks["runner-control"]!.internal).toBe(true);
    expect(
      Object.entries(config.services)
        .filter(([, service]) => "runner-control" in service.networks)
        .map(([name]) => name)
        .sort(),
    ).toEqual(["run-docker-proxy", "worker"]);
  });

  it("[AC-T-M1-014] Engine enforces runner flags, read-only root, labels and cleanup through the proxy", async () => {
    workspace = containerSpec(settings, run).workspace;
    id = await client.create(run);
    await client.start(id, run.runId);
    const inspected = (await fetch(`${endpoint}/v1.47/containers/${id}/json`).then((response) =>
      response.json(),
    )) as {
      Config: { User: string; Labels: Record<string, string> };
      HostConfig: Record<string, unknown>;
      State: { Running: boolean };
      Mounts: Array<{ Type: string; Destination: string; Source: string }>;
    };
    expect(inspected.Config.User).toBe("runner");
    expect(inspected.Config.Labels).toEqual(containerSpec(settings, run).body.Labels);
    expect(inspected.HostConfig).toMatchObject({
      Privileged: false,
      ReadonlyRootfs: true,
      CapDrop: ["ALL"],
      SecurityOpt: ["no-new-privileges:true"],
      NanoCpus: 500000000,
      Memory: 134217728,
      MemorySwap: 134217728,
      PidsLimit: 64,
      NetworkMode: "none",
    });
    expect(inspected.State.Running).toBe(true);
    expect(inspected.Mounts.every((mount) => mount.Type !== "bind")).toBe(true);
    const identity = await docker("exec", id, "id", "-u");
    expect(identity).toBe("10001");
    await expect(docker("exec", id, "touch", "/forbidden-root-write")).rejects.toThrow();
    await docker(
      "exec",
      id,
      "touch",
      "/workspace/writable",
      "/tmp/writable",
      "/home/runner/writable",
    );
    // The source upload passes the proxy, lands in the volume and belongs to the runner.
    const content = "contract A {}";
    const header = Buffer.alloc(512);
    header.write("top/contracts/A.sol");
    header.write(content.length.toString(8).padStart(11, "0"), 124);
    header.write("0", 156);
    header.fill(" ", 148, 156);
    header.write(
      `${header
        .reduce((total, byte) => total + byte, 0)
        .toString(8)
        .padStart(6, "0")}\0 `,
      148,
    );
    const data = Buffer.alloc(512);
    data.write(content);
    const { tar } = repackSource(gzipSync(Buffer.concat([header, data, Buffer.alloc(1024)])), {
      maxTotalBytes: 4096,
      maxFileBytes: 4096,
      maxFiles: 10,
    });
    await client.putArchive(id, run.runId, tar, AbortSignal.timeout(10_000));
    expect(await docker("exec", id, "cat", "/workspace/contracts/A.sol")).toBe(content);
    expect(await docker("exec", id, "stat", "-c", "%u:%g", "/workspace/contracts")).toBe(
      "10001:10001",
    );

    await client.remove(id, run.runId);
    await client.remove(id, run.runId);
    expect((await fetch(`${endpoint}/v1.47/containers/${id}/json`)).status).toBe(404);
    expect((await fetch(`${endpoint}/v1.47/volumes/${workspace}`)).status).toBe(404);
  }, 30_000);

  it("[ADR-015 r4, r9] runs stage commands through the proxy, masked, and kills leftovers", async () => {
    id = await client.create(run);
    await client.start(id, run.runId);
    const target = { containerId: id, runId: run.runId };
    const commands = new StageCommandService(client);
    // A test-only value, not a credential.
    const env = { DEMO_VALUE: "fixture-value-1234" };
    const execute = async (command: string, limitMs = 10_000) => {
      const log = new StageLog(1024 * 1024);
      const result = await commands.run(
        target,
        { command, rootDirectory: "./", env },
        log,
        AbortSignal.timeout(limitMs),
      );
      return { result, text: log.finish().text };
    };

    const echoed = await execute(
      'id -u; echo "$DEMO_VALUE"; printf %s "$DEMO_VALUE" | base64; echo warned >&2; exit 3',
    );
    expect(echoed.result).toBe("failed");
    expect(echoed.text).toContain("10001");
    expect(echoed.text).toContain("warned");
    expect(echoed.text).toContain("***");
    expect(echoed.text).not.toContain(env.DEMO_VALUE);
    expect(echoed.text).not.toContain(Buffer.from(env.DEMO_VALUE).toString("base64"));
    expect((await execute("exit 70")).result).toBe("cache_rejected");

    const sleepers = () =>
      docker(
        "exec",
        target.containerId,
        "sh",
        "-c",
        "cat /proc/[0-9]*/cmdline | tr '\\0' '\\n' | grep -c '^77$' || true",
      );
    expect((await execute("sleep 77 >/dev/null 2>&1 &")).result).toBe("succeeded");
    expect(await sleepers()).toBe("1");
    await client.killProcesses(id, run.runId);
    expect(await sleepers()).toBe("0");

    // Repository code must not be able to stop the container by signalling PID 1.
    await execute("kill -HUP 1; kill -INT 1; kill -TERM 1; sleep 1");
    expect((await execute("echo still-up")).result).toBe("succeeded");

    // An install script may leave a process holding the output open, or close its own output early.
    expect((await execute("sleep 77 & echo left")).result).toBe("succeeded");
    await client.killProcesses(id, run.runId);
    expect((await execute("exec >/dev/null 2>&1; sleep 3")).result).toBe("succeeded");
    expect((await execute("sleep 30", 1_000)).result).toBe("timed_out");
    await client.remove(id, run.runId);
  }, 60_000);

  it("[ADR-015 r7] gives the container the Build network and takes every network away again", async () => {
    const network = `chainops-test-build-${suffix}`;
    const plain = `chainops-test-plain-${suffix}`;
    await docker("network", "create", "--label", "chainops.role=build-egress", network);
    await docker("network", "create", plain);
    const runId = randomUUID();
    const networks = async (container: string) =>
      (
        await docker(
          "inspect",
          "-f",
          "{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}",
          container,
        )
      ).trim();
    let container: string | undefined;
    try {
      const builder = new RunDockerClient(endpoint, settings, undefined, undefined, network);
      container = await client.create({ ...run, runId });
      await client.start(container, runId);
      expect(await networks(container)).toBe("none");

      await builder.attachBuildNetwork(container, runId);
      expect(await networks(container)).toBe(network);

      await builder.detachNetworks(container, runId);
      expect(await networks(container)).toBe("");
      // Safe to repeat: a cleanup after a failure must not raise.
      await builder.detachNetworks(container, runId);

      // The worker creates the network on first use, with the label, and uses it.
      const created = `${network}-new`;
      const fresh = new RunDockerClient(endpoint, settings, undefined, undefined, created);
      try {
        await fresh.attachBuildNetwork(container, runId);
        expect(await networks(container)).toBe(created);
        expect(
          await docker(
            "network",
            "inspect",
            "-f",
            '{{index .Labels "chainops.role"}} {{.Driver}}',
            created,
          ),
        ).toBe("build-egress bridge");
        await fresh.detachNetworks(container, runId);
      } finally {
        await docker("network", "rm", created).catch(() => undefined);
      }

      // A network without the Build label, and the platform's own names, are refused.
      for (const name of [plain, "bridge", "none"]) {
        const refused = new RunDockerClient(endpoint, settings, undefined, undefined, name);
        await expect(refused.attachBuildNetwork(container, runId)).rejects.toThrow();
      }
      expect(await networks(container)).toBe("");
      // A container of another run is not touched.
      await expect(builder.attachBuildNetwork(container, randomUUID())).rejects.toThrow();
    } finally {
      if (container) await client.remove(container, runId).catch(() => undefined);
      await docker("network", "rm", network, plain).catch(() => undefined);
    }
  }, 60_000);

  it("[ADR-015 r11] reads a folder of the workspace with a byte cap and refuses a symlink", async () => {
    const runId = randomUUID();
    let container: string | undefined;
    try {
      container = await client.create({ ...run, runId });
      await client.start(container, runId);
      const commands = new StageCommandService(client);
      const target = { containerId: container, runId: runId as RunId };
      const sh = (command: string) =>
        commands.run(
          target,
          { command, rootDirectory: "./", env: {} },
          new StageLog(65536),
          AbortSignal.timeout(10_000),
        );
      await sh(
        "mkdir -p out/a && head -c 200000 /dev/zero > out/a/big.bin && echo '{}' > out/small.json",
      );
      const signal = AbortSignal.timeout(10_000);
      const tar = await client.getArchive(container, runId, "/workspace/out", 1_000_000, signal);
      const files = readTarFiles(tar!, {
        maxTotalBytes: 1_000_000,
        maxFileBytes: 1_000_000,
        maxFiles: 10,
      });
      expect(files.map((file) => file.path).sort()).toEqual(["out/a/big.bin", "out/small.json"]);

      await expect(
        client.getArchive(container, runId, "/workspace/out", 50_000, signal),
      ).rejects.toBeInstanceOf(ArchiveTooLargeError);
      expect(
        await client.getArchive(container, runId, "/workspace/missing", 1_000_000, signal),
      ).toBeUndefined();
      for (const bad of [
        "/etc",
        "/workspace/../etc",
        "/workspace/a b",
        "workspace/out",
        "/workspace/",
      ]) {
        await expect(client.getArchive(container, runId, bad, 1_000_000, signal)).rejects.toThrow();
      }

      await sh("ln -s /etc linked");
      const linked = await client.getArchive(
        container,
        runId,
        "/workspace/linked",
        1_000_000,
        signal,
      );
      expect(() =>
        readTarFiles(linked!, { maxTotalBytes: 1_000_000, maxFileBytes: 1_000_000, maxFiles: 10 }),
      ).toThrow(ArtifactTarError);
    } finally {
      if (container) await client.remove(container, runId).catch(() => undefined);
    }
  }, 60_000);

  it("[#210] the container has a network during install and compile and none after Build", async () => {
    const network = `chainops-test-stage-${suffix}`;
    const runId = randomUUID();
    await docker("network", "create", "--label", "chainops.role=build-egress", network);
    let container: string | undefined;
    try {
      const builder = new RunDockerClient(endpoint, settings, undefined, undefined, network);
      container = await client.create({ ...run, runId });
      await client.start(container, runId);
      let archive: Uint8Array | undefined;
      const service = new BuildStageService(
        { withTransaction: (fn: (tx: unknown) => unknown) => Promise.resolve(fn({})) } as never,
        { findByIdsInTx: () => Promise.resolve([{ configVersionId: "v1" }]) } as never,
        {
          findByIdInTx: () =>
            Promise.resolve({
              rootDirectory: "./",
              installCommand: "ls /sys/class/net > /workspace/net-install",
              // The fixture image has no compiler: the command makes what a compile would.
              buildCommand:
                "ls /sys/class/net > /workspace/net-compile && mkdir artifacts && echo '{}' > artifacts/x.json",
            }),
        } as never,
        new StageCommandService(builder),
        builder,
        {
          ingestFromTar: (_project: unknown, _run: unknown, tar: Uint8Array) => {
            archive = tar;
            return Promise.resolve({ ok: true, artifacts: [], reused: false });
          },
        } as never,
        new ConfigService({
          CHAINOPS_STAGE_TIMEOUT_BUILD_MINUTES: 1,
          CHAINOPS_RUN_ARTIFACTS_MAX_MB: 5,
        }),
        {},
      );
      const log = new StageLog(65536);
      const result = await service.build(
        { projectId: "p" as ProjectId, runId: runId as RunId, containerId: container },
        log,
      );
      expect(result, log.finish().text).toEqual({ status: "passed" });

      const target = { containerId: container, runId: runId as RunId };
      const output = async (command: string) => {
        const text = new StageLog(65536);
        await new StageCommandService(builder).run(
          target,
          { command, rootDirectory: "./", env: {} },
          text,
          AbortSignal.timeout(10_000),
        );
        return text.finish().text.trim();
      };
      expect(await output("cat /workspace/net-install")).toMatch(/eth0/);
      expect(await output("cat /workspace/net-compile")).toMatch(/eth0/);
      // What Test would see: loopback only, and the daemon agrees.
      expect(await output("ls /sys/class/net")).toBe("lo");
      expect(
        (await docker("inspect", "-f", "{{len .NetworkSettings.Networks}}", container)).trim(),
      ).toBe("0");
      expect(
        readTarFiles(archive!, { maxTotalBytes: 1e6, maxFileBytes: 1e6, maxFiles: 10 }).map(
          (f) => f.path,
        ),
      ).toEqual(["artifacts/x.json"]);
    } finally {
      if (container) await client.remove(container, runId).catch(() => undefined);
      await docker("network", "rm", network).catch(() => undefined);
    }
  }, 90_000);

  it("[#224] Test: a failing test is Test failed; a sleeping test is killed at the limit", async () => {
    const runId = randomUUID() as RunId;
    const container = await client.create({ ...run, runId });
    try {
      await client.start(container, runId);
      const testWith = (testCommand: string) =>
        new TestStageService(
          { withTransaction: (fn: (tx: unknown) => unknown) => Promise.resolve(fn({})) } as never,
          { findByIdsInTx: () => Promise.resolve([{ configVersionId: "v1" }]) } as never,
          { findByIdInTx: () => Promise.resolve({ rootDirectory: "./", testCommand }) } as never,
          new StageCommandService(client),
          client,
          // 0.03 minutes is under two seconds: the limit is real, only shorter.
          new ConfigService({ CHAINOPS_STAGE_TIMEOUT_TEST_MINUTES: 0.03 }),
        );
      const stage = async (testCommand: string) => {
        const log = new StageLog(65536);
        const result = await testWith(testCommand).test(
          { projectId: "p" as ProjectId, runId, containerId: container },
          log,
        );
        return { result, text: log.finish().text };
      };
      const sleepers = () =>
        docker(
          "exec",
          container,
          "sh",
          "-c",
          "cat /proc/[0-9]*/cmdline | tr '\\0' '\\n' | grep -c '^77$' || true",
        );

      expect((await stage("echo tests ok")).result).toEqual({ status: "passed" });
      const failing = await stage("echo 1 failing; exit 1");
      expect(failing.result).toMatchObject({ status: "failed", outcome: "test_failed" });
      expect(failing.text).toContain("1 failing");

      const slow = await stage("sleep 77");
      expect(slow.result).toEqual({
        status: "failed",
        summary: "Test timed out",
        outcome: "execution_error",
      });
      expect(slow.text).toContain("Test timed out");
      expect(await sleepers()).toBe("0");
    } finally {
      await client.remove(container, runId).catch(() => undefined);
    }
  }, 60_000);

  it("[#240] finds and removes what a dead worker left: a container, or only its volume", async () => {
    const withContainer = randomUUID() as RunId;
    const volumeOnly = randomUUID() as RunId;
    const leftovers = async () => (await client.listLeftovers()).map(({ runId }) => runId);
    try {
      await client.start(await client.create({ ...run, runId: withContainer }), withContainer);
      const orphan = await client.create({ ...run, runId: volumeOnly });
      await docker("rm", "-f", orphan);

      expect((await leftovers()).sort()).toEqual(
        expect.arrayContaining([withContainer, volumeOnly].sort()),
      );
      expect(
        (await client.listLeftovers()).find(({ runId }) => runId === volumeOnly)?.deadlineAt,
      ).toEqual(new Date(run.deadline * 1_000));

      for (const runId of [withContainer, volumeOnly]) {
        await client.removeLeftovers(runId);
        // Safe to repeat (ADR-026 r8.2).
        await client.removeLeftovers(runId);
        expect(await leftovers()).not.toContain(runId);
      }
    } finally {
      for (const runId of [withContainer, volumeOnly])
        await client.removeLeftovers(runId).catch(() => undefined);
    }
  }, 60_000);

  it("[AC-T-M1-014] proxy refuses build and image writes; client refuses foreign containers", async () => {
    for (const path of [
      "/build",
      "/images/create?fromImage=alpine",
      "/system/prune",
      "/secrets/create",
    ]) {
      expect((await fetch(`${endpoint}/v1.47${path}`, { method: "POST" })).status).toBe(403);
    }
    foreignId = await docker("create", imageTag, "sleep", "infinity");
    await expect(client.remove(foreignId, run.runId)).rejects.toThrow();
    expect((await fetch(`${endpoint}/v1.47/containers/${foreignId}/json`)).status).toBe(200);
  });
});
