// Error → Problem Details (RFC 9457) mapping (ADR-007 rules 6-8, API-10..14, Error-Codes §1.1).
import { HttpException } from "@nestjs/common";
import {
  ERROR_CATALOGUE,
  type ErrorCode,
  type FailureCategory,
  type Reason,
  type m1,
} from "@chainops/contracts";
import {
  PlatformError,
  ResultFailureError,
  UnavailableError,
  ValidationFailedError,
} from "./platform.error.js";

export const PROBLEM_CONTENT_TYPE = "application/problem+json; charset=utf-8";

/**
 * Seconds a client waits before retrying a 503 (ADR-007 rule 8).
 * ASSUMPTION: the same 10 s as the readiness cache (platform/health); change it here only.
 */
export const UNAVAILABLE_RETRY_AFTER_SECONDS = 10;

export type ProblemStatus = 400 | 401 | 403 | 404 | 409 | 413 | 422 | 429 | 500 | 503;
const PROBLEM_STATUSES: ReadonlySet<number> = new Set([
  400, 401, 403, 404, 409, 413, 422, 429, 500, 503,
]);

/**
 * contracts.d.ts §17 `ProblemDetails` (C-037).
 * ASSUMPTION: mirrored here until C-037 lands in packages/contracts; then this type is
 * replaced by the import. Same members, same names.
 */
export interface ProblemDetails {
  readonly type: `urn:chainops:problem:${string}`;
  readonly title: string;
  readonly status: ProblemStatus;
  readonly detail: string;
  readonly instance: string;
  readonly code: ErrorCode;
  readonly correlationId: string;
  readonly errors?: ReadonlyArray<m1.FieldError>;
  readonly denialReasons?: ReadonlyArray<Reason<string>>;
}

export interface ProblemResponse {
  readonly status: ProblemStatus;
  readonly body: ProblemDetails;
  readonly retryAfterSeconds?: number;
  /** True for 500s: the caller logs the original error with its stack (never in the body). */
  readonly unexpected: boolean;
}

/** Error-Codes §1.1 default mapping, used when the catalogue row has no HTTP status. */
const CATEGORY_STATUS: Readonly<Record<FailureCategory, ProblemStatus>> = {
  invalidInput: 400,
  denied: 403,
  notFound: 404,
  conflict: 409,
  staleContext: 409,
  ineligible: 409,
  outcomeUnknown: 409,
};

/** `type` member: `urn:chainops:problem:<code in lowercase kebab-case>` (ADR-007 rule 6). */
export function problemType(code: ErrorCode): ProblemDetails["type"] {
  return `urn:chainops:problem:${code.toLowerCase().replaceAll("_", "-")}`;
}

/**
 * `title`: short and fixed per code (ADR-007 rule 6).
 * ASSUMPTION: no title table exists, so the title is the code without its owner prefix, in
 * sentence case: M2_RUN_NOT_APPROVED → "Run not approved" (the API-10 example).
 */
export function problemTitle(code: ErrorCode): string {
  const words = code.split("_").slice(1).join(" ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Catalogue status first, then the category default; anything outside API-13 becomes 500. */
export function statusFor(code: ErrorCode, category?: FailureCategory): ProblemStatus {
  const fromCatalogue = ERROR_CATALOGUE[code]?.httpStatus;
  if (fromCatalogue != null && PROBLEM_STATUSES.has(fromCatalogue)) {
    return fromCatalogue as ProblemStatus;
  }
  return category ? CATEGORY_STATUS[category] : 500;
}

/**
 * Nest's own HTTP exceptions (unknown route, unreadable JSON, body too large, a guard that
 * returns false) mapped onto catalogue codes.
 * ASSUMPTION: 403 from a Nest guard maps to M5_FORBIDDEN (the code `can()` refusals use); any
 * status not listed is treated as unexpected (500).
 */
const HTTP_EXCEPTION_CODES: Readonly<Partial<Record<number, ErrorCode>>> = {
  400: "PLATFORM_VALIDATION_FAILED",
  401: "PLATFORM_NOT_AUTHENTICATED",
  403: "M5_FORBIDDEN",
  404: "PLATFORM_NOT_FOUND",
  413: "PLATFORM_PAYLOAD_TOO_LARGE",
  429: "PLATFORM_RATE_LIMITED",
};

/** Fixed, safe sentences for responses whose real cause must stay in the logs (API-14). */
const FIXED_DETAIL: Readonly<Partial<Record<ErrorCode, string>>> = {
  PLATFORM_VALIDATION_FAILED: "Some fields need attention.",
  PLATFORM_NOT_AUTHENTICATED: "Sign in to continue.",
  M5_FORBIDDEN: "You are not allowed to do this.",
  PLATFORM_NOT_FOUND: "Not found, or you don't have access.",
  PLATFORM_PAYLOAD_TOO_LARGE: "The request body is too large.",
  PLATFORM_RATE_LIMITED: "Too many requests. Try again later.",
  PLATFORM_INTERNAL_ERROR: "Something went wrong.",
  PLATFORM_UNAVAILABLE: "ChainOps is temporarily unavailable. Try again shortly.",
};

function detailFor(code: ErrorCode): string {
  return FIXED_DETAIL[code] ?? problemTitle(code);
}

function base(
  code: ErrorCode,
  status: ProblemStatus,
  detail: string,
  instance: string,
  correlationId: string,
): ProblemDetails {
  return {
    type: problemType(code),
    title: problemTitle(code),
    status,
    detail,
    instance,
    code,
    correlationId,
  };
}

/**
 * Turns any thrown value into one Problem Details response. Only messages written for users
 * (Result failures and field errors, BE-18) reach `detail`; every other cause stays in the logs.
 * `instance` is the request path without the query string.
 */
export function toProblemResponse(
  error: unknown,
  instance: string,
  correlationId: string,
): ProblemResponse {
  if (error instanceof ValidationFailedError) {
    const body = base(error.code, 400, detailFor(error.code), instance, correlationId);
    return { status: 400, body: { ...body, errors: error.errors }, unexpected: false };
  }
  if (error instanceof ResultFailureError) {
    const { category, code, message, reasons } = error.failure;
    const status = statusFor(code, category);
    const body = base(code, status, message, instance, correlationId);
    return {
      status,
      body: reasons?.length ? { ...body, denialReasons: reasons } : body,
      unexpected: status === 500,
    };
  }
  if (error instanceof UnavailableError) {
    // 503 whatever the code (Error-Codes §1.1); the dependency and cause are logged, not sent.
    const body = base(error.code, 503, detailFor("PLATFORM_UNAVAILABLE"), instance, correlationId);
    return {
      status: 503,
      body,
      retryAfterSeconds: UNAVAILABLE_RETRY_AFTER_SECONDS,
      unexpected: false,
    };
  }
  if (error instanceof HttpException) {
    const code = HTTP_EXCEPTION_CODES[error.getStatus()];
    if (code) {
      const status = statusFor(code);
      return {
        status,
        body: base(code, status, detailFor(code), instance, correlationId),
        unexpected: false,
      };
    }
  }
  if (error instanceof PlatformError) {
    const status = statusFor(error.code);
    if (status !== 500 && status !== 503) {
      return {
        status,
        body: base(error.code, status, detailFor(error.code), instance, correlationId),
        unexpected: false,
      };
    }
  }
  const code: ErrorCode = "PLATFORM_INTERNAL_ERROR";
  return {
    status: 500,
    body: base(code, 500, detailFor(code), instance, correlationId),
    unexpected: true,
  };
}
