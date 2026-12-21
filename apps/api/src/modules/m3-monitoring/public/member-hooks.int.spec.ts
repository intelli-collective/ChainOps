// C-030 contract suite: M3 member-removal hook for alert rule recipients (ADR-027 rule 4.2, TST-11).
// Runs against the stand-in and the real hook (#218) on real PostgreSQL.
import type {
  AlertRuleId,
  CallContext,
  CorrelationId,
  m3,
  ProjectId,
  Tx,
} from "@chainops/contracts";
import { asc, eq, sql } from "drizzle-orm";
import { afterEach, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRuleTarget, seedSecondProject } from "../../../../test/support/m3/alert-rules.js";
import {
  openRollbackTx,
  type RollbackFixture,
} from "../../../../test/support/m5/permission-real.js";
import { MonitoringMemberHooksStandIn } from "../../../../test/support/stand-ins/m3/index.js";
import type { Tx as DbTx } from "../../../platform/db/database.service.js";
import { MemberHooksService } from "../application/member-hooks.service.js";
import { AlertRecipientsRepository } from "../infra/alert-recipients.repository.js";
import { alertRuleRecipients, alertRules } from "../infra/tables/alert-rules.table.js";
import { MonitoringMemberHooksFacade } from "./member-hooks.facade.js";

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

const realHooks = () =>
  new MonitoringMemberHooksFacade(new MemberHooksService(new AlertRecipientsRepository()));

/** The suite's three rules as rows, in a second project too. */
async function seedRules(tx: DbTx): Promise<void> {
  const registryEntryId = await seedRuleTarget(tx);
  const target = await tx.execute<{ artifactId: string }>(
    sql`select artifact_id as "artifactId" from deploy.registry_entries where id=${registryEntryId}`,
  );
  await seedSecondProject(tx, otherProjectId);
  for (const item of seed) {
    await tx.insert(alertRules).values({
      id: item.id,
      projectId: item.projectId,
      registryEntryId,
      artifactId: target.rows[0]!.artifactId as (typeof alertRules.$inferInsert)["artifactId"],
      name: "Released volume",
      severity: "warning",
      contractName: "Escrow",
      contractAddress: "0x0000000000000000000000000000000000000001",
      eventSignature: "Released(uint256)",
      threshold: 1n,
      windowMinutes: 60,
      enabled: true,
      defaultRecipients: false,
      createdByUserId: fx.user.owner.id,
    });
    await tx
      .insert(alertRuleRecipients)
      .values(item.recipientUserIds.map((userId) => ({ ruleId: item.id, userId })));
  }
}

let open: RollbackFixture | undefined;
afterEach(async () => {
  await open?.rollback();
  open = undefined;
});

// The suite passes a placeholder `tx`; the real hook gets the test's own open transaction.
memberHooksContract("real", async () => {
  open = await openRollbackTx();
  const { tx } = open;
  await seedRules(tx);
  const hooks = realHooks();
  return {
    removeRecipientInTx: (_tx, context, input) => hooks.removeRecipientInTx(tx, context, input),
  };
});

it("[C-030] real hook keeps the other recipients and falls back to default when none is left", async () =>
  withRollbackTx(async (tx) => {
    await seedRules(tx);
    await realHooks().removeRecipientInTx(tx, ctx, { projectId, userId: developer.id });
    const rows = await tx
      .select({ userId: alertRuleRecipients.userId, ruleId: alertRuleRecipients.ruleId })
      .from(alertRuleRecipients)
      .orderBy(asc(alertRuleRecipients.ruleId));
    expect(rows).toEqual([
      { ruleId: rule.largeTransfer, userId: pm.id },
      { ruleId: rule.otherProject, userId: developer.id },
    ]);
    const flags = await tx
      .select({ id: alertRules.id, defaultRecipients: alertRules.defaultRecipients })
      .from(alertRules)
      .where(eq(alertRules.projectId, projectId))
      .orderBy(asc(alertRules.id));
    expect(flags).toEqual([
      { id: rule.largeTransfer, defaultRecipients: false },
      { id: rule.ownerChanged, defaultRecipients: true },
    ]);
  }));
