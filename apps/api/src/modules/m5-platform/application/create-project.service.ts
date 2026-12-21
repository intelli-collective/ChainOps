// The project-creation wizard command (C-031, ADR-024 rule 6, M5.4.F01, #163): one transaction
// creates the project, makes the creator its PM, runs M1's setup steps and M4's default policy,
// creates the first run and records `m5.project.created`. Any failure leaves nothing behind.
import { Inject, Injectable } from "@nestjs/common";
import {
  type CallContext,
  type Failure,
  m1,
  m4,
  m5,
  type ProjectId,
  type RequestKey,
  type Result,
  type UserId,
} from "@chainops/contracts";
import { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { normalizeOrgSlug } from "../domain/org-slug.rules.js";
import { MembershipRepository } from "../infra/membership.repository.js";
import { OrganizationsRepository } from "../infra/organizations.repository.js";
import { ProjectsRepository } from "../infra/projects.repository.js";

/** Error-Codes.md `PLATFORM_NOT_FOUND`: never says which of "missing" or "not yours". */
const NOT_FOUND_MESSAGE = "Not found, or you don't have access.";

/** What the HTTP route collects; the organization comes from the path, the key from the header. */
export type CreateProjectFields = Omit<
  m5.CreateProjectInput,
  "organizationId" | "requestKey" | "invitations"
>;

/** A step's failure, thrown inside the transaction so that it rolls back, then returned. */
class StepFailed extends Error {
  constructor(readonly failure: Failure<string>) {
    super(failure.code);
  }
}

/**
 * C-031 types the command's failures with `ReasonCode` reasons, while M1's `validatePipelineConfig`
 * gives field reasons as plain strings. They pass through unchanged, so the wizard can show them
 * on their fields. ASSUMPTION: if M1 narrows its reason type, this cast goes away.
 */
const passThrough = (failure: Failure<string>): Result<never> => ({
  ok: false,
  error: failure as Failure,
});

/** Returns the value, or rolls the creation transaction back with the step's failure. */
async function step<T>(pending: Promise<Result<T, string>>): Promise<T> {
  const result = await pending;
  if (!result.ok) throw new StepFailed(result.error);
  return result.value;
}

@Injectable()
export class CreateProjectService implements Pick<m5.ProjectLifecycleCommands, "createProject"> {
  constructor(
    private readonly database: DatabaseService,
    private readonly organizations: OrganizationsRepository,
    private readonly projects: ProjectsRepository,
    private readonly contexts: CallContextFactory,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m1.PROJECT_SETUP_SERVICE) private readonly setup: m1.ProjectSetupService,
    @Inject(m4.POLICY_SERVICE) private readonly policies: m4.PolicyService,
    private readonly memberships: MembershipRepository,
  ) {}

  /**
   * `POST /orgs/{slug}/projects`: finds the organization through the caller's own membership
   * (unknown slug, deleted organization and non-member are the same 404, API-06), then runs
   * `createProject` with a `ctx` built from the session user only (BE-20).
   */
  async createInOrganization(
    userId: UserId,
    slug: string,
    fields: CreateProjectFields,
    requestKey: RequestKey,
  ): Promise<Result<m5.CreateProjectResult>> {
    const organization = await this.database.withTransaction((tx) =>
      this.organizations.findBySlugForUserInTx(tx, normalizeOrgSlug(slug), userId),
    );
    if (!organization) return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
    const ctx = this.contexts.create({
      actor: { kind: "user", userId },
      organizationId: organization.id,
    });
    return this.createProject(ctx, {
      ...fields,
      organizationId: organization.id,
      // Invitations come with the invitations ticket (#163 scope: "members only").
      invitations: [],
      requestKey,
    });
  }

  /**
   * C-031. The M1 reads (repository, `main`, pipeline settings) may call GitHub, so they run
   * before the transaction (BE-12). Inside it, a step that returns a failure or throws rolls the
   * whole creation back (ADR-024 rule 6.2, C-015 "throws on failure").
   * `requestKey` replays are answered by the Idempotency-Key interceptor before this runs
   * (ADR-007 rule 12, ADR-024 rule 6.4).
   */
  async createProject(
    ctx: CallContext,
    input: m5.CreateProjectInput,
  ): Promise<Result<m5.CreateProjectResult>> {
    if (ctx.actor.kind !== "user") {
      return fail("denied", "M5_FORBIDDEN", "Only a person can create a project.");
    }
    const creatorUserId = ctx.actor.userId;
    if (input.organizationId !== ctx.organizationId) {
      return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
    }
    // ASSUMPTION: invitations are refused until the invitations ticket adds T-06 and ADR-027
    // sending; if they arrive earlier, this check moves into the transaction as their step.
    if (input.invitations.length > 0) {
      return fail(
        "invalidInput",
        "PLATFORM_VALIDATION_FAILED",
        "Invitations can't be sent from the wizard yet.",
      );
    }
    const organization: m5.Resource = {
      type: "organization",
      id: input.organizationId,
      organizationId: input.organizationId,
    };
    await this.permissions.assertCan(ctx, "project.create", organization);

    const granted = await this.setup.listGrantedRepositories(ctx, input.organizationId);
    if (!granted.ok) return granted;
    const repository = granted.value.find((r) => r.repositoryId === input.repositoryId);
    if (!repository) {
      return fail(
        "notFound",
        "M1_REPOSITORY_NOT_GRANTED",
        "ChainOps can't access this repository. Grant access in GitHub.",
      );
    }
    const branch = await this.setup.checkReleaseBranch(ctx, input.repositoryId);
    if (!branch.ok) return branch;
    const config = await this.setup.validatePipelineConfig(ctx, input.pipelineConfig);
    if (!config.ok) return passThrough(config.error);

    const name = input.name.trim();
    const description = input.description?.trim() || null;
    try {
      const created = await this.database.withTransaction(async (tx) => {
        // The creator may have been removed or demoted while GitHub was read (#150): hold their
        // membership until commit, then check again. A removal that waits then sees this project.
        await this.memberships.lockOrgMemberInTx(tx, input.organizationId, creatorUserId, "share");
        await this.permissions.assertCan(ctx, "project.create", organization);
        const projectId = await this.projects.insertWithCreatorPmInTx(tx, {
          organizationId: input.organizationId,
          name,
          description,
          // ASSUMPTION: Hardhat is the only Framework in MVP (Shared-Enums §11); the wizard
          // input has no framework field.
          framework: "hardhat",
          creatorUserId,
        });
        if (projectId === "name_taken") {
          throw new StepFailed({
            category: "conflict",
            code: "M5_PROJECT_NAME_TAKEN",
            message: "A project with this name already exists.",
          });
        }
        const projectCtx: CallContext = { ...ctx, projectId };
        await step(
          this.setup.linkRepositoryInTx(tx, projectCtx, {
            projectId,
            repositoryId: input.repositoryId,
          }),
        );
        await step(
          this.setup.createInitialConfigInTx(tx, projectCtx, {
            projectId,
            draft: input.pipelineConfig,
          }),
        );
        await this.policies.createDefaultInTx(tx, projectCtx, projectId);
        // M1 enqueues `m1.execute-run` and records `m1.run.started_manually` in this transaction.
        const firstRun = await step(this.setup.createFirstRunInTx(tx, projectCtx, { projectId }));
        await this.audit.recordInTx(tx, projectCtx, {
          action: "m5.project.created",
          resource: { type: "project", id: projectId },
          organizationId: input.organizationId,
          projectId,
          details: {
            name,
            repositoryId: input.repositoryId,
            repositoryFullName: repository.fullName,
            firstRunId: firstRun.runId,
          },
          detailsSchemaVersion: 1,
        });
        return { projectId, firstRun };
      });
      return ok({
        projectId: created.projectId satisfies ProjectId,
        firstRunId: created.firstRun.runId,
        firstRunNumber: created.firstRun.runNumber,
        invitationIds: [],
      });
    } catch (error) {
      if (error instanceof StepFailed) return passThrough(error.failure);
      throw error;
    }
  }
}
