import { type ArgumentsHost, Catch, type ExceptionFilter, Logger } from "@nestjs/common";
import { correlationIdFor } from "../context/correlation-id.js";
import { PROBLEM_CONTENT_TYPE, toProblemResponse } from "./problem-details.js";

interface FilterRequest {
  readonly id?: unknown;
  readonly url?: string;
  readonly originalUrl?: string;
  readonly headers: Record<string, string | string[] | undefined>;
}

interface FilterResponse {
  readonly headersSent: boolean;
  status(code: number): FilterResponse;
  setHeader(name: string, value: string): unknown;
  end(body: string): unknown;
}

/**
 * Last step of the request pipeline (ADR-002 rule 10.5): every error becomes
 * `application/problem+json` with `code` and `correlationId` (ADR-007 rule 6, API-10).
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger("platform.errors");

  catch(error: unknown, host: ArgumentsHost): void {
    if (host.getType() !== "http") throw error;
    const http = host.switchToHttp();
    const request = http.getRequest<FilterRequest>();
    const response = http.getResponse<FilterResponse>();

    const correlationId = correlationIdFor(request as never);
    const path = (request.originalUrl ?? request.url ?? "/").split("?")[0] ?? "/";
    const problem = toProblemResponse(error, path, correlationId);

    if (problem.unexpected) {
      // The cause (with its stack) goes to the logs only; secrets are masked there (ADR-009).
      this.logger.error(
        { err: error, event: "http.unexpected_error", correlationId },
        "Unexpected error",
      );
    } else if (problem.status === 503) {
      this.logger.warn(
        { err: error, event: "http.dependency_unavailable", correlationId },
        "Dependency unavailable",
      );
    }

    if (response.headersSent) return;
    response.status(problem.status);
    response.setHeader("content-type", PROBLEM_CONTENT_TYPE);
    if (problem.retryAfterSeconds !== undefined) {
      response.setHeader("retry-after", String(problem.retryAfterSeconds));
    }
    response.end(JSON.stringify(problem.body));
  }
}
