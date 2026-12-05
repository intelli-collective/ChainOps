// C-030 contract suite: M5 membership commands (ADR-027 rule 4, TST-11). Skeleton: project
// member removal, role change and the run-approver list; org-level cases come with the real ticket.
// Runs against the stand-in now; the real side is added by the membership ticket.
import type { m5 } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  MembershipCommandsStandIn,
  ProjectLifecycleStandIn,
  userCtx,
} from "../../../../test/support/stand-ins/m5/index.js";

type MembershipCommands = m5.MembershipCommands;

const ctx = userCtx(fx.user.pm.id);
const projectId = fx.project.chainVault.id;
const { pm, developer, approverDeveloper, owner } = fx.user;

const membershipContract = defineContractSuite<MembershipCommands>(
  "MembershipCommands",
  (commands) => {
    it("[C-030] removes a project member", async () => {
      expect(
        await commands().removeProjectMember(ctx, { projectId, userId: developer.id }),
      ).toEqual({ ok: true, value: undefined });
    });

    it("[C-030] removing a non-member is a no-op success", async () => {
      expect(await commands().removeProjectMember(ctx, { projectId, userId: owner.id })).toEqual({
        ok: true,
        value: undefined,
      });
    });

    it("[C-030] refuses to remove the sole PM (M5_SOLE_PM)", async () => {
      const result = await commands().removeProjectMember(ctx, { projectId, userId: pm.id });
      expect(result).toMatchObject({ ok: false, error: { code: "M5_SOLE_PM" } });
    });

    it("[C-030] refuses to demote the sole PM (M5_SOLE_PM)", async () => {
      const result = await commands().changeProjectRole(ctx, {
        projectId,
        userId: pm.id,
        role: "developer",
      });
      expect(result).toMatchObject({ ok: false, error: { code: "M5_SOLE_PM" } });
    });

    it("[C-030] run approvers must be current Developers (M5_APPROVER_NOT_DEVELOPER)", async () => {
      const result = await commands().setRunApprovers(ctx, {
        projectId,
        userIds: [approverDeveloper.id, pm.id],
      });
      expect(result).toMatchObject({ ok: false, error: { code: "M5_APPROVER_NOT_DEVELOPER" } });
    });

    it("[C-030] accepts a list of current Developers", async () => {
      expect(
        await commands().setRunApprovers(ctx, {
          projectId,
          userIds: [developer.id, approverDeveloper.id],
        }),
      ).toEqual({ ok: true, value: undefined });
    });
  },
);

membershipContract("stand-in", () => new MembershipCommandsStandIn());

// Stand-in only: shared state seen by the directory, and the archived-project refusal.
it("[C-030] stand-in removal drops the user from the directory and the approver list", async () => {
  const commands = new MembershipCommandsStandIn();
  await commands.removeProjectMember(ctx, { projectId, userId: approverDeveloper.id });
  expect(
    await commands.directory.filterCurrentProjectMembers(ctx, projectId, [approverDeveloper.id]),
  ).toEqual([]);
  expect(commands.runApproversOf(projectId)).toEqual([]);
});

it("[C-030] stand-in refuses changes on an archived project (M5_PROJECT_ARCHIVED)", async () => {
  const lifecycle = new ProjectLifecycleStandIn().setLifecycle(projectId, "archived");
  const commands = new MembershipCommandsStandIn({ lifecycle });
  expect(await commands.setSelfApproval(ctx, { projectId, allow: true })).toMatchObject({
    ok: false,
    error: { code: "M5_PROJECT_ARCHIVED" },
  });
  expect(commands.selfApprovalOf(projectId)).toBeUndefined();
});
