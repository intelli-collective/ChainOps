import type { CallContext } from "@chainops/contracts";
import { eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { expectPgError } from "../../../../test/support/db/evidence-constraints.js";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { seedWatcherTarget } from "../../../../test/support/m3/watchers.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { realAudit } from "../../../../test/support/m5/audit-real.js";
import { realLifecycle } from "../../../../test/support/m5/lifecycle-real.js";
import { realPermissions } from "../../../../test/support/m5/permission-real.js";
import { NotificationStandIn } from "../../../../test/support/stand-ins/m5/notification.stand-in.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { AlertsRepository } from "../infra/alerts.repository.js";
import { AlertRulesRepository } from "../infra/alert-rules.repository.js";
import { AlertRuleSourceAdapter } from "../infra/alert-rule-source.adapter.js";
import { alertRuleRecipients, alertRules } from "../infra/tables/alert-rules.table.js";
import { alerts, alertStatusHistory } from "../infra/tables/alerts.table.js";
import { AlertHandlingService } from "./alert-handling.service.js";

const as = (userId: (typeof fx.user)[keyof typeof fx.user]["id"]): CallContext => ({
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  actor: { kind: "user", userId },
  correlationId: "019ae000-0000-7000-8000-000000000c75" as CallContext["correlationId"],
});
const pm = as(fx.user.pm.id);
const dev = as(fx.user.developer.id);
const projectId = fx.project.chainVault.id;

async function setup(tx: Tx) {
  const target = await seedWatcherTarget(tx);
  const [rule] = await tx
    .insert(alertRules)
    .values({
      projectId: target.projectId,
      registryEntryId: target.entry.id,
      artifactId: target.artifactId,
      name: "High event volume",
      severity: "warning",
      contractName: "Escrow",
      contractAddress: target.entry.address,
      eventSignature: "Released(uint256)",
      threshold: 1n,
      windowMinutes: 60,
      enabled: true,
      defaultRecipients: false,
      createdByUserId: fx.user.pm.id,
    })
    .returning();
  await tx.insert(alertRuleRecipients).values({ ruleId: rule!.id, userId: fx.user.developer.id });
  const source = new AlertRuleSourceAdapter(new AlertRulesRepository());
  const repository = new AlertsRepository();
  const evaluation = (await source.findLockedInTx(tx, pm, rule!.id))!;
  const alert = await repository.createInTx(tx, evaluation, new Date("2026-12-20T10:30:00Z"));
  const database = {
    withTransaction: <T>(op: (inner: Tx) => Promise<T>) =>
      tx.transaction((inner) => op(inner as Tx)),
  } as DatabaseService;
  const notifications = new NotificationStandIn();
  const service = new AlertHandlingService(
    database,
    repository,
    source,
    realPermissions(tx),
    realLifecycle(tx),
    realAudit(tx),
    notifications,
  );
  const history = () =>
    tx
      .select()
      .from(alertStatusHistory)
      .where(eq(alertStatusHistory.alertId, alert.id))
      .orderBy(alertStatusHistory.createdAt, alertStatusHistory.id);
  const audits = async () =>
    (
      await tx.execute<{ action: string }>(
        sql`select action from platform.audit_events where resource_id=${alert.id} order by occurred_at, id`,
      )
    ).rows.map((row) => row.action);
  const state = async () =>
    (await tx.select({ state: alerts.state }).from(alerts).where(eq(alerts.id, alert.id)))[0]!
      .state;
  return { alert, evaluation, repository, service, notifications, history, audits, state };
}

it("[AC-M3.7.F03-03] acknowledge, resolve with a note, then reopen: each step is in the history", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const id = t.alert.id;
    await t.service.handle(dev, projectId, id, "acknowledge", {
      expectedState: "open",
      note: null,
    });
    await t.service.handle(pm, projectId, id, "resolve", {
      expectedState: "acknowledged",
      note: "Fixed by pausing the vault.",
    });
    await t.service.handle(pm, projectId, id, "reopen", { expectedState: "resolved", note: null });
    expect(await t.state()).toBe("open");
    expect((await t.history()).map((h) => [h.fromState, h.toState, h.actorUserId, h.note])).toEqual(
      [
        ["open", "acknowledged", fx.user.developer.id, null],
        ["acknowledged", "resolved", fx.user.pm.id, "Fixed by pausing the vault."],
        ["resolved", "open", fx.user.pm.id, null],
      ],
    );
  }));

it("[AC-M3.7.F03-04] each step writes its catalogue audit action in the same transaction", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const id = t.alert.id;
    await t.service.handle(pm, projectId, id, "resolve", { expectedState: "open", note: null });
    await t.service.handle(pm, projectId, id, "reopen", { expectedState: "resolved", note: null });
    await t.service.handle(pm, projectId, id, "acknowledge", {
      expectedState: "open",
      note: null,
    });
    expect(await t.audits()).toEqual([
      "m3.alert.resolved",
      "m3.alert.reopened",
      "m3.alert.acknowledged",
    ]);
  }));

