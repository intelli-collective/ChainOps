// @provider platform (lead, packages/contracts)
// @consumers m1, m2, m3, m4, m5, web
// Typed results for expected business outcomes (C-038; contracts.d.ts §3; ADR-002 rule 7).
// The thrown PlatformError classes live in apps/api/src/platform/errors/ (contracts.d.ts §3).
import type { JobId } from "./brands.js";
import type { ErrorCode } from "../errors/error-codes.js";
import type { ReasonCode } from "../errors/reason-codes.js";

/** ADR-002 rule 7 / Backend-Conventions BE-14. `unavailable` is thrown, never returned. */
export const FAILURE_CATEGORY_VALUES = [
  "invalidInput",
  "denied",
  "notFound",
  "conflict",
  "staleContext",
  "ineligible",
  "outcomeUnknown",
] as const;
export type FailureCategory = (typeof FAILURE_CATEGORY_VALUES)[number];

/** One reason entry: code plus a human message (ADR-007 rule 6 `denialReasons`). */
export interface Reason<R extends string = ReasonCode> {
  readonly code: R;
  readonly message: string;
}

/** Failure value of a `Result` (ADR-002 rule 7). */
export interface Failure<R extends string = ReasonCode> {
  readonly category: FailureCategory;
  readonly code: ErrorCode;
  readonly message: string;
  readonly reasons?: ReadonlyArray<Reason<R>>;
}

/** C-038 — Discriminated result for expected business outcomes (ADR-002 rule 7). */
export type Result<T, R extends string = ReasonCode> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: Failure<R> };

/** Value returned when work was only queued (ADR-002 rule 7). */
export interface Accepted {
  readonly accepted: true;
  readonly jobId: JobId;
}
