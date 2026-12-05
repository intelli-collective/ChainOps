// C-030 contract suite: M3 member-removal hook for alert rule recipients (ADR-027 rule 4.2, TST-11).
// Runs against the stand-in now; T-M3-027 adds the real side.
import type {
  AlertRuleId,
  CallContext,
  CorrelationId,
  m3,
  ProjectId,
  Tx,
} from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { MonitoringMemberHooksStandIn } from "../../../../test/support/stand-ins/m3/index.js";

type MonitoringMemberHooks = m3.MonitoringMemberHooks;

// ASSUMPTION: rule IDs and the second project are local to this suite until M3/M5 add them to the
// shared fixtures. Same UUIDv7 layout as fixtures/index.ts.
const rule = {
  largeTransfer: "019ae000-0000-7000-8000-000000000d01" as AlertRuleId,
  ownerChanged: "019ae000-0000-7000-8000-000000000d02" as AlertRuleId,
  otherProject: "019ae000-0000-7000-8000-000000000d03" as AlertRuleId,
};
const otherProjectId = "019ae000-0000-7000-8000-000000000302" as ProjectId;
const projectId = fx.project.chainVault.id;
const { developer, pm, approverDeveloper } = fx.user;

const ctx: CallContext = {
  actor: { kind: "system", component: "m5.member-removal", onBehalfOfUserId: fx.user.owner.id },
  organizationId: fx.org.chainOpsTeam.id,
  projectId,
  correlationId: "019ae000-0000-7000-8000-000000000c02" as CorrelationId,
};
// The real hook receives M5's open transaction; the stand-in does not use it.
const tx = {} as Tx;

const seed = [
  { id: rule.largeTransfer, projectId, recipientUserIds: [developer.id, pm.id] },
  { id: rule.ownerChanged, projectId, recipientUserIds: [developer.id] },
  { id: rule.otherProject, projectId: otherProjectId, recipientUserIds: [developer.id] },
];

const memberHooksContract = defineContractSuite<MonitoringMemberHooks>(
  "MonitoringMemberHooks",
  (hooks) => {
    it("[C-030] returns every rule of the project the user was removed from", async () => {
      const result = await hooks().removeRecipientInTx(tx, ctx, {
        projectId,
        userId: developer.id,
      });
      expect([...result.updatedRuleIds].sort()).toEqual([rule.largeTransfer, rule.ownerChanged]);
    });

    it("[C-030] leaves rules of other projects untouched", async () => {
      const result = await hooks().removeRecipientInTx(tx, ctx, {
        projectId,
        userId: developer.id,
      });
      expect(result.updatedRuleIds).not.toContain(rule.otherProject);
    });

    it("[C-030] removing a user who is not a recipient is a no-op success", async () => {
      const result = await hooks().removeRecipientInTx(tx, ctx, {
        projectId,
        userId: approverDeveloper.id,
      });
      expect(result.updatedRuleIds).toEqual([]);
    });

    it("[C-030] removing the same user twice changes nothing the second time", async () => {
      await hooks().removeRecipientInTx(tx, ctx, { projectId, userId: developer.id });
      const again = await hooks().removeRecipientInTx(tx, ctx, { projectId, userId: developer.id });
      expect(again.updatedRuleIds).toEqual([]);
    });
  },
);

memberHooksContract("stand-in", () => new MonitoringMemberHooksStandIn(seed));

// Stand-in only: its test helper shows the recipients really changed.
it("[C-030] stand-in keeps the other recipients of a rule", async () => {
  const standIn = new MonitoringMemberHooksStandIn(seed);
  await standIn.removeRecipientInTx(tx, ctx, { projectId, userId: developer.id });
  expect(standIn.recipientsOf(rule.largeTransfer)).toEqual([pm.id]);
  expect(standIn.recipientsOf(rule.otherProject)).toEqual([developer.id]);
});
