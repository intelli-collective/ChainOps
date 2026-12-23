import type { Address, BlockHash, CallContext, TxHash } from "@chainops/contracts";
import { eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { seedWatcherTarget } from "../../../../test/support/m3/watchers.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { realLifecycle } from "../../../../test/support/m5/lifecycle-real.js";
import { NotificationStandIn } from "../../../../test/support/stand-ins/m5/notification.stand-in.js";
import type { Tx } from "../../../platform/db/database.service.js";
import { WatchersRepository } from "../infra/watchers.repository.js";
import { AlertsRepository } from "../infra/alerts.repository.js";
import { alerts, alertWindows } from "../infra/tables/alerts.table.js";
import { contractEvents } from "../infra/tables/contract-events.table.js";
import { contractTransactions } from "../infra/tables/contract-transactions.table.js";
import { AlertEvaluationService } from "./alert-evaluation.service.js";
import { AlertRulesRepository } from "../infra/alert-rules.repository.js";
import { AlertRuleSourceAdapter } from "../infra/alert-rule-source.adapter.js";
import { TransactionsRepository } from "../infra/transactions.repository.js";
import { alertRuleRecipients, alertRules } from "../infra/tables/alert-rules.table.js";

const ctx: CallContext = {
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  actor: { kind: "system", component: "m3.watcher" },
  correlationId: "019ae000-0000-7000-8000-000000000c01" as CallContext["correlationId"],
};
const start = new Date("2026-12-20T10:00:00Z");
const closed = new Date("2026-12-20T11:00:00Z");
async function setup(tx: Tx) {
  const target = await seedWatcherTarget(tx);
  const watcher = await new WatchersRepository().createInTx(
    tx,
    {
      projectId: target.projectId,
      registryEntryId: target.entry.id,
      environmentId: target.environment.id,
      chainId: 11155111n,
      contractAddress: target.entry.address,
      startBlock: 10n,
      confirmations: 2,
      pollIntervalMs: 2000,
      lagThresholdBlocks: 10,
    },
    { organizationId: ctx.organizationId, artifactId: target.artifactId, contractName: "Escrow" },
    ["Released(uint256)"],
  );
  if (!watcher) throw new Error("Missing fixture watcher");
  // A real #206 rule row, read through the production source under a row lock.
  const [stored] = await tx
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
  const rule = stored!;
  await tx.insert(alertRuleRecipients).values({ ruleId: rule.id, userId: fx.user.developer.id });
  const setRule = async (patch: Partial<typeof alertRules.$inferInsert>) => {
    await tx.update(alertRules).set(patch).where(eq(alertRules.id, rule.id));
  };
  const notifications = new NotificationStandIn();
  const repository = new AlertsRepository();
  const service = new AlertEvaluationService(
    repository,
    new TransactionsRepository(),
    new AlertRuleSourceAdapter(new AlertRulesRepository()),
    notifications,
    realLifecycle(tx),
  );
  let seq = 0;
  const emit = async (time = new Date("2026-12-20T10:30:00Z"), invalidated = false) => {
    seq++;
    await tx.insert(contractEvents).values({
      watcherId: watcher.id,
      eventName: "Released",
      eventSignature: rule.eventSignature,
      txHash: `0x${seq.toString(16).padStart(64, "0")}` as TxHash,
      blockNumber: BigInt(seq),
      blockHash: `0x${"ab".repeat(32)}` as BlockHash,
      logIndex: 0n,
      transactionIndex: 0n,
      blockTime: time,
      rawLog: {},
      decodedParameters: { amount: "42" },
      isInvalidated: invalidated,
      invalidatedAt: invalidated ? new Date() : null,
    });
  };
  const evaluate = (window = start, confirmed = closed) =>
    service.evaluateWindowInTx(tx, ctx, rule.id, window, confirmed);
  return { rule, setRule, notifications, repository, service, emit, evaluate };
}

/** ADR-023 r6: a Transaction rule counts failed direct transactions, never contract_events. */
async function setupTransactionRule(tx: Tx) {
  const target = await seedWatcherTarget(tx);
  const watcher = await new WatchersRepository().createInTx(
    tx,
    {
      projectId: target.projectId,
      registryEntryId: target.entry.id,
      environmentId: target.environment.id,
      chainId: 11155111n,
      contractAddress: target.entry.address,
      startBlock: 10n,
      confirmations: 2,
      pollIntervalMs: 2000,
      lagThresholdBlocks: 10,
    },
    { organizationId: ctx.organizationId, artifactId: target.artifactId, contractName: "Escrow" },
    [],
  );
  if (!watcher) throw new Error("Missing fixture watcher");
  const [stored] = await tx
    .insert(alertRules)
    .values({
      projectId: target.projectId,
      registryEntryId: target.entry.id,
      artifactId: target.artifactId,
      name: "High failed transaction count",
      type: "transaction",
      severity: "warning",
      contractName: "Escrow",
      contractAddress: target.entry.address,
      eventSignature: null,
      threshold: 1n,
      windowMinutes: 60,
      enabled: true,
      defaultRecipients: false,
      createdByUserId: fx.user.pm.id,
    })
    .returning();
  const rule = stored!;
  await tx.insert(alertRuleRecipients).values({ ruleId: rule.id, userId: fx.user.developer.id });
  const notifications = new NotificationStandIn();
  const service = new AlertEvaluationService(
    new AlertsRepository(),
    new TransactionsRepository(),
    new AlertRuleSourceAdapter(new AlertRulesRepository()),
    notifications,
    realLifecycle(tx),
  );
  let seq = 0;
  const emitTx = async (
    status: "success" | "reverted",
    time = new Date("2026-12-20T10:30:00Z"),
  ) => {
    seq++;
    await tx.insert(contractTransactions).values({
      watcherId: watcher.id,
      txHash: `0x${seq.toString(16).padStart(64, "0")}` as TxHash,
      blockNumber: BigInt(seq),
      blockHash: `0x${"ab".repeat(32)}` as BlockHash,
      blockTime: time,
      fromAddress: `0x${"34".repeat(20)}` as Address,
      valueWei: 0n,
      functionSelector: null,
      functionName: null,
      status,
    });
  };
  const evaluate = (window = start, confirmed = closed) =>
    service.evaluateWindowInTx(tx, ctx, rule.id, window, confirmed);
  return { rule, notifications, emitTx, evaluate };
}

it("[#252] more failed transactions than the threshold raise one alert", () =>
  withRollbackTx(async (tx) => {
    const t = await setupTransactionRule(tx);
    await t.emitTx("reverted");
    await t.emitTx("reverted");
    const first = await t.evaluate();
    expect(first.effect).toBe("create");
    expect((await t.evaluate()).effect).toBe("skip");
    expect(await tx.select().from(alerts)).toHaveLength(1);
    expect(t.notifications.publishedOf("alert.triggered")).toHaveLength(1);
  }));
it("[#252] successful transactions never count toward the failed-transaction threshold", () =>
  withRollbackTx(async (tx) => {
    const t = await setupTransactionRule(tx);
    await t.emitTx("success");
    await t.emitTx("success");
    await t.emitTx("success");
    expect((await t.evaluate()).effect).toBe("skip");
    expect(await tx.select().from(alerts)).toHaveLength(0);
    expect(t.notifications.published).toHaveLength(0);
  }));

it("[AC-M3.7.F01-01] creates once, replays inertly and only publishes to named recipients once", () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.emit();
    await t.emit();
    const first = await t.evaluate();
    expect(first.effect).toBe("create");
    expect((await t.evaluate()).effect).toBe("skip");
    expect(await tx.select().from(alerts)).toHaveLength(1);
    expect(t.notifications.publishedOf("alert.triggered")).toHaveLength(1);
    expect(t.notifications.publishedOf("alert.triggered")[0]!.hints.namedRecipientUserIds).toEqual([
      fx.user.developer.id,
    ]);
  }));
