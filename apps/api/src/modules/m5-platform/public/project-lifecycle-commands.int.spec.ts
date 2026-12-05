// C-027/C-028 contract suite: M5 project lifecycle commands (ADR-024, TST-11). Skeleton: archive,
// restore and delete only; C-029 and C-031 cases come with their real-service tickets.
// Runs against the stand-in now; the real side is added by the archive/delete tickets.
import type { m5, RequestKey } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  ProjectLifecycleCommandsStandIn,
  userCtx,
} from "../../../../test/support/stand-ins/m5/index.js";

type ProjectLifecycleCommands = m5.ProjectLifecycleCommands;

const ctx = userCtx(fx.user.pm.id);
const { id: projectId, name } = fx.project.chainVault;
const requestKey = "019ae000-0000-7000-8000-000000000f11" as RequestKey;

const commandsContract = defineContractSuite<ProjectLifecycleCommands>(
  "ProjectLifecycleCommands",
  (commands) => {
    it("[C-027] archives an active project", async () => {
      expect(await commands().archiveProject(ctx, { projectId, requestKey })).toMatchObject({
        ok: true,
      });
    });

    it("[C-027] restores an archived project", async () => {
      await commands().archiveProject(ctx, { projectId, requestKey });
      expect(await commands().restoreProject(ctx, { projectId, requestKey })).toMatchObject({
        ok: true,
      });
    });

    it("[C-028] refuses to delete an active project (M5_PROJECT_NOT_ARCHIVED)", async () => {
      const result = await commands().deleteProject(ctx, { projectId, confirmationText: name });
      expect(result).toMatchObject({ ok: false, error: { code: "M5_PROJECT_NOT_ARCHIVED" } });
    });

    it("[C-028] refuses a wrong typed confirmation (M5_CONFIRMATION_TEXT_MISMATCH)", async () => {
      await commands().archiveProject(ctx, { projectId, requestKey });
      const result = await commands().deleteProject(ctx, {
        projectId,
        confirmationText: name.toLowerCase(),
      });
      expect(result).toMatchObject({
        ok: false,
        error: { category: "invalidInput", code: "M5_CONFIRMATION_TEXT_MISMATCH" },
      });
    });

    it("[C-028] deletes an archived project; a second delete is M5_PROJECT_NOT_FOUND", async () => {
      await commands().archiveProject(ctx, { projectId, requestKey });
      const input = { projectId, confirmationText: name };
      expect(await commands().deleteProject(ctx, input)).toEqual({ ok: true, value: undefined });
      expect(await commands().deleteProject(ctx, input)).toMatchObject({
        ok: false,
        error: { category: "notFound", code: "M5_PROJECT_NOT_FOUND" },
      });
    });
  },
);

commandsContract("stand-in", () => new ProjectLifecycleCommandsStandIn());

// Stand-in only: archive moves the shared lifecycle guard, and fixed answers win.
it("[C-027] stand-in archive is seen by the shared lifecycle guard", async () => {
  const commands = new ProjectLifecycleCommandsStandIn();
  await commands.archiveProject(ctx, { projectId, requestKey });
  expect(await commands.lifecycle.getLifecycle(ctx, projectId)).toBe("archived");
  expect(commands.calls.map((c) => c.method)).toEqual(["archiveProject"]);
});

it("[C-027] stand-in returns a configured failure", async () => {
  const blocked = {
    ok: false,
    error: {
      category: "conflict",
      code: "M5_ARCHIVE_BLOCKED_DEPLOYMENT_IN_FLIGHT",
      message: "A deployment is in flight.",
    },
  } as const;
  const commands = new ProjectLifecycleCommandsStandIn({ results: { archiveProject: blocked } });
  expect(await commands.archiveProject(ctx, { projectId, requestKey })).toBe(blocked);
  expect(await commands.lifecycle.getLifecycle(ctx, projectId)).toBe("active");
});
