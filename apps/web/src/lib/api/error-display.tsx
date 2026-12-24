import type { ReactNode } from "react";
import type { ErrorCode, ReasonCode } from "@chainops/contracts";
import { Denied, ErrorPanel } from "#ui/screen-states";
import { ApiResponseError } from "#api/response-error";

// C-037 shapes are declared in contracts.d.ts but not exported by the runtime
// package yet. Keep the web adapter local; no shared contract is changed here.
export type ProblemDetails = {
  readonly status: number;
  readonly code: string;
  readonly detail: string;
  readonly correlationId: string;
  readonly errors?: readonly { readonly path: string; readonly message: string }[];
  readonly denialReasons?: readonly { readonly code: string; readonly message: string }[];
};
/** Keys are Rule-0 codes (contracts.d.ts §17), so a misspelt code in a module's table fails to compile. */
export type ErrorMessageTable = Readonly<Partial<Record<ErrorCode | ReasonCode, string>>>;
export type ErrorDisplay = {
  readonly message: string;
  readonly fieldErrors: Readonly<Record<string, string>>;
  readonly reasons: readonly string[];
  readonly correlationId: string | null;
  readonly retryAfterSeconds: number | null;
};

export const platformMessages: ErrorMessageTable = {
  PLATFORM_VALIDATION_FAILED: "Some fields need attention.",
  PLATFORM_NOT_AUTHENTICATED: "Please sign in again.",
  PLATFORM_CSRF_REJECTED:
    "This request was blocked for your safety. Reload the page and try again.",
  PLATFORM_NOT_FOUND: "Not found, or you don't have access.",
  PLATFORM_PAYLOAD_TOO_LARGE: "The upload is too large.",
  PLATFORM_IDEMPOTENCY_IN_PROGRESS: "Still working on your previous request.",
  PLATFORM_IDEMPOTENCY_KEY_REUSED: "Something went wrong.",
  PLATFORM_RATE_LIMITED: "Too many requests. Try again shortly.",
  PLATFORM_INTERNAL_ERROR: "Something went wrong.",
  PLATFORM_UNAVAILABLE: "ChainOps is temporarily unavailable. Try again shortly.",
};

/** The API problem behind a failed call, or undefined when the failure was not an API answer. */
export function problemOf(error: unknown): ProblemDetails | undefined {
  return error instanceof ApiResponseError
    ? (error.problem as ProblemDetails | undefined)
    : undefined;
}

/** Retry-After accepts delta seconds or an HTTP date (API-20). */
export function retryAfterSeconds(value: string | null, now = Date.now()): number | null {
  if (value === null) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isSafeInteger(seconds) ? seconds : null;
  }
  if (!/^[A-Za-z]{3},/.test(trimmed)) return null;
  const timestamp = Date.parse(trimmed);
  return Number.isFinite(timestamp) ? Math.max(0, Math.ceil((timestamp - now) / 1_000)) : null;
}

export function toErrorDisplay(
  problem: ProblemDetails,
  tables: readonly ErrorMessageTable[] = [],
  retryAfter: number | null = null,
): ErrorDisplay {
  const lookup = (code: string) =>
    // The server's code is a plain string at runtime; only own keys of a table can match.
    (
      [...tables, platformMessages].find((table) => Object.hasOwn(table, code)) as
        Readonly<Record<string, string | undefined>> | undefined
    )?.[code];
  const known = lookup(problem.code);
  const fields = Object.create(null) as Record<string, string>;
  for (const error of problem.errors ?? []) {
    fields[error.path] = fields[error.path]
      ? `${fields[error.path]} ${error.message}`
      : error.message;
  }
  return {
    message:
      problem.status === 404 ? platformMessages["PLATFORM_NOT_FOUND"]! : (known ?? problem.detail),
    fieldErrors: fields,
    reasons: (problem.denialReasons ?? []).map((reason) => lookup(reason.code) ?? reason.message),
    correlationId: !known || problem.status >= 500 ? problem.correlationId : null,
    retryAfterSeconds: problem.status === 429 || problem.status === 503 ? retryAfter : null,
  };
}

export function ErrorDisplay({
  problem,
  tables = [],
  retryAfter = null,
  action,
}: {
  readonly problem: ProblemDetails;
  readonly tables?: readonly ErrorMessageTable[];
  readonly retryAfter?: number | null;
  readonly action?: ReactNode;
}) {
  const display = toErrorDisplay(problem, tables, retryAfter);
  const details = (
    <>
      {display.reasons.length > 0 && (
        <ul>
          {display.reasons.map((reason, i) => (
            <li key={i}>{reason}</li>
          ))}
        </ul>
      )}
      {display.retryAfterSeconds !== null && (
        <p>Try again in {display.retryAfterSeconds} seconds.</p>
      )}
      {problem.status === 403 && display.correlationId && (
        <p>
          Reference <code>{display.correlationId}</code>
        </p>
      )}
      {action}
    </>
  );
  return problem.status === 403 ? (
    <Denied title="Forbidden" message={display.message} action={details} />
  ) : (
    <ErrorPanel
      title={problem.status === 404 ? "Not found or no access" : "Request failed"}
      message={display.message}
      correlationId={display.correlationId ?? undefined}
      action={details}
    />
  );
}
