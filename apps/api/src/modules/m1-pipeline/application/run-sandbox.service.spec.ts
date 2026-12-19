import type { ProjectId, RunId } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import { makeTar } from "../../../../test/support/m1/tar.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { StageLog } from "../domain/stage-log.js";
import type { ExecSpec } from "../infra/docker/exec-spec.js";
import { ArchiveTooLargeError } from "../infra/docker/run-docker.client.js";
import {
  RunContainerSandbox,
  RunSandboxService,
  type SandboxDocker,
} from "./run-sandbox.service.js";

const target = {
  projectId: "p" as ProjectId,
  runId: "r" as RunId,
  containerId: "a".repeat(64),
};
const args = { target: ".", jsonOutPath: ".chainops-slither-1.json" };
const OUT = "/workspace/.chainops-slither-1.json";

type Fake = {
  readonly docker: SandboxDocker;
  readonly calls: string[];
  readonly specs: ExecSpec[];
};

function fake(
  options: {
    exec?: (
      spec: ExecSpec,
      signal: AbortSignal,
      onOutput: (text: string) => void,
    ) => Promise<number>;
    detach?: () => Promise<void>;
    archive?: (signal: AbortSignal) => Promise<Uint8Array | undefined>;
  } = {},
): Fake {
  const calls: string[] = [];
  const specs: ExecSpec[] = [];
  const docker = {
    detachNetworks: vi.fn(async () => {
      calls.push("detach");
      await options.detach?.();
    }),
    killProcesses: vi.fn(() => {
      calls.push("kill");
      return Promise.resolve();
    }),
    exec: vi.fn(
      (
        _id: string,
        _run: string,
        spec: ExecSpec,
        onOutput: (t: string) => void,
        signal: AbortSignal,
      ) => {
        specs.push(spec);
        calls.push(`exec:${spec.Cmd[0] ?? ""}`);
        return options.exec ? options.exec(spec, signal, onOutput) : Promise.resolve(0);
      },
    ),
    getArchive: vi.fn(
      (_id: string, _run: string, _path: string, _cap: number, signal: AbortSignal) => {
        calls.push("archive");
        return options.archive ? options.archive(signal) : Promise.resolve(undefined);
      },
    ),
  } as unknown as SandboxDocker;
  return { docker, calls, specs };
}

const open = (docker: SandboxDocker, maxTimeoutMs = 60_000, deadlineAt = Date.now() + 3_600_000) =>
  new RunContainerSandbox(target, "./app", new StageLog(10_000), docker, maxTimeoutMs, deadlineAt, {
    warn: () => undefined,
  });
const code = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return undefined;
};

