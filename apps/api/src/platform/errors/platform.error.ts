import type {
  CorrelationId,
  ErrorCode,
  Failure,
  GateDenialReason,
  m1,
  PermissionDenyReason,
  SignerRefusalCode,
} from "@chainops/contracts";

/** Base class of every thrown error (ADR-002 rule 7, BE-15, contracts.d.ts §3). */
export abstract class PlatformError extends Error {
  readonly correlationId?: CorrelationId;

  constructor(
    readonly code: ErrorCode,
    message: string = code,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}

/**
 * Thrown by `PermissionService.assertCan` on a denial (contracts.d.ts §3, ADR-020 rule 1.1).
 * HTTP 403 by default; ADR-020 rule 1.7 (404 / 409 for some reasons) belongs to the M5 guard.
 * ASSUMPTION: the code defaults to M5_FORBIDDEN (Error-Codes.md); a caller may pass another one.
 */
export class ForbiddenError extends PlatformError {
  constructor(
    readonly reason: PermissionDenyReason,
    options?: ErrorOptions & { readonly code?: ErrorCode },
  ) {
    super(options?.code ?? "M5_FORBIDDEN", reason, options);
  }
}

/** Thrown inside a job handler for failures that must not retry (ADR-008 rule 17). */
export class NonRetryableJobError extends PlatformError {}

/**
 * A stored invariant doesn't hold (a duplicate row, a contradictory computed flag, a lost CAS):
 * a bug, not a dependency outage. HTTP 500, not retried, unlike `UnavailableError` (#523). The
 * database answered fine; what it answered is wrong.
 */
export class ConsistencyError extends PlatformError {
  constructor(message: string, options?: ErrorOptions) {
    super("PLATFORM_INTERNAL_ERROR", message, options);
  }
}

export type UnavailableDependency = "database" | "rpc" | "docker" | "github" | "email" | "storage";

/**
 * A dependency is unreachable: HTTP 503 + Retry-After, jobs retry (ADR-002 rule 7, Error-Codes §1.1).
 * ASSUMPTION: the code defaults to PLATFORM_UNAVAILABLE; a module passes its own catalogue code
 * (e.g. M1_RPC_ERROR) when one exists. The HTTP status stays 503 either way.
 */
export class UnavailableError extends PlatformError {
  constructor(
    readonly dependency: UnavailableDependency,
    options?: ErrorOptions & { readonly code?: ErrorCode },
  ) {
    super(options?.code ?? "PLATFORM_UNAVAILABLE", `${dependency} unavailable`, options);
  }
}

/**
 * Body, query or path input failed its schema (ADR-007 rule 8, API-11). Thrown by the
 * validation pipe; the filter answers 400 with `errors[]`.
 * ASSUMPTION: an api-internal class; contracts.d.ts §3 lists no validation error class.
 */
export class ValidationFailedError extends PlatformError {
  constructor(readonly errors: ReadonlyArray<m1.FieldError>) {
    super("PLATFORM_VALIDATION_FAILED", "Some fields need attention.");
  }
}

/**
 * A failed `Result` on its way to the HTTP response (BE-17). Build it with `toProblem()`.
 * ASSUMPTION: api-internal class name; only `toProblem()` is named by the conventions.
 */
export class ResultFailureError extends PlatformError {
  constructor(readonly failure: Failure<string>) {
    super(failure.code, failure.message);
  }
}

/**
 * Thrown by the signer (contracts.d.ts §3, ADR-017 rule 2.2). `code` is M1_SIGNER_UNAVAILABLE for
 * DECRYPTION_FAILED and SIGNER_UNAVAILABLE, else M1_SIGNING_REFUSED (Error-Codes §3.3).
 */
export class SignerError extends PlatformError {
  constructor(
    readonly reason: SignerRefusalCode,
    readonly gateDenialReasons?: ReadonlyArray<GateDenialReason>,
    options?: ErrorOptions,
  ) {
    const unavailable = reason === "DECRYPTION_FAILED" || reason === "SIGNER_UNAVAILABLE";
    super(unavailable ? "M1_SIGNER_UNAVAILABLE" : "M1_SIGNING_REFUSED", reason, options);
  }
}
