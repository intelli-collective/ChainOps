// C-003 call context (ADR-002 rule 8, BE-20..23). `ctx` is built here from the verified session
// and the route's organization and project, or from the job envelope in `forJob()`; never from
// request input, and it carries no roles (`can()` reads current data every time, BE-22).
// Being in the organization or project is checked here only to resolve the scope; what the user
// may do there is the permission service's job.
import { Injectable } from "@nestjs/common";
import type {
  CallContext,
  CorrelationId,
  OrganizationId,
  OrgScope,
  ProjectId,
  SystemComponent,
  UserId,
} from "@chainops/contracts";
import { CallContextFactory as CorrelatedContextFactory } from "../../../platform/context/call-context.factory.js";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { normalizeOrgSlug } from "../domain/org-slug.rules.js";
import { OrganizationsRepository } from "../infra/organizations.repository.js";
import { ProjectsRepository } from "../infra/projects.repository.js";
import type { AuthenticatedSession } from "./session.service.js";

/** Error-Codes.md `PLATFORM_NOT_FOUND`: never says which of "missing" or "not yours". */
const NOT_FOUND_MESSAGE = "Not found, or you don't have access.";

/** What `fromRequest` reads from a request, already extracted by the http layer. */
export interface RequestScope {
  readonly session: AuthenticatedSession;
  /** The `:slug` path parameter, as the client wrote it. */
  readonly organizationSlug?: string;
  /** The `:projectId` path parameter, as the client wrote it. */
  readonly projectId?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

@Injectable()
export class CallContextService {
  constructor(
    private readonly database: DatabaseService,
    private readonly organizations: OrganizationsRepository,
    private readonly projects: ProjectsRepository,
    private readonly correlated: CorrelatedContextFactory,
  ) {}

  /**
   * A user context for the organization (and project) the route names. An organization the user
   * is not in, an unknown slug, a project outside that organization, a deleted project and a
   * malformed ID are all the same 404 (API-06, ADR-020 rule 1.7). Archived projects resolve.
   * Project-only routes resolve their organization through the session user's membership.
   * A route with neither an organization nor a project has no valid scope.
   */
  async forUser(scope: RequestScope): Promise<CallContext> {
    if (scope.organizationSlug === undefined && scope.projectId === undefined) {
      throw new Error("CallContextFactory.fromRequest: the route has no organization parameter");
    }
    const projectId = scope.projectId?.toLowerCase();
    if (projectId !== undefined && !UUID.test(projectId)) throw notFound();

    const resolved = await this.read(async (tx) => {
      if (scope.organizationSlug === undefined) {
        const project = await this.projects.findForUserInTx(
          tx,
          projectId as ProjectId,
          scope.session.userId,
        );
        return (
          project && {
            organizationId: project.organizationId as OrganizationId,
            projectId: project.id as ProjectId,
          }
        );
      }
      const slug = normalizeOrgSlug(scope.organizationSlug);
      const organization = await this.organizations.findBySlugForUserInTx(
        tx,
        slug,
        scope.session.userId,
      );
      if (!organization) return undefined;
      if (projectId === undefined) return { organizationId: organization.id };
      const project = await this.projects.findInTx(tx, {
        organizationId: organization.id,
        projectId: projectId as ProjectId,
      });
      return project && { organizationId: organization.id, projectId: project.id as ProjectId };
    });
    if (!resolved) throw notFound();

    return this.correlated.create({
      actor: { kind: "user", userId: scope.session.userId },
      organizationId: resolved.organizationId,
      ...(resolved.projectId === undefined ? {} : { projectId: resolved.projectId }),
    });
  }

  /**
   * System work with no user. Pure: the caller names its closed `SystemComponent`, and the
   * permission service allows or refuses what that component may do (Permission-Catalogue §5).
   */
  forSystem(
    component: SystemComponent,
    scope: OrgScope & { readonly projectId?: ProjectId },
    correlationId: CorrelationId,
    onBehalfOfUserId?: UserId,
  ): CallContext {
    const organizationId: OrganizationId = scope.organizationId;
    return {
      actor:
        onBehalfOfUserId === undefined
          ? { kind: "system", component }
          : { kind: "system", component, onBehalfOfUserId },
      organizationId,
      correlationId,
      ...(scope.projectId === undefined ? {} : { projectId: scope.projectId }),
    };
  }

  private async read<T>(operation: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.database.db.transaction(async (transaction) =>
        operation(transaction as Tx),
      );
    } catch (error) {
      throw new UnavailableError("database", { cause: error });
    }
  }
}

function notFound(): Error {
  return toProblem({
    category: "notFound",
    code: "PLATFORM_NOT_FOUND",
    message: NOT_FOUND_MESSAGE,
  });
}