describe("RunSandbox (C-008)", () => {
  it("[C-008] runs the fixed command after detaching networks, killing leftovers and clearing the output", async () => {
    const { docker, calls, specs } = fake();
    const result = await open(docker).runTool("slither", args, { timeoutMs: 5_000 });
    expect(calls).toEqual(["detach", "kill", "exec:/bin/rm", "exec:/usr/local/bin/chainops-stage"]);
    expect(specs[1]?.Cmd.slice(-2)).toEqual(["--json", OUT]);
    // The project's own directory, as Build and Test use; the output stays at the repository root.
    expect(specs[1]).toMatchObject({ WorkingDir: "/workspace/app" });
    expect(specs[1]?.Cmd[2]).toBe(".");
    expect(specs[1]?.Env).toEqual([]);
    expect(result).toMatchObject({ exitCode: 0, timedOut: false });
    expect(result.stdoutRef).toBe(result.stderrRef);
  });

  it("[C-008] writes Slither's output to the stage log", async () => {
    const log = new StageLog(10_000);
    const { docker } = fake({
      exec: (spec, _signal, onOutput) => {
        if (spec.Cmd[0] === "/bin/rm") return Promise.resolve(0);
        onOutput("analyzed\n");
        return Promise.resolve(255);
      },
    });
    const sandbox = new RunContainerSandbox(
      target,
      "./app",
      log,
      docker,
      60_000,
      Date.now() + 3_600_000,
      {
        warn: () => undefined,
      },
    );
    expect((await sandbox.runTool("slither", args, { timeoutMs: 5_000 })).exitCode).toBe(255);
    expect(log.finish().text).toContain("analyzed");
  });

  it.each([
    ["a path filter", { ...args, filterPaths: ["contracts"] }],
    ["a detector exclusion", { ...args, excludeDetectors: ["x"] }],
    ["another target", { ...args, target: "contracts" }],
    ["an output that climbs", { ...args, jsonOutPath: "../out.json" }],
  ])("[C-008] rejects %s before anything runs", async (_name, bad) => {
    const { docker, calls } = fake();
    expect(await code(() => open(docker).runTool("slither", bad, { timeoutMs: 5_000 }))).toBe(
      "M1_SANDBOX_ARGS_REJECTED",
    );
    expect(calls).toEqual([]);
  });

  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])(
    "[C-008] rejects timeout %s",
    async (timeoutMs) => {
      const { docker, calls } = fake();
      expect(await code(() => open(docker).runTool("slither", args, { timeoutMs }))).toBe(
        "M1_SANDBOX_ARGS_REJECTED",
      );
      expect(calls).toEqual([]);
    },
  );

  it("[ADR-015 r7.3] does not run Slither when the network cannot be confirmed gone", async () => {
    const { docker, calls } = fake({
      detach: () => Promise.reject(new UnavailableError("docker")),
    });
    await expect(
      open(docker).runTool("slither", args, { timeoutMs: 5_000 }),
    ).rejects.toBeInstanceOf(UnavailableError);
    expect(calls).toEqual(["detach"]);
  });

  it("[C-008] does not run Slither when a file at the output path cannot be removed", async () => {
    const { docker, calls } = fake({ exec: () => Promise.resolve(1) });
    await expect(
      open(docker).runTool("slither", args, { timeoutMs: 5_000 }),
    ).rejects.toBeInstanceOf(UnavailableError);
    expect(calls).toEqual(["detach", "kill", "exec:/bin/rm"]);
  });

  it("[C-008] a Slither run past the limit is timed out, clamped to the stage limit, and killed", async () => {
    const { docker, calls } = fake({
      exec: (spec, signal) =>
        spec.Cmd[0] === "/bin/rm"
          ? Promise.resolve(0)
          : new Promise((_resolve, reject) => {
              signal.addEventListener("abort", () => reject(new UnavailableError("docker")));
            }),
    });
    const result = await open(docker, 30).runTool("slither", args, { timeoutMs: 600_000 });
    expect(result).toMatchObject({ timedOut: true });
    expect(calls.at(-1)).toBe("kill");
  });

  it("[C-008] never lets a scan outlive the run's time budget", async () => {
    const { docker, calls } = fake({
      exec: (spec, signal) =>
        spec.Cmd[0] === "/bin/rm"
          ? Promise.resolve(0)
          : new Promise((_resolve, reject) => {
              signal.addEventListener("abort", () => reject(new UnavailableError("docker")));
            }),
    });
    // 40 ms of budget left, a 9 minute stage limit and a 9 minute request.
    const result = await open(docker, 540_000, Date.now() + 40).runTool("slither", args, {
      timeoutMs: 540_000,
    });
    expect(result).toMatchObject({ timedOut: true });
    expect(calls.at(-1)).toBe("kill");
  });

  it("[C-008] does not start a scan after the run's time budget is spent", async () => {
    const { docker, calls } = fake();
    const result = await open(docker, 60_000, Date.now() - 1).runTool("slither", args, {
      timeoutMs: 5_000,
    });
    expect(result).toMatchObject({ timedOut: true });
    expect(calls).toEqual([]);
  });

  it("[C-008] Cleanup stops a call that is still running and reports the closed sandbox", async () => {
    let started!: () => void;
    const running = new Promise<void>((resolve) => (started = resolve));
    const { docker } = fake({
      exec: (spec, signal) =>
        spec.Cmd[0] === "/bin/rm"
          ? Promise.resolve(0)
          : new Promise((_resolve, reject) => {
              started();
              signal.addEventListener("abort", () => reject(new UnavailableError("docker")));
            }),
    });
    const sandbox = open(docker);
    const pending = sandbox.runTool("slither", args, { timeoutMs: 60_000 });
    await running;
    sandbox.close();
    await expect(pending).rejects.toMatchObject({ code: "M1_SANDBOX_CLOSED" });
  });

  it("[C-008] Cleanup during network detachment reports the closed sandbox and starts no scan", async () => {
    let release!: () => void;
    let started!: () => void;
    const running = new Promise<void>((resolve) => (started = resolve));
    const { docker, calls } = fake({
      detach: () =>
        new Promise<void>((resolve) => {
          started();
          release = resolve;
        }),
    });
    const sandbox = open(docker);
    const pending = sandbox.runTool("slither", args, { timeoutMs: 60_000 });
    await running;
    sandbox.close();
    await expect(pending).rejects.toMatchObject({ code: "M1_SANDBOX_CLOSED" });
    release();
    await Promise.resolve();
    expect(calls).toEqual(["detach"]);
  });

  it("[C-008] a detachment that outlives the run's budget ends as a timeout and starts no scan", async () => {
    const { docker, calls } = fake({ detach: () => new Promise<void>(() => undefined) });
    const sandbox = open(docker, 60_000, Date.now() + 30);
    const result = await sandbox.runTool("slither", args, { timeoutMs: 60_000 });
    expect(result).toMatchObject({ timedOut: true, exitCode: -1 });
    expect(calls).toEqual(["detach"]);
  });

  it("[C-008] a stuck leftover-process kill ends with the run's budget and starts no scan", async () => {
    const { docker, calls } = fake();
    vi.mocked(docker.killProcesses).mockImplementation(() => {
      calls.push("kill");
      return new Promise<void>(() => undefined);
    });
    const sandbox = open(docker, 60_000, Date.now() + 50);
    const result = await sandbox.runTool("slither", args, { timeoutMs: 60_000 });
    expect(result).toMatchObject({ timedOut: true, exitCode: -1 });
    expect(calls).toEqual(["detach", "kill"]);
  });

  it("[C-008] Cleanup during a workspace read reports the closed sandbox", async () => {
    let started!: () => void;
    const running = new Promise<void>((resolve) => (started = resolve));
    const { docker } = fake({
      exec: (_spec, _signal, onOutput) => {
        onOutput("/workspace/out.json\n");
        return Promise.resolve(0);
      },
      archive: (signal) =>
        new Promise<Uint8Array | undefined>((_resolve, reject) => {
          started();
          signal.addEventListener("abort", () => reject(new UnavailableError("docker")));
        }),
    });
    const sandbox = open(docker);
    const pending = sandbox.readWorkspaceFile("out.json");
    await running;
    sandbox.close();
    await expect(pending).rejects.toMatchObject({ code: "M1_SANDBOX_CLOSED" });
  });

  it("[C-008] toolVersions does not hide a Cleanup that happens during the query", async () => {
    let started!: () => void;
    const running = new Promise<void>((resolve) => (started = resolve));
    const { docker } = fake({
      exec: (_spec, signal) =>
        new Promise((_resolve, reject) => {
          started();
          signal.addEventListener("abort", () => reject(new UnavailableError("docker")));
        }),
    });
    const sandbox = open(docker);
    const pending = sandbox.toolVersions();
    await running;
    sandbox.close();
    await expect(pending).rejects.toMatchObject({ code: "M1_SANDBOX_CLOSED" });
  });

  it("[C-008] an error that is not a timeout passes through", async () => {
    const { docker } = fake({
      exec: (spec) =>
        spec.Cmd[0] === "/bin/rm"
          ? Promise.resolve(0)
          : Promise.reject(new UnavailableError("docker")),
    });
    await expect(
      open(docker).runTool("slither", args, { timeoutMs: 5_000 }),
    ).rejects.toBeInstanceOf(UnavailableError);
  });

  it("[C-008] M4 gets a frozen object with the four C-008 members and no Docker access", () => {
    const { docker } = fake();
    const capability = open(docker).capability();
    expect(Reflect.ownKeys(capability).sort()).toEqual(
      ["readWorkspaceFile", "runId", "runTool", "toolVersions"].sort(),
    );
    expect(Object.isFrozen(capability)).toBe(true);
    expect(Object.getPrototypeOf(capability)).toBe(Object.prototype);
    expect(JSON.stringify(Object.values(capability).map(String))).not.toContain("containerId");
  });

  it("[C-008] every method throws M1_SANDBOX_CLOSED after Cleanup, without touching the container", async () => {
    const { docker, calls } = fake();
    const sandbox = open(docker);
    sandbox.close();
    expect(await code(() => sandbox.runTool("slither", args, { timeoutMs: 5_000 }))).toBe(
      "M1_SANDBOX_CLOSED",
    );
    expect(await code(() => sandbox.readWorkspaceFile("x.json"))).toBe("M1_SANDBOX_CLOSED");
    expect(await code(() => sandbox.toolVersions())).toBe("M1_SANDBOX_CLOSED");
    expect(calls).toEqual([]);
  });

  describe("readWorkspaceFile", () => {
    const realpath =
      (printed: string, exit = 0) =>
      (spec: ExecSpec, _s: AbortSignal, out: (t: string) => void) => {
        if (spec.Cmd[0] === "/usr/bin/realpath") out(`${printed}\n`);
        return Promise.resolve(exit);
      };
    const archiveOf =
      (...entries: Parameters<typeof makeTar>[0]) =>
      () =>
        Promise.resolve(makeTar(entries));

    it("[C-008] reads one regular file whose real path is the path asked for", async () => {
      const { docker } = fake({
        exec: realpath(OUT),
        archive: archiveOf({ path: ".chainops-slither-1.json", content: '{"results":{}}' }),
      });
      const bytes = await open(docker).readWorkspaceFile(args.jsonOutPath);
      expect(new TextDecoder().decode(bytes)).toBe('{"results":{}}');
    });

    it("[C-008] refuses a path whose real path differs, as a symlinked parent folder does, and never reads it", async () => {
      const { docker, calls } = fake({ exec: realpath("/etc/passwd") });
      expect(await code(() => open(docker).readWorkspaceFile(args.jsonOutPath))).toBe(
        "M1_SANDBOX_PATH_REJECTED",
      );
      expect(calls).not.toContain("archive");
    });

    it("[C-008] reports a missing file", async () => {
      const { docker } = fake({ exec: realpath("", 1) });
      expect(await code(() => open(docker).readWorkspaceFile(args.jsonOutPath))).toBe(
        "PLATFORM_NOT_FOUND",
      );
      const gone = fake({ exec: realpath(OUT), archive: () => Promise.resolve(undefined) });
      expect(await code(() => open(gone.docker).readWorkspaceFile(args.jsonOutPath))).toBe(
        "PLATFORM_NOT_FOUND",
      );
    });

    it("[C-008] refuses a directory that holds one file", async () => {
      const { docker } = fake({
        exec: realpath(OUT),
        archive: archiveOf({ path: ".chainops-slither-1.json/inner.json", content: "{}" }),
      });
      expect(await code(() => open(docker).readWorkspaceFile(args.jsonOutPath))).toBe(
        "M1_SANDBOX_PATH_REJECTED",
      );
    });

    it("[C-008] refuses a symlink, a directory and a second entry", async () => {
      for (const entries of [
        [{ path: ".chainops-slither-1.json", type: "2", linkName: "/etc/passwd" }],
        [{ path: ".chainops-slither-1.json/", type: "5" }],
        [
          { path: "a.json", content: "1" },
          { path: "b.json", content: "2" },
        ],
      ] as const) {
        const { docker } = fake({ exec: realpath(OUT), archive: archiveOf(...entries) });
        expect(await code(() => open(docker).readWorkspaceFile(args.jsonOutPath))).toBe(
          "M1_SANDBOX_PATH_REJECTED",
        );
      }
    });

    it("[C-008] stops an oversized file while it is retrieved", async () => {
      const { docker } = fake({
        exec: realpath(OUT),
        archive: () => Promise.reject(new ArchiveTooLargeError()),
      });
      expect(await code(() => open(docker).readWorkspaceFile(args.jsonOutPath))).toBe(
        "M1_SANDBOX_FILE_TOO_LARGE",
      );
      expect(docker.getArchive).toHaveBeenCalledWith(
        target.containerId,
        target.runId,
        OUT,
        20 * 1024 * 1024 + 64 * 1024,
        expect.any(AbortSignal),
      );
    });

    it.each(["../etc/passwd", "/etc/passwd", "contracts/../../x", "C:/x"])(
      "[C-008] refuses %s",
      async (path) => {
        const { docker, calls } = fake();
        expect(await code(() => open(docker).readWorkspaceFile(path))).toBe(
          "M1_SANDBOX_PATH_REJECTED",
        );
        expect(calls).toEqual([]);
      },
    );
  });

  describe("toolVersions", () => {
    const version =
      (text: string, exit = 0) =>
      (_s: ExecSpec, _sig: AbortSignal, out: (t: string) => void) => {
        out(text);
        return Promise.resolve(exit);
      };

    it("[C-008] returns the Slither version without compiling or copying the cache", async () => {
      const { docker, specs } = fake({ exec: version("0.11.6\n") });
      expect(await open(docker).toolVersions()).toEqual({ slither: "0.11.6" });
      expect(specs[0]?.Cmd[0]).toBe("/usr/local/bin/chainops-verify-cache");
    });

    it.each([
      ["not a version\n", 0],
      ["0.11.6\n", 70],
    ])(
      "[C-008] returns nothing for %j with exit %s, so M4 keeps the recorded version",
      async (text, exit) => {
        const { docker } = fake({ exec: version(text, exit) });
        expect(await open(docker).toolVersions()).toEqual({});
      },
    );

    it("[C-008] returns nothing when the query cannot run", async () => {
      const { docker } = fake({ exec: () => Promise.reject(new UnavailableError("docker")) });
      expect(await open(docker).toolVersions()).toEqual({});
    });
  });
});

