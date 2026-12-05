// HTTP input validation through Nest 12's Standard Schema support (ADR-002 rule 11, API-11).
// Controllers attach a Zod schema from packages/contracts: `@Body({ schema: approveRunInput })`.
import { StandardSchemaValidationPipe } from "@nestjs/common";
import type { m1 } from "@chainops/contracts";
import { ValidationFailedError } from "../errors/platform.error.js";

/** Same shape as Nest's own `issues` argument (Standard Schema v1). */
interface SchemaIssue {
  readonly message: string;
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> | undefined;
}

/**
 * Most field errors one response carries; the rest are dropped.
 * ASSUMPTION: 50 covers every ChainOps form and keeps a hostile body from growing the response.
 */
export const MAX_FIELD_ERRORS = 50;

/**
 * Standard Schema issues → `errors[]` (ADR-007 rule 6). `path` is dot-joined (`items.0.name`),
 * empty for the whole value.
 * ASSUMPTION: each field error's `code` is PLATFORM_VALIDATION_FAILED, because
 * contracts.d.ts types `FieldError.code` as an `ErrorCode` (Rule 0); the `REQUIRED` in the
 * API-11 example is not in the catalogue.
 */
export function toFieldErrors(issues: ReadonlyArray<SchemaIssue>): m1.FieldError[] {
  return issues.slice(0, MAX_FIELD_ERRORS).map((issue) => ({
    path: (issue.path ?? [])
      .map((segment) => String(typeof segment === "object" ? segment.key : segment))
      .join("."),
    code: "PLATFORM_VALIDATION_FAILED",
    message: issue.message,
  }));
}

/** The global pipe: a failing schema throws ValidationFailedError → 400 Problem Details. */
export function createSchemaValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({
    exceptionFactory: (issues) => new ValidationFailedError(toFieldErrors(issues)),
  });
}
