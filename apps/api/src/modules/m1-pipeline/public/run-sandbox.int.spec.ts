// C-008 contract suite: RunSandbox capability (ADR-026 rule 13.2, TST-11).
// Runs against the stand-in now; the real side is added by the M1 sandbox ticket.
import type { m1 } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import {
  RunSandboxStandIn,
  WORKSPACE_FILE_CAP_BYTES,
} from "../../../../test/support/stand-ins/m1/index.js";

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
