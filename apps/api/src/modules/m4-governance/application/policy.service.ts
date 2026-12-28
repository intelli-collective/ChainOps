import { Inject, Injectable } from "@nestjs/common";
import {
  m5,
  type CallContext,
  type m4,
  type PermissionDenyReason,
  type PolicyVersionId,
  type ProjectId,
  type Result,
  type Tx,
} from "@chainops/contracts";
import { and, desc, eq } from "drizzle-orm";
import { DatabaseService, type Tx as DatabaseTx } from "../../../platform/db/database.service.js";
import {
  PlatformError,
  UnavailableError,
  ValidationFailedError,
} from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { policyRulesSchema } from "../domain/policy-rules.schema.js";
import { policySaveBody } from "../domain/policy-save.schema.js";
import { policyVersions } from "../infra/tables/policy-versions.table.js";
import {
  PendingEvidenceMissing,
  ReevaluatePendingService,
  type PendingEvidence,
} from "./reevaluate-pending.service.js";

type SaveResult = Result<m4.PolicySaveResult, PermissionDenyReason>;
class SaveRefused extends Error {
  constructor(readonly result: SaveResult) {
    super("Policy save refused");
  }
}

const defaultRules = policyRulesSchema.parse({
  schemaVersion: 1,
  blockOnSeverities: ["high"],
  reviewOnSeverities: ["medium"],
  extraRules: [],
});

class DefaultPolicyMismatchError extends PlatformError {
  constructor() {
    super(
      "PLATFORM_INTERNAL_ERROR",
      "Existing default policy does not match the creation request.",
    );
  }
}

