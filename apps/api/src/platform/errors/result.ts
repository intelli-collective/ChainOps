// Result helpers for facades and controllers (C-038, ADR-002 rule 7, BE-13..17).
import type { ErrorCode, Failure, FailureCategory, Reason, Result } from "@chainops/contracts";
import { ResultFailureError } from "./platform.error.js";

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function fail<R extends string>(
  category: FailureCategory,
  code: ErrorCode,
  message: string,
  reasons?: ReadonlyArray<Reason<R>>,
): Result<never, R> {
  return {
    ok: false,
    error: reasons ? { category, code, message, reasons } : { category, code, message },
  };
}

/** BE-17: `if (!r.ok) throw toProblem(r.error)`; the problem filter writes the response. */
export function toProblem(failure: Failure<string>): ResultFailureError {
  return new ResultFailureError(failure);
}