it("[AC-M3.7.F01-01] strict threshold, unclosed window and invalidated logs cannot raise alerts", () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.emit();
    await t.emit(start, true);
    expect((await t.evaluate()).effect).toBe("skip");
    await t.emit();
    expect((await t.evaluate(start, new Date("2026-12-20T10:59:59Z"))).effect).toBe("skip");
    expect(await tx.select().from(alerts)).toHaveLength(0);
    expect(t.notifications.published).toHaveLength(0);
  }));
it("[AC-M3.7.F01-01] late events refresh the same window without a second occurrence or notification", () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.emit();
    await t.emit();
    await t.evaluate();
    await t.emit(new Date("2026-12-20T10:50:00Z"));
    await t.evaluate();
    const [row] = await tx.select().from(alerts);
    expect(row!.occurrences).toBe(1n);
    expect(row!.lastTriggeredAt.toISOString()).toBe("2026-12-20T10:50:00.000Z");
    expect((await tx.select().from(alertWindows))[0]!.observedCount).toBe(3n);
    expect(t.notifications.published).toHaveLength(1);
  }));
it.each(["open", "acknowledged"] as const)(
  "[AC-M3.7.F01-01] next matching window groups into %s without notifying",
  (state) =>
    withRollbackTx(async (tx) => {
      const t = await setup(tx);
      await t.emit();
      await t.emit();
      const first = await t.evaluate();
      await tx.update(alerts).set({ state }).where(eq(alerts.id, first.alertId!));
      const next = new Date("2026-12-20T11:30:00Z");
      await t.emit(next);
      await t.emit(next);
      expect((await t.evaluate(next, new Date("2026-12-20T12:00:00Z"))).effect).toBe("group");
      expect((await tx.select().from(alerts))[0]!.occurrences).toBe(2n);
      expect(t.notifications.published).toHaveLength(1);
    }),
);
it("[AC-M3.7.F01-01] resolved alerts remain evidence and a fresh window creates a new alert", () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.emit();
    await t.emit();
    const first = await t.evaluate();
    await tx.update(alerts).set({ state: "resolved" }).where(eq(alerts.id, first.alertId!));
    const next = new Date("2026-12-20T11:30:00Z");
    await t.emit(next);
    await t.emit(next);
    expect((await t.evaluate(next, new Date("2026-12-20T12:00:00Z"))).effect).toBe("create");
    expect(await tx.select().from(alerts)).toHaveLength(2);
    expect(t.notifications.published).toHaveLength(2);
    await t.evaluate();
    expect(t.notifications.published).toHaveLength(2);
  }));
