import { sql } from "drizzle-orm";
import { expect, it, vi } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import {
  ruleContext as ctx,
  ruleProviders,
  seedRuleTarget,
} from "../../../../test/support/m3/alert-rules.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { createAlertRuleBody, type CreateAlertRuleBody } from "../http/alert-rules.schema.js";
import type { AlertRuleId, RegistryEntryId } from "@chainops/contracts";

it("[AC-M3.6.F01-01] targets include multiple active families in one environment", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service, registry, evidence } = ruleProviders(tx, id);
    const otherId = "019ae000-0000-7000-8000-000000000999" as RegistryEntryId;
    vi.spyOn(registry, "listActiveReleases").mockResolvedValue([
      evidence,
      { ...evidence, registryEntryId: otherId, contractName: "Other family" },
    ]);
    expect(
      (await service.targets(ctx, projectId)).items.map((item) => item.registryEntryId),
    ).toEqual([id, otherId]);
  }));

const projectId = fx.project.chainVault.id;
const body = (registryEntryId: string) =>
  createAlertRuleBody.parse({
    name: "Released volume",
    type: "event",
    severity: "warning",
    registryEntryId,
    eventSignature: "Released(uint256)",
    threshold: "500",
    windowMinutes: 60,
    enabled: true,
    recipientEmails: [fx.user.developer.email],
  }) as Extract<CreateAlertRuleBody, { type: "event" }>;
/** ADR-023 r6: no eventSignature; create/update/setEnabled must never run ABI validation on it. */
const transactionBody = (registryEntryId: string) =>
  createAlertRuleBody.parse({
    name: "High failed transaction count",
    type: "transaction",
    severity: "warning",
    registryEntryId,
    threshold: "1",
    windowMinutes: 60,
    enabled: true,
    recipientEmails: [fx.user.developer.email],
  }) as Extract<CreateAlertRuleBody, { type: "transaction" }>;

it("[AC-M3.6.F01-04] persists the rule, selected members and real audit atomically", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, body(id));
    expect(row).toMatchObject({
      name: "Released volume",
      threshold: "500",
      version: 1,
      enabled: true,
    });
    const recipients = await tx.execute(
      sql`select user_id from monitor.alert_rule_recipients where rule_id=${row.id}`,
    );
    expect(recipients.rows).toEqual([{ user_id: fx.user.developer.id }]);
    const audits = await tx.execute<{ details: { ruleId: string; change: string } }>(
      sql`select details from platform.audit_events where action='m3.alert_rule.changed'`,
    );
    expect(audits.rows).toHaveLength(1);
    expect(audits.rows[0]!.details).toMatchObject({ ruleId: row.id, change: "created" });
  }));
it("[AC-M3.6.F01-01] duplicate recipient emails become one named recipient", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, {
      ...body(id),
      recipientEmails: [fx.user.developer.email, fx.user.developer.email],
    });
    const recipients = await tx.execute(
      sql`select user_id from monitor.alert_rule_recipients where rule_id=${row.id}`,
    );
    expect(recipients.rows).toHaveLength(1);
  }));
it("[AC-M3.6.F01-01] an org owner outside the project cannot be a named recipient", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    await expect(
      service.create(ctx, projectId, { ...body(id), recipientEmails: [fx.user.owner.email] }),
    ).rejects.toMatchObject({ code: "M3_RULE_RECIPIENT_NOT_MEMBER" });
    expect((await tx.execute(sql`select id from monitor.alert_rules`)).rows).toHaveLength(0);
  }));
it("[AC-M3.6.F01-01] a missing ABI event is refused even for a disabled rule", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    await expect(
      service.create(ctx, projectId, { ...body(id), eventSignature: "Unknown()", enabled: false }),
    ).rejects.toMatchObject({ code: "M3_RULE_INVALID" });
  }));
it("[AC-M3.6.F01-01] readable evidence outside this project's active targets cannot create or enable a rule", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service, registry } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, { ...body(id), enabled: false });
    vi.spyOn(registry, "listActiveReleases").mockResolvedValue([]);
    await expect(service.create(ctx, projectId, body(id))).rejects.toMatchObject({
      code: "M3_RULE_INVALID",
    });
    await expect(
      service.setEnabled(ctx, projectId, row.id as AlertRuleId, true),
    ).rejects.toMatchObject({ code: "M3_RULE_INVALID" });
    expect((await service.list(ctx, projectId, { limit: 25 })).items).toHaveLength(1);
  }));