@Injectable()
export class PolicyService implements m4.PolicyService {
  constructor(
    private readonly database: DatabaseService,
    private readonly reevaluation: ReevaluatePendingService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly projects: m5.ProjectLifecycleService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m5.IDEMPOTENCY_STORE) private readonly idempotency: m5.IdempotencyStore,
  ) {}
  async createDefaultInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<{ readonly policyVersionId: PolicyVersionId }> {
    // M5 owns project.create authorization and supplies the new project and creator.
    if (ctx.actor.kind !== "user" || (ctx.projectId !== undefined && ctx.projectId !== projectId)) {
      throw new ValidationFailedError([
        {
          path: "projectId",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "Default policy creation requires a user and a matching project scope.",
        },
      ]);
    }

    const databaseTx = tx as DatabaseTx;
    const values = {
      projectId,
      version: 1,
      rules: defaultRules,
      requireHumanApproval: true,
      reevaluatePendingRequested: false,
      createdByUserId: ctx.actor.userId,
    };
    const [inserted] = await databaseTx
      .insert(policyVersions)
      .values(values)
      .onConflictDoNothing({ target: [policyVersions.projectId, policyVersions.version] })
      .returning({ policyVersionId: policyVersions.id });
    if (inserted) return inserted;

    // Under READ COMMITTED a fresh statement can see a concurrent winner. At stricter
    // isolation, PostgreSQL can abort the caller transaction and that error propagates.
    const [existing] = await databaseTx
      .select({ policyVersionId: policyVersions.id })
      .from(policyVersions)
      .where(
        and(
          eq(policyVersions.projectId, projectId),
          eq(policyVersions.version, values.version),
          eq(policyVersions.createdByUserId, values.createdByUserId),
          eq(policyVersions.rules, values.rules),
          eq(policyVersions.requireHumanApproval, values.requireHumanApproval),
          eq(policyVersions.reevaluatePendingRequested, values.reevaluatePendingRequested),
        ),
      );
    if (existing) return existing;

    // A mismatch violates the trusted M5 creation hook's retry invariant.
    throw new DefaultPolicyMismatchError();
  }

  async save(ctx: CallContext, input: m4.PolicySaveInput): Promise<SaveResult> {
    const projectId = input.projectId;
    const missing = () =>
      fail<PermissionDenyReason>("notFound", "PLATFORM_NOT_FOUND", "Project not found.");
    if (ctx.actor.kind !== "user" || ctx.projectId !== projectId) return missing();
    const createdByUserId = ctx.actor.userId;
    const resource = {
      type: "project",
      id: projectId,
      projectId,
      organizationId: ctx.organizationId,
    } as const;
    const parsed = policySaveBody.safeParse({
      basePolicyVersionId: input.basePolicyVersionId,
      policy: input.policy,
      reevaluatePending: input.reevaluatePending,
    });
    if (!(await this.permissions.can(ctx, "project.view", resource)).allowed) return missing();
    if (!parsed.success)
      return fail(
        "invalidInput",
        "M4_POLICY_INVALID",
        "The policy contains unsupported or invalid rules.",
      );
    const saveAttempt = (prefetched: PendingEvidence) => {
      return this.database.withTransaction(async (tx) => {
        const active = await this.projects.assertProjectActiveInTx(tx, ctx, projectId);
        if (!active.ok)
          throw new SaveRefused(
            active.error.code === "M5_PROJECT_ARCHIVED"
              ? fail("conflict", active.error.code, active.error.message)
              : missing(),
          );
        const allowed = await this.permissions.can(ctx, "policy.edit", resource);
        if (!allowed.allowed)
          throw new SaveRefused(
            fail("denied", "M5_FORBIDDEN", "Only a project manager can edit the release policy."),
          );
        const [base] = await tx
          .select()
          .from(policyVersions)
          .where(
            and(
              eq(policyVersions.projectId, projectId),
              eq(policyVersions.id, input.basePolicyVersionId),
            ),
          );
        if (!base)
          throw new SaveRefused(
            fail(
              "staleContext",
              "M4_POLICY_VERSION_CONFLICT",
              "The policy changed. Reload and re-apply your change.",
            ),
          );
        const toggled = base.requireHumanApproval !== input.policy.requireHumanApproval;
        if (
          toggled &&
          !(await this.permissions.can(ctx, "policy.requireHumanApproval.edit", resource)).allowed
        ) {
          throw new SaveRefused(
            fail("denied", "M5_FORBIDDEN", "You may not change the human approval setting."),
          );
        }
        const claim = await this.idempotency.claimInTx(tx, ctx, {
          requestKey: input.requestKey,
          operation: "m4.save-policy",
          organizationId: ctx.organizationId,
          projectId,
          resource: { type: "project", id: projectId },
          payload: parsed.data,
        });
        if (claim.kind === "replay") return ok(claim.response as m4.PolicySaveResult);
        if (claim.kind !== "claimed")
          throw new SaveRefused(
            fail(
              "conflict",
              claim.kind === "in_progress"
                ? "PLATFORM_IDEMPOTENCY_IN_PROGRESS"
                : "PLATFORM_IDEMPOTENCY_KEY_REUSED",
              "This request key is already in use.",
            ),
          );
        // Lifecycle locking protects against archive, not another save. The unique
        // (project, version) key below is the final compare-and-set for concurrent saves.
        const [current] = await tx
          .select()
          .from(policyVersions)
          .where(eq(policyVersions.projectId, projectId))
          .orderBy(desc(policyVersions.version))
          .limit(1);
        if (current?.id !== base.id)
          throw new SaveRefused(
            fail(
              "staleContext",
              "M4_POLICY_VERSION_CONFLICT",
              "The policy changed. Reload and re-apply your change.",
            ),
          );
        const { requireHumanApproval, ...ruleFields } = parsed.data.policy;
        const rules = { schemaVersion: 1 as const, ...ruleFields };
        const [saved] = await tx
          .insert(policyVersions)
          .values({
            projectId,
            version: base.version + 1,
            rules,
            requireHumanApproval,
            reevaluatePendingRequested: parsed.data.reevaluatePending,
            createdByUserId,
          })
          .onConflictDoNothing({ target: [policyVersions.projectId, policyVersions.version] })
          .returning();
        if (!saved)
          throw new SaveRefused(
            fail(
              "staleContext",
              "M4_POLICY_VERSION_CONFLICT",
              "The policy changed. Reload and re-apply your change.",
            ),
          );
        const details = { policyVersionId: saved.id, policyVersion: saved.version };
        const event = {
          organizationId: ctx.organizationId,
          projectId,
          resource: { type: "policy_version", id: saved.id } as const,
          detailsSchemaVersion: 1 as const,
        };
        const reevaluated = parsed.data.reevaluatePending
          ? await this.reevaluation.runInTx(tx, ctx, saved, prefetched)
          : { reevaluatedRunIds: [], newlyBlockedRunIds: [] };
        await this.audit.recordInTx(tx, ctx, {
          ...event,
          action: "m4.policy.changed",
          details: {
            ...details,
            previousVersion: base.version,
            changedRules: (Object.keys(ruleFields) as (keyof typeof ruleFields)[]).filter(
              (key) => JSON.stringify(base.rules[key]) !== JSON.stringify(ruleFields[key]),
            ),
          },
        });
        if (toggled)
          await this.audit.recordInTx(tx, ctx, {
            ...event,
            action: "m4.policy.human_approval_changed",
            details: { ...details, from: base.requireHumanApproval, to: requireHumanApproval },
          });
        const result: m4.PolicySaveResult = {
          ...details,
          ...reevaluated,
        };
        if (!(await this.idempotency.completeInTx(tx, ctx, input.requestKey, result)))
          throw new UnavailableError("database");
        return ok(result);
      });
    };

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        if (attempt > 0 && !(await this.permissions.can(ctx, "project.view", resource)).allowed) {
          return missing();
        }
        let prefetched: PendingEvidence = new Map();
        if (
          parsed.data.reevaluatePending &&
          (await this.permissions.can(ctx, "policy.edit", resource)).allowed
        ) {
          try {
            prefetched = await this.reevaluation.prefetch(ctx, projectId);
          } catch {
            // Still enter the transaction to honor completed requests and recheck authorization.
          }
        }

        return await saveAttempt(prefetched);
      } catch (error) {
        if (error instanceof PendingEvidenceMissing) continue;
        if (error instanceof SaveRefused) return error.result;
        if (error instanceof PlatformError) throw error;
        throw new UnavailableError("database", { cause: error });
      }
    }
    return fail(
      "staleContext",
      "M4_POLICY_VERSION_CONFLICT",
      "Runs waiting for approval changed while saving. Try saving again.",
    );
  }
}
