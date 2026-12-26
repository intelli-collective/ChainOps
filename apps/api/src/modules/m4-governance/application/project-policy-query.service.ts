import { Inject, Injectable } from "@nestjs/common";
import { m5, type CallContext, type ProjectId } from "@chainops/contracts";
import { desc, eq } from "drizzle-orm";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { policyVersions } from "../infra/tables/policy-versions.table.js";
import type { ProjectPolicy } from "../http/project-policy.schema.js";
import { assertProjectVisible, scanNotFound } from "./project-visibility.js";

@Injectable()
export class ProjectPolicyQueryService {
  constructor(
    private readonly database: DatabaseService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly projects: m5.ProjectLifecycleService,
  ) {}

  async get(ctx: CallContext, projectId: ProjectId): Promise<ProjectPolicy> {
    await assertProjectVisible(
      { permissions: this.permissions, projects: this.projects },
      ctx,
      projectId,
    );
    let row;
    try {
      [row] = await this.database.db
        .select()
        .from(policyVersions)
        .where(eq(policyVersions.projectId, projectId))
        .orderBy(desc(policyVersions.version))
        .limit(1);
    } catch (cause) {
      throw new UnavailableError("database", { cause });
    }
    if (!row) throw scanNotFound("Release policy not found.");
    const resource = {
      type: "project",
      id: projectId,
      projectId,
      organizationId: ctx.organizationId,
    } as const;
    const [edit, toggle] = await Promise.all([
      this.permissions.can(ctx, "policy.edit", resource),
      this.permissions.can(ctx, "policy.requireHumanApproval.edit", resource),
    ]);
    return {
      policyVersionId: row.id,
      policyVersion: row.version,
      policy: {
        blockOnSeverities: row.rules.blockOnSeverities,
        reviewOnSeverities: row.rules.reviewOnSeverities,
        extraRules: row.rules.extraRules,
        requireHumanApproval: row.requireHumanApproval,
      },
      createdAt: row.createdAt.toISOString(),
      canEdit: edit.allowed,
      canChangeHumanApproval: toggle.allowed,
    };
  }
}
