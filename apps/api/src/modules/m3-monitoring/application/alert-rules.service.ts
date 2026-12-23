import { Inject, Injectable } from "@nestjs/common";
import {
  m1,
  m2,
  m5,
  type AlertRuleId,
  type CallContext,
  type ErrorCode,
  type ProjectId,
  type RegistryEntryId,
  type UserId,
} from "@chainops/contracts";
import { z } from "zod";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { alertRuleEvents } from "../domain/alert-rules.js";
import { AlertRulesRepository } from "../infra/alert-rules.repository.js";
import type { alertRules } from "../infra/tables/alert-rules.table.js";
import type {
  AlertRuleDetailView,
  AlertRuleView,
  AlertRulesView,
  AlertRuleTargetsView,
  CreateAlertRuleBody,
  ListAlertRulesQuery,
  UpdateAlertRuleBody,
} from "../http/alert-rules.schema.js";

class RuleFieldError extends ValidationFailedError {
  override readonly code: ErrorCode;
  constructor(
    code: "M3_RULE_INVALID" | "M3_RULE_RECIPIENT_NOT_MEMBER",
    path: string,
    message: string,
  ) {
    super([{ code, path, message }]);
    this.code = code;
  }
}
const view = (row: typeof alertRules.$inferSelect): AlertRuleView => ({
  id: row.id,
  name: row.name,
  description: row.description,
  type: row.type,
  severity: row.severity,
  registryEntryId: row.registryEntryId,
  contractName: row.contractName,
  contractAddress: row.contractAddress,
  eventSignature: row.eventSignature,
  threshold: row.threshold.toString(),
  windowMinutes: row.windowMinutes,
  enabled: row.enabled,
  version: row.version,
  createdAt: row.createdAt.toISOString(),
});
const cursorShape = z.strictObject({ projectId: z.uuidv7(), id: z.uuidv7() });

