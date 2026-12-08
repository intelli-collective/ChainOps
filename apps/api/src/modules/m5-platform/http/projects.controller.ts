// POST /api/v1/orgs/{slug}/projects — the project-creation wizard command (C-031, M5.4.F01, #163).
// The caller is always the session user (BE-20); no user ID comes from the client.
import { Body, Controller, Headers, HttpCode, Param, Post } from "@nestjs/common";
import { ApiHeader } from "@nestjs/swagger";
import type { RepositoryId, RequestKey, RunId } from "@chainops/contracts";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { CreateProjectService } from "../application/create-project.service.js";
import { parseIdempotencyKey } from "../application/idempotency.service.js";
import type { AuthenticatedSession } from "../application/session.service.js";
import { type CreateProjectBody, createProjectBody } from "./projects.schema.js";
import { CurrentSession } from "./session.guard.js";

/** ASSUMPTION: M5-internal response shape until the web ticket needs it in contracts. */
export interface CreateProjectResponse {
  readonly projectId: string;
  readonly firstRunId: RunId;
  readonly firstRunNumber: number;
}

@Controller("orgs/:slug/projects")
export class ProjectsController {
  constructor(private readonly createProjects: CreateProjectService) {}

  /**
   * 201 with the new project and its first run. Idempotency-Key is required here: it is the
   * command's `requestKey` (ADR-024 rule 6.4), and the global interceptor answers a replay with
   * the first response (ADR-007 rule 12).
   */
  @Requires("project.create")
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    description: "One UUID per create attempt; a retry with the same key replays the answer.",
    schema: { type: "string", format: "uuid" },
  })
  @Post()
  @HttpCode(201)
  async create(
    @CurrentSession() session: AuthenticatedSession,
    @Param("slug") slug: string,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Body({ schema: createProjectBody }) body: CreateProjectBody,
  ): Promise<CreateProjectResponse> {
    const requestKey = parseIdempotencyKey(idempotencyKey);
    if (!requestKey) {
      throw new ValidationFailedError([
        {
          path: "headers.Idempotency-Key",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "Required: one UUID.",
        },
      ]);
    }
    const result = await this.createProjects.createInOrganization(
      session.userId,
      slug,
      {
        name: body.name,
        ...(body.description === undefined ? {} : { description: body.description }),
        repositoryId: body.repositoryId as RepositoryId,
        pipelineConfig: body.pipelineConfig,
      },
      requestKey as RequestKey,
    );
    if (!result.ok) throw toProblem(result.error);
    return {
      projectId: result.value.projectId,
      firstRunId: result.value.firstRunId,
      firstRunNumber: result.value.firstRunNumber,
    };
  }
}
