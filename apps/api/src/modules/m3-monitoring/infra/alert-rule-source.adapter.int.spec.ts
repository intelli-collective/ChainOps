import type { AlertRuleId, CallContext, ProjectId, RegistryEntryId } from "@chainops/contracts";
import { expect, it } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import {
  ruleContext as ctx,
  ruleProviders,
  seedRuleTarget,
} from "../../../../test/support/m3/alert-rules.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { createAlertRuleBody } from "../http/alert-rules.schema.js";
import { AlertRulesRepository } from "./alert-rules.repository.js";
import { AlertRuleSourceAdapter } from "./alert-rule-source.adapter.js";

const projectId = fx.project.chainVault.id;
const body = (registryEntryId: string, extra: Record<string, unknown> = {}) =>
  createAlertRuleBody.parse({
    name: "Released volume",
    type: "event",
    severity: "critical",
    registryEntryId,
    eventSignature: "Released(uint256)",
    threshold: "9007199254740993",
    windowMinutes: 15,
    enabled: true,
    recipientEmails: [fx.user.developer.email],
    ...extra,
  });
const source = () => new AlertRuleSourceAdapter(new AlertRulesRepository());

it("[AC-M3.7.F01-01] reads a stored rule with named recipients for evaluation", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const rule = await ruleProviders(tx, id).service.create(ctx, projectId, body(id));
    const found = await source().findLockedInTx(tx, ctx, rule.id as AlertRuleId);
    expect(found).toMatchObject({
      id: rule.id,
      projectId,
      registryEntryId: id,
      version: 1,
      severity: "critical",
      eventSignature: "Released(uint256)",
      threshold: 9007199254740993n,
      windowMinutes: 15,
      enabled: true,
      recipientUserIds: [fx.user.developer.id],
    });
    expect(found!.contractAddress).toBe(found!.contractAddress.toLowerCase());
  }));

it("[AC-M3.7.F01-01] default recipients pass no named hint", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const rule = await ruleProviders(tx, id).service.create(
      ctx,
      projectId,
      body(id, { recipientEmails: [] }),
    );
    expect(
      (await source().findLockedInTx(tx, ctx, rule.id as AlertRuleId))?.recipientUserIds,
    ).toEqual([]);
  }));

it("[AC-M3.7.F01-01] a rule is never read through another project's context", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const rule = await ruleProviders(tx, id).service.create(ctx, projectId, body(id));
    const other: CallContext = {
      ...ctx,
      projectId: "019ae000-0000-7000-8000-000000000998" as ProjectId,
    };
    expect(await source().findLockedInTx(tx, other, rule.id as AlertRuleId)).toBeNull();
    expect(
      await source().findLockedInTx(tx, { ...ctx, projectId: undefined }, rule.id as AlertRuleId),
    ).toBeNull();
  }));

it("[AC-M3.7.F01-03] only enabled rules of the watched contract are evaluated", async () =>
  withRollbackTx(async (tx) => {
    const id = await seedRuleTarget(tx);
    const { service } = ruleProviders(tx, id);
    const on = await service.create(ctx, projectId, body(id, { name: "On" }));
    await service.create(ctx, projectId, body(id, { name: "Off", enabled: false }));
    expect(await source().enabledForTargetInTx(tx, projectId, id)).toEqual([on.id]);
    expect(
      await source().enabledForTargetInTx(
        tx,
        projectId,
        "019ae000-0000-7000-8000-000000000999" as RegistryEntryId,
      ),
    ).toEqual([]);
  }));