it("[AC-M3.6.F01-04] no rule or recipient remains when the real audit step fails", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service, audit } = ruleProviders(tx, id);
    const failed = vi
      .spyOn(audit, "recordInTx")
      .mockRejectedValueOnce(new Error("Audit unavailable"));
    await expect(service.create(ctx, projectId, body(id))).rejects.toThrow("Audit unavailable");
    expect((await tx.execute(sql`select id from monitor.alert_rules`)).rows).toHaveLength(0);
    expect(
      (await tx.execute(sql`select rule_id from monitor.alert_rule_recipients`)).rows,
    ).toHaveLength(0);
    failed.mockRestore();
  }));
it("[AC-M3.6.F01-01] current project membership controls writes and reads", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const outsider = { ...ctx, actor: { kind: "user" as const, userId: fx.user.member.id } };
    await expect(service.create(outsider, projectId, body(id))).rejects.toBeDefined();
    await expect(service.list(outsider, projectId, { limit: 25 })).rejects.toBeDefined();
  }));
it("[AC-M3.6.F01-01] archived projects refuse creation but existing rules remain readable", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    await service.create(ctx, projectId, body(id));
    await tx.execute(
      sql`update platform.projects set archived_at=now(),archived_by_user_id=${fx.user.pm.id} where id=${projectId}`,
    );
    await expect(service.create(ctx, projectId, body(id))).rejects.toBeDefined();
    const rows = await service.list(ctx, projectId, { limit: 25 });
    expect(rows.items).toHaveLength(1);
    expect(rows.canManage).toBe(false);
  }));
it("[AC-M3.6.F01-01] defaults remain distinct from an explicitly named recipient list", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, { ...body(id), recipientEmails: [] });
    const saved = await tx.execute(
      sql`select default_recipients from monitor.alert_rules where id=${row.id}`,
    );
    expect(saved.rows).toEqual([{ default_recipients: true }]);
    expect(
      (await tx.execute(sql`select rule_id from monitor.alert_rule_recipients`)).rows,
    ).toHaveLength(0);
  }));
it("[AC-M3.6.F01-01] cursor pages have no repeats and a foreign-scope cursor is invalid", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    await service.create(ctx, projectId, body(id));
    await service.create(ctx, projectId, { ...body(id), name: "Second" });
    const first = await service.list(ctx, projectId, { limit: 1 });
    expect(first.nextCursor).not.toBeNull();
    const second = await service.list(ctx, projectId, { limit: 1, cursor: first.nextCursor! });
    expect(second.items).toHaveLength(1);
    expect(second.items[0]!.id).not.toBe(first.items[0]!.id);
    expect(second.nextCursor).toBeNull();
    await expect(
      service.list(ctx, projectId, {
        limit: 1,
        cursor: Buffer.from(
          JSON.stringify({ projectId: fx.org.chainOpsTeam.id, id: first.items[0]!.id }),
        ).toString("base64url"),
      }),
    ).rejects.toMatchObject({ code: "PLATFORM_VALIDATION_FAILED" });
  }));
it("[AC-M3.6.F02-01] targets expose the selected artifact's full event signatures", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const targets = await service.targets(ctx, projectId);
    expect(targets.items[0]).toMatchObject({ registryEntryId: id, events: ["Released(uint256)"] });
  }));
it("[AC-M3.6.F01-04] repeating a disable changes state and audits it only once", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, body(id));
    await service.setEnabled(ctx, projectId, row.id as AlertRuleId, false);
    await service.setEnabled(ctx, projectId, row.id as AlertRuleId, false);
    const audits = await tx.execute<{ change: string }>(
      sql`select details->>'change' as change from platform.audit_events where action='m3.alert_rule.changed'`,
    );
    expect(audits.rows.map((item) => item.change).sort()).toEqual(["created", "disabled"]);
  }));
it("[AC-M3.6.F01-01] a removed named member prevents re-enabling the rule", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, { ...body(id), enabled: false });
    await tx.execute(
      sql`delete from platform.project_members where project_id=${projectId} and user_id=${fx.user.developer.id}`,
    );
    await expect(
      service.setEnabled(ctx, projectId, row.id as AlertRuleId, true),
    ).rejects.toMatchObject({ code: "M3_RULE_RECIPIENT_NOT_MEMBER" });
  }));
it("[AC-M3.6.F01-01] disabling remains possible when evidence providers are unavailable", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service, registry } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, body(id));
    const lookup = vi
      .spyOn(registry, "getReleaseEvidence")
      .mockRejectedValueOnce(new Error("Unavailable"));
    expect(await service.setEnabled(ctx, projectId, row.id as AlertRuleId, false)).toMatchObject({
      enabled: false,
    });
    expect(lookup).not.toHaveBeenCalled();
    lookup.mockRestore();
  }));

