import { Injectable } from "@nestjs/common";
import type { CallContext, m4, PolicyVersionId, ProjectId, Tx } from "@chainops/contracts";
import { and, eq } from "drizzle-orm";
import type { Tx as DatabaseTx } from "../../../platform/db/database.service.js";
import { PlatformError, ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { policyRulesSchema } from "../domain/policy-rules.schema.js";
import { policyVersions } from "../infra/tables/policy-versions.table.js";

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

class PolicySaveUnavailableError extends PlatformError {
  constructor() {
    super("PLATFORM_UNAVAILABLE", "TEMP-STAND-IN: M4 PolicyService.save is not implemented yet");
  }
}

@Injectable()
export class PolicyService implements m4.PolicyService {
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

  save(): Promise<never> {
    return Promise.reject(new PolicySaveUnavailableError());
  }
}
