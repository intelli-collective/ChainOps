// C-008 contract suite: RunSandbox capability (ADR-026 rule 13.2, TST-11).
// Runs against the real adapter (over a fake Docker client) and the stand-in.
import { randomUUID } from "node:crypto";
import type { m1, ProjectId } from "@chainops/contracts";
import { expect, it } from "vitest";
import { makeTar } from "../../../../test/support/m1/tar.js";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import {
  m1Ids,
  RunSandboxStandIn,
  WORKSPACE_FILE_CAP_BYTES,
} from "../../../../test/support/stand-ins/m1/index.js";
import { RunContainerSandbox } from "../application/run-sandbox.service.js";
import { StageLog } from "../domain/stage-log.js";

type RunSandbox = m1.RunSandbox;

const slither: m1.SlitherArgs = { target: ".", jsonOutPath: "slither.json" };
const timeout = { timeoutMs: 120_000 };

const sandboxContract = defineContractSuite<RunSandbox & { close(): void }>(
  "RunSandbox",
  (sandbox) => {
    it("[C-008] runs Slither and returns log references, not streams", async () => {
      const result = await sandbox().runTool("slither", slither, timeout);
      expect(result).toMatchObject({ timedOut: false });
      expect(typeof result.stdoutRef).toBe("string");
    });

    it("[C-008] rejects tool arguments outside the workspace", async () => {
      await expect(
        sandbox().runTool("slither", { ...slither, jsonOutPath: "../out.json" }, timeout),
      ).rejects.toMatchObject({ code: "M1_SANDBOX_ARGS_REJECTED" });
    });

    it.each(["../etc/passwd", "/etc/passwd", "contracts/../../x", "C:/x"])(
      "[C-008] refuses to read %s",
      async (path) => {
        await expect(sandbox().readWorkspaceFile(path)).rejects.toMatchObject({
          code: "M1_SANDBOX_PATH_REJECTED",
        });
      },
    );

    it("[C-008] reads a repo-relative workspace file", async () => {
      const bytes = await sandbox().readWorkspaceFile("slither.json");
      expect(new TextDecoder().decode(bytes)).toContain("results");
    });

    it("[C-008] every method throws M1_SANDBOX_CLOSED after Cleanup", async () => {
      const subject = sandbox();
      subject.close();
      await expect(subject.runTool("slither", slither, timeout)).rejects.toMatchObject({
        code: "M1_SANDBOX_CLOSED",
      });
      await expect(subject.readWorkspaceFile("slither.json")).rejects.toMatchObject({
        code: "M1_SANDBOX_CLOSED",
      });
      await expect(subject.toolVersions()).rejects.toMatchObject({ code: "M1_SANDBOX_CLOSED" });
    });
  },
);

// The real adapter over a fake Docker client: it proves the C-008 behaviour of the adapter itself.
// It does not show that Docker or Slither behave this way; run-sandbox.real.int.spec.ts does, when
// CHAINOPS_REAL_RUNNER_IMAGE is set.
function realAdapter() {
  const docker = {
    detachNetworks: () => Promise.resolve(),
    killProcesses: () => Promise.resolve(),
    exec: (
      _id: string,
      _run: string,
      spec: { Cmd: string[] },
      onOutput: (text: string) => void,
    ) => {
      if (spec.Cmd[0] === "/usr/bin/realpath") onOutput(`${spec.Cmd.at(-1) ?? ""}\n`);
      return Promise.resolve(0);
    },
    getArchive: () =>
      Promise.resolve(makeTar([{ path: "slither.json", content: '{"results":{"detectors":[]}}' }])),
  };
  return new RunContainerSandbox(
    {
      projectId: randomUUID() as ProjectId,
      runId: m1Ids.run128,
      containerId: "a".repeat(64),
      startedAt: 0,
    },
    ".",
    new StageLog(10_000),
    docker,
    60_000,
    Date.now() + 3_600_000,
    { warn: () => undefined },
  );
}
sandboxContract("real", () => {
  const sandbox = realAdapter();
  return { ...sandbox.capability(), close: () => sandbox.close() };
});

sandboxContract(
  "stand-in",
  () => new RunSandboxStandIn({ files: { "slither.json": '{"results":{"detectors":[]}}' } }),
);

it("[C-008] stand-in refuses a file above the 20 MB cap", async () => {
  const sandbox = new RunSandboxStandIn({
    files: { "big.json": new Uint8Array(WORKSPACE_FILE_CAP_BYTES + 1) },
  });
  await expect(sandbox.readWorkspaceFile("big.json")).rejects.toMatchObject({
    code: "M1_SANDBOX_FILE_TOO_LARGE",
  });
});