const editOf = (
  row: { id: string; version: number },
  id: RegistryEntryId,
  extra: Record<string, unknown> = {},
) => ({ ...body(id), expectedVersion: row.version, ...extra });

it("[AC-M3.6.F01-04] an edit creates a new rule version with one audit of the changed fields", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, body(id));
    const edited = await service.update(
      ctx,
      projectId,
      row.id as AlertRuleId,
      editOf(row, id, {
        name: "Released volume v2",
        threshold: "900",
        recipientEmails: [fx.user.approverDeveloper.email],
      }),
    );
    expect(edited).toMatchObject({ name: "Released volume v2", threshold: "900", version: 2 });
    const recipients = await tx.execute(
      sql`select user_id from monitor.alert_rule_recipients where rule_id=${row.id}`,
    );
    expect(recipients.rows).toEqual([{ user_id: fx.user.approverDeveloper.id }]);
    const audits = await tx.execute<{ details: Record<string, unknown> }>(
      sql`select details from platform.audit_events where action='m3.alert_rule.changed' order by occurred_at, id`,
    );
    expect(audits.rows.at(-1)!.details).toEqual({
      ruleId: row.id,
      change: "edited",
      ruleVersion: 2,
      changedFields: ["name", "threshold", "recipientEmails"],
    });
  }));

it("[AC-M3.6.F01-04] an edit that changes nothing keeps the version and writes no audit", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, body(id));
    expect(
      (await service.update(ctx, projectId, row.id as AlertRuleId, editOf(row, id))).version,
    ).toBe(1);
    const audits = await tx.execute(
      sql`select id from platform.audit_events where action='m3.alert_rule.changed'`,
    );
    expect(audits.rows).toHaveLength(1);
  }));

it("[AC-M3.6.F01-01] a stale version, a non-member or a missing event cannot edit the rule", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, body(id));
    const ruleId = row.id as AlertRuleId;
    await service.update(ctx, projectId, ruleId, editOf(row, id, { name: "Second" }));
    await expect(
      service.update(ctx, projectId, ruleId, editOf(row, id, { name: "Lost update" })),
    ).rejects.toMatchObject({ code: "M3_RULE_INVALID" });
    const current = { id: row.id, version: 2 };
    await expect(
      service.update(
        ctx,
        projectId,
        ruleId,
        editOf(current, id, { recipientEmails: [fx.user.owner.email] }),
      ),
    ).rejects.toMatchObject({ code: "M3_RULE_RECIPIENT_NOT_MEMBER" });
    await expect(
      service.update(ctx, projectId, ruleId, editOf(current, id, { eventSignature: "Unknown()" })),
    ).rejects.toMatchObject({ code: "M3_RULE_INVALID" });
    expect((await service.get(ctx, projectId, ruleId)).name).toBe("Second");
  }));

it("[AC-M3.6.F01-01] archived projects and other projects cannot edit a rule", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, body(id));
    await expect(
      service.update(
        ctx,
        projectId,
        "019ae000-0000-7000-8000-000000000397" as AlertRuleId,
        editOf(row, id),
      ),
    ).rejects.toMatchObject({ code: "PLATFORM_NOT_FOUND" });
    await tx.execute(sql`update platform.projects set archived_at=now() where id=${projectId}`);
    await expect(
      service.update(ctx, projectId, row.id as AlertRuleId, editOf(row, id, { name: "Archived" })),
    ).rejects.toMatchObject({ code: "M5_PROJECT_ARCHIVED" });
    expect((await service.get(ctx, projectId, row.id as AlertRuleId)).name).toBe("Released volume");
  }));

it("[#252] a Transaction rule skips ABI event validation and stores no event signature", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, transactionBody(id));
    expect(row).toMatchObject({ type: "transaction", eventSignature: null, threshold: "1" });
    const edited = await service.update(ctx, projectId, row.id as AlertRuleId, {
      ...transactionBody(id),
      name: "Even more failed calls",
      expectedVersion: row.version,
    });
    expect(edited).toMatchObject({ type: "transaction", eventSignature: null, version: 2 });
  }));
it("[#252] a Transaction rule can be enabled without any ABI event check", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service, artifacts } = ruleProviders(tx, id);
    const row = await service.create(ctx, projectId, { ...transactionBody(id), enabled: false });
    const lookup = vi.spyOn(artifacts, "get");
    expect(await service.setEnabled(ctx, projectId, row.id as AlertRuleId, true)).toMatchObject({
      enabled: true,
      type: "transaction",
    });
    // The ABI is still read to confirm the Registry target, but never to validate an event.
    expect(lookup).toHaveBeenCalled();
  }));