@Injectable()
export class AlertRulesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly rules: AlertRulesRepository,
    @Inject(m2.REGISTRY_READ_SERVICE) private readonly registry: m2.RegistryReadService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m5.MEMBERS_DIRECTORY) private readonly members: m5.MembersDirectory,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
  ) {}

  async list(
    ctx: CallContext,
    projectId: ProjectId,
    query: ListAlertRulesQuery,
  ): Promise<AlertRulesView> {
    await this.permissions.assertCan(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    let after: AlertRuleId | undefined;
    if (query.cursor) {
      try {
        const decoded = cursorShape.parse(
          JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf8")) as unknown,
        );
        if (decoded.projectId !== projectId) throw new Error("Wrong scope");
        after = decoded.id as AlertRuleId;
      } catch {
        throw new ValidationFailedError([
          {
            path: "cursor",
            code: "PLATFORM_VALIDATION_FAILED",
            message: "Invalid cursor for this project.",
          },
        ]);
      }
    }
    const rows = await this.database.withTransaction((tx) =>
      this.rules.listInTx(tx, projectId, query.limit + 1, after),
    );
    const page = rows.slice(0, query.limit);
    const last = page.at(-1);
    const manage = await this.permissions.can(ctx, "alertRule.manage", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    return {
      items: page.map(view),
      nextCursor:
        rows.length > query.limit && last
          ? Buffer.from(JSON.stringify({ projectId, id: last.id })).toString("base64url")
          : null,
      canManage: manage.allowed,
    };
  }
  async get(
    ctx: CallContext,
    projectId: ProjectId,
    ruleId: AlertRuleId,
  ): Promise<AlertRuleDetailView> {
    const scope = {
      type: "project" as const,
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    };
    await this.permissions.assertCan(ctx, "project.view", scope);
    const found = await this.database.withTransaction(async (tx) => {
      const row = await this.rules.findInTx(tx, projectId, ruleId);
      return row ? { row, named: await this.rules.recipientIdsInTx(tx, ruleId) } : null;
    });
    if (!found)
      throw toProblem({
        category: "notFound",
        code: "PLATFORM_NOT_FOUND",
        message: "Not found, or you don't have access.",
      });
    // Removed users still resolve, so the form shows who was named (M5 history rule).
    const summaries = await this.members.getUserSummaries(ctx, found.named);
    const manage = await this.permissions.can(ctx, "alertRule.manage", scope);
    return {
      ...view(found.row),
      recipientEmails: found.named
        .map((userId) => summaries.get(userId)?.email)
        .filter((email): email is string => Boolean(email))
        .sort(),
      defaultRecipients: found.row.defaultRecipients,
      canManage: manage.allowed,
    };
  }
  async targets(ctx: CallContext, projectId: ProjectId): Promise<AlertRuleTargetsView> {
    await this.permissions.assertCan(ctx, "alertRule.manage", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    const releases = await this.registry.listActiveReleases(ctx, projectId);
    const items = [];
    for (const release of releases) {
      if (!release || release.lifecycle !== "active") continue;
      const artifact = await this.artifacts.get(ctx, release.artifactId);
      if (!artifact.ok) throw toProblem(artifact.error);
      items.push({
        registryEntryId: release.registryEntryId,
        contractName: release.contractName,
        contractAddress: release.contractAddress,
        events: alertRuleEvents(artifact.value.abi),
      });
    }
    return { items };
  }
  async create(
    ctx: CallContext,
    projectId: ProjectId,
    input: CreateAlertRuleBody,
  ): Promise<AlertRuleView> {
    await this.permissions.assertCan(ctx, "alertRule.manage", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    if (ctx.actor.kind !== "user")
      throw toProblem({
        category: "denied",
        code: "M5_FORBIDDEN",
        message: "A person must create the rule.",
      });
    const actorId = ctx.actor.userId;
    // Public providers may read storage/network: finish these reads before the write transaction.
    const target = await this.registry.getReleaseEvidence(
      ctx,
      input.registryEntryId as RegistryEntryId,
    );
    if (!target.ok) throw toProblem(target.error);
    const activeTargets = await this.registry.listActiveReleases(ctx, projectId);
    if (
      target.value.lifecycle !== "active" ||
      !activeTargets.some((release) => release.registryEntryId === target.value.registryEntryId)
    )
      throw new RuleFieldError(
        "M3_RULE_INVALID",
        "registryEntryId",
        "Choose an active Registry contract.",
      );
    const artifact = await this.artifacts.get(ctx, target.value.artifactId);
    if (!artifact.ok) throw toProblem(artifact.error);
    if (
      input.type === "event" &&
      !alertRuleEvents(artifact.value.abi).includes(input.eventSignature)
    )
      throw new RuleFieldError(
        "M3_RULE_INVALID",
        "eventSignature",
        "Choose an event from this contract's ABI.",
      );
    return this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) throw toProblem(active.error);
      const userIds = new Set<UserId>();
      for (const [index, email] of [...new Set(input.recipientEmails)].entries()) {
        const userId = await this.members.findProjectMemberByEmailInTx(tx, ctx, projectId, email);
        if (!userId)
          throw new RuleFieldError(
            "M3_RULE_RECIPIENT_NOT_MEMBER",
            `recipientEmails.${index}`,
            "Recipients must be current members of this project.",
          );
        userIds.add(userId);
      }
      const row = await this.rules.insertInTx(tx, {
        projectId,
        registryEntryId: target.value.registryEntryId,
        artifactId: target.value.artifactId,
        name: input.name,
        description: input.description,
        type: input.type,
        severity: input.severity,
        contractName: target.value.contractName,
        contractAddress: target.value.contractAddress,
        eventSignature: input.type === "event" ? input.eventSignature : null,
        threshold: BigInt(input.threshold),
        windowMinutes: input.windowMinutes,
        enabled: input.enabled,
        defaultRecipients: input.recipientEmails.length === 0,
        version: 1,
        createdByUserId: actorId,
      });
      await this.rules.recipientsInTx(tx, row.id, [...userIds]);
      await this.audit.recordInTx(tx, ctx, {
        action: "m3.alert_rule.changed",
        projectId,
        organizationId: ctx.organizationId,
        resource: { type: "alert_rule", id: row.id },
        detailsSchemaVersion: 1,
        details: {
          ruleId: row.id,
          change: "created",
          ruleVersion: 1,
          changedFields: Object.keys(input),
        },
      });
      return view(row);
    });
  }
  /** Edits create a new rule version; alerts keep their copied text and old version. */
  async update(
    ctx: CallContext,
    projectId: ProjectId,
    ruleId: AlertRuleId,
    input: UpdateAlertRuleBody,
  ): Promise<AlertRuleView> {
    await this.permissions.assertCan(ctx, "alertRule.manage", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    if (ctx.actor.kind !== "user")
      throw toProblem({
        category: "denied",
        code: "M5_FORBIDDEN",
        message: "A person must edit the rule.",
      });
    // Network-capable provider reads finish before the write transaction (BE-12).
    const target = await this.registry.getReleaseEvidence(
      ctx,
      input.registryEntryId as RegistryEntryId,
    );
    if (!target.ok) throw toProblem(target.error);
    const activeTargets = await this.registry.listActiveReleases(ctx, projectId);
    if (
      target.value.lifecycle !== "active" ||
      !activeTargets.some((release) => release.registryEntryId === target.value.registryEntryId)
    )
      throw new RuleFieldError(
        "M3_RULE_INVALID",
        "registryEntryId",
        "Choose an active Registry contract.",
      );
    const artifact = await this.artifacts.get(ctx, target.value.artifactId);
    if (!artifact.ok) throw toProblem(artifact.error);
    if (
      input.type === "event" &&
      !alertRuleEvents(artifact.value.abi).includes(input.eventSignature)
    )
      throw new RuleFieldError(
        "M3_RULE_INVALID",
        "eventSignature",
        "Choose an event from this contract's ABI.",
      );
    return this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) throw toProblem(active.error);
      const locked = await this.rules.findInTx(tx, projectId, ruleId, true);
      if (!locked)
        throw toProblem({
          category: "notFound",
          code: "PLATFORM_NOT_FOUND",
          message: "Not found, or you don't have access.",
        });
      if (locked.version !== input.expectedVersion)
        throw new RuleFieldError(
          "M3_RULE_INVALID",
          "expectedVersion",
          "The rule changed. Refresh and try again.",
        );
      const userIds = new Set<UserId>();
      for (const [index, email] of [...new Set(input.recipientEmails)].entries()) {
        const userId = await this.members.findProjectMemberByEmailInTx(tx, ctx, projectId, email);
        if (!userId)
          throw new RuleFieldError(
            "M3_RULE_RECIPIENT_NOT_MEMBER",
            `recipientEmails.${index}`,
            "Recipients must be current members of this project.",
          );
        userIds.add(userId);
      }
      const next = {
        registryEntryId: target.value.registryEntryId,
        artifactId: target.value.artifactId,
        name: input.name,
        description: input.description,
        type: input.type,
        severity: input.severity,
        contractName: target.value.contractName,
        contractAddress: target.value.contractAddress,
        eventSignature: input.type === "event" ? input.eventSignature : null,
        threshold: BigInt(input.threshold),
        windowMinutes: input.windowMinutes,
        enabled: input.enabled,
        defaultRecipients: userIds.size === 0,
      };
      const before = [...(await this.rules.recipientIdsInTx(tx, ruleId))].sort();
      const after = [...userIds].sort();
      const changedFields = (Object.keys(next) as (keyof typeof next)[]).filter(
        (key) => next[key] !== locked[key],
      ) as string[];
      if (before.join() !== after.join()) changedFields.push("recipientEmails");
      if (!changedFields.length) return view(locked);
      const row = await this.rules.updateInTx(tx, projectId, ruleId, next);
      await this.rules.replaceRecipientsInTx(tx, ruleId, after);
      await this.audit.recordInTx(tx, ctx, {
        action: "m3.alert_rule.changed",
        organizationId: ctx.organizationId,
        projectId,
        resource: { type: "alert_rule", id: ruleId },
        detailsSchemaVersion: 1,
        details: { ruleId, change: "edited", ruleVersion: row.version, changedFields },
      });
      return view(row);
    });
  }
  async setEnabled(
    ctx: CallContext,
    projectId: ProjectId,
    ruleId: AlertRuleId,
    enabled: boolean,
  ): Promise<AlertRuleView> {
    await this.permissions.assertCan(ctx, "alertRule.manage", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    const current = await this.database.withTransaction((tx) =>
      this.rules.findInTx(tx, projectId, ruleId),
    );
    if (!current)
      throw toProblem({
        category: "notFound",
        code: "PLATFORM_NOT_FOUND",
        message: "Not found, or you don't have access.",
      });
    if (enabled) {
      const target = await this.registry.getReleaseEvidence(ctx, current.registryEntryId);
      if (!target.ok) throw toProblem(target.error);
      const activeTargets = await this.registry.listActiveReleases(ctx, projectId);
      if (
        target.value.lifecycle !== "active" ||
        !activeTargets.some((release) => release.registryEntryId === target.value.registryEntryId)
      )
        throw new RuleFieldError(
          "M3_RULE_INVALID",
          "registryEntryId",
          "Choose an active Registry contract.",
        );
      const artifact = await this.artifacts.get(ctx, target.value.artifactId);
      if (!artifact.ok) throw toProblem(artifact.error);
      if (
        current.type === "event" &&
        (!current.eventSignature ||
          !alertRuleEvents(artifact.value.abi).includes(current.eventSignature))
      )
        throw new RuleFieldError(
          "M3_RULE_INVALID",
          "eventSignature",
          "This event no longer exists in the contract ABI.",
        );
      const named = await this.database.withTransaction((tx) =>
        this.rules.recipientIdsInTx(tx, ruleId),
      );
      const members = await this.members.filterCurrentProjectMembers(ctx, projectId, named);
      if (!current.defaultRecipients && (!named.length || members.length !== named.length))
        throw new RuleFieldError(
          "M3_RULE_RECIPIENT_NOT_MEMBER",
          "recipientEmails",
          "Recipients must be current members of this project.",
        );
    }
    return this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) throw toProblem(active.error);
      const locked = await this.rules.findInTx(tx, projectId, ruleId, true);
      if (!locked)
        throw toProblem({
          category: "notFound",
          code: "PLATFORM_NOT_FOUND",
          message: "Not found, or you don't have access.",
        });
      if (locked.version !== current.version)
        throw new RuleFieldError(
          "M3_RULE_INVALID",
          "enabled",
          "The rule changed. Refresh and try again.",
        );
      if (locked.enabled === enabled) return view(locked);
      const row = await this.rules.statusInTx(tx, projectId, ruleId, enabled);
      await this.audit.recordInTx(tx, ctx, {
        action: "m3.alert_rule.changed",
        organizationId: ctx.organizationId,
        projectId,
        resource: { type: "alert_rule", id: ruleId },
        detailsSchemaVersion: 1,
        details: {
          ruleId,
          change: enabled ? "enabled" : "disabled",
          ruleVersion: row.version,
          changedFields: ["enabled"],
        },
      });
      return view(row);
    });
  }
}