it("[AC-M3.7.F01-01] disabled rules and archived projects never raise alerts", () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.emit();
    await t.emit();
    await t.setRule({ enabled: false });
    expect((await t.evaluate()).effect).toBe("skip");
    await t.setRule({ enabled: true });
    await tx.execute(
      sql`update platform.projects set archived_at=now() where id=${t.rule.projectId}`,
    );
    expect((await t.evaluate()).effect).toBe("skip");
    expect(t.notifications.published).toHaveLength(0);
  }));
it("[AC-M3.7.F01-01] notification enqueue failure rolls back alert and replay marker together", () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.emit();
    await t.emit();
    t.notifications.failWith(new Error("Queue unavailable"));
    await expect(
      tx.transaction((inner) =>
        t.service.evaluateWindowInTx(inner as Tx, ctx, t.rule.id, start, closed),
      ),
    ).rejects.toThrow("Queue unavailable");
    expect(await tx.select().from(alerts)).toHaveLength(0);
    expect(await tx.select().from(alertWindows)).toHaveLength(0);
    t.notifications.failWith(undefined);
    expect((await t.evaluate()).effect).toBe("create");
  }));

it("[AC-M3.7.F01-01] a new rule version has independent window identity and default recipient hints", () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.emit();
    await t.emit();
    await t.evaluate();
    await tx.delete(alertRuleRecipients).where(eq(alertRuleRecipients.ruleId, t.rule.id));
    await t.setRule({ version: 2, defaultRecipients: true });
    expect((await t.evaluate()).effect).toBe("create");
    expect((await t.evaluate()).effect).toBe("skip");
    expect(await tx.select().from(alerts)).toHaveLength(2);
    const notifications = t.notifications.publishedOf("alert.triggered");
    expect(notifications).toHaveLength(2);
    expect(notifications[1]!.hints).toEqual({});
  }));