describe("RunSandboxService.open", () => {
  const service = (row: { startedAt: Date | null } | undefined, docker: SandboxDocker) =>
    new RunSandboxService(
      { withTransaction: (run: (tx: unknown) => unknown) => run({}) } as never,
      {
        findByIdsInTx: () => Promise.resolve(row ? [{ ...row, configVersionId: "c" }] : []),
      } as never,
      { findByIdInTx: () => Promise.resolve({ rootDirectory: "app" }) } as never,
      docker as never,
      { getOrThrow: (key: string) => (key === "CHAINOPS_RUN_TIMEOUT_MINUTES" ? 30 : 9) } as never,
    );

  it("[ADR-015 r6] the whole-run limit counts from when the run began running", async () => {
    const { docker, calls } = fake();
    const late = await service({ startedAt: new Date(Date.now() - 31 * 60_000) }, docker).open(
      target,
      new StageLog(1000),
    );
    expect(await late?.capability.runTool("slither", args, { timeoutMs: 5_000 })).toMatchObject({
      timedOut: true,
    });
    expect(calls).toEqual([]);
    const fresh = await service({ startedAt: new Date(Date.now() - 60_000) }, docker).open(
      target,
      new StageLog(1000),
    );
    expect(await fresh?.capability.runTool("slither", args, { timeoutMs: 5_000 })).toMatchObject({
      timedOut: false,
    });
  });

  it("[ADR-015 r6] fails closed for a run without a start time or a missing run", async () => {
    const { docker } = fake();
    expect(
      await service({ startedAt: null }, docker).open(target, new StageLog(1000)),
    ).toBeUndefined();
    expect(await service(undefined, docker).open(target, new StageLog(1000))).toBeUndefined();
  });
});