it("[AC-M3.7.F03-02] only reopen notifies, once per reopen, to the rule's recipients", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const id = t.alert.id;
    await t.service.handle(pm, projectId, id, "acknowledge", {
      expectedState: "open",
      note: null,
    });
    await t.service.handle(pm, projectId, id, "resolve", {
      expectedState: "acknowledged",
      note: null,
    });
    expect(t.notifications.publishedOf("alert.triggered")).toHaveLength(0);
    await t.service.handle(pm, projectId, id, "reopen", { expectedState: "resolved", note: null });
    const sent = t.notifications.publishedOf("alert.triggered");
    expect(sent).toHaveLength(1);
    expect(sent[0]!.data).toMatchObject({ alertId: id, reopened: true });
    expect(sent[0]!.hints.namedRecipientUserIds).toEqual([fx.user.developer.id]);
  }));

it.each([
  ["open", "reopen"],
  ["acknowledged", "acknowledge"],
  ["resolved", "resolve"],
] as const)(
  "[AC-M3.7.F03-02] a step that is not allowed from %s (%s) is refused and changes nothing",
  async (from, command) =>
    withRollbackTx(async (tx) => {
      const t = await setup(tx);
      await tx.update(alerts).set({ state: from }).where(eq(alerts.id, t.alert.id));
      await expect(
        t.service.handle(pm, projectId, t.alert.id, command, { expectedState: from, note: null }),
      ).rejects.toMatchObject({ code: "M3_ALERT_TRANSITION_NOT_ALLOWED" });
      expect(await t.state()).toBe(from);
      expect(await t.history()).toHaveLength(0);
      expect(await t.audits()).toHaveLength(0);
    }),
);

it("[AC-M3.7.F03-02] two people act at once: one wins, the other gets a stale refusal", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const id = t.alert.id;
    // Both members loaded the alert while it was Open.
    await t.service.handle(dev, projectId, id, "acknowledge", {
      expectedState: "open",
      note: null,
    });
    await expect(
      t.service.handle(pm, projectId, id, "resolve", { expectedState: "open", note: "late" }),
    ).rejects.toMatchObject({ code: "M3_ALERT_STALE" });
    expect(await t.state()).toBe("acknowledged");
    expect(await t.history()).toHaveLength(1);
  }));

it("[AC-M3.7.F03-02] reopen is refused while another alert of the same rule is unresolved", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.service.handle(pm, projectId, t.alert.id, "resolve", {
      expectedState: "open",
      note: null,
    });
    // A new occurrence after resolution created a second, open alert (ADR-023 r7.4).
    await t.repository.createInTx(tx, t.evaluation, new Date("2026-12-20T12:30:00Z"));
    await expect(
      t.service.handle(pm, projectId, t.alert.id, "reopen", {
        expectedState: "resolved",
        note: null,
      }),
    ).rejects.toMatchObject({ code: "M3_ALERT_TRANSITION_NOT_ALLOWED" });
    expect(t.notifications.publishedOf("alert.triggered")).toHaveLength(0);
  }));

it("[AC-M3.7.F03-02] a member without alert.handle, an outsider and an archived project are refused", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const id = t.alert.id;
    const input = { expectedState: "open" as const, note: null };
    await expect(
      t.service.handle(as(fx.user.owner.id), projectId, id, "acknowledge", input),
    ).rejects.toHaveProperty("code", "M5_FORBIDDEN");
    await expect(
      t.service.handle(as(fx.user.member.id), projectId, id, "acknowledge", input),
    ).rejects.toHaveProperty("code", "PLATFORM_NOT_FOUND");
    await tx.execute(
      sql`update platform.projects set archived_at=now(), archived_by_user_id=${fx.user.pm.id} where id=${projectId}`,
    );
    await expect(t.service.handle(pm, projectId, id, "acknowledge", input)).rejects.toMatchObject({
      code: "M5_PROJECT_ARCHIVED",
    });
    expect(await t.state()).toBe("open");
    expect(await t.history()).toHaveLength(0);
  }));

it("[AC-M3.7.F03-03] the history refuses a note over 1000 characters", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await expect(
      t.service.handle(pm, projectId, t.alert.id, "acknowledge", {
        expectedState: "open",
        note: "x".repeat(1001),
      }),
    ).rejects.toBeDefined();
    expect(await t.state()).toBe("open");
  }));

it("[AC-M3.7.F03-03] the status history is append-only for the app role", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.service.handle(pm, projectId, t.alert.id, "acknowledge", {
      expectedState: "open",
      note: "Looking.",
    });
    for (const statement of [
      sql`UPDATE monitor.alert_status_history SET note = 'changed'`,
      sql`DELETE FROM monitor.alert_status_history`,
      sql`TRUNCATE monitor.alert_status_history`,
    ])
      await expectPgError(tx, (sp) => sp.execute(statement), "42501");
    expect((await t.history()).map((h) => h.note)).toEqual(["Looking."]);
  }));
