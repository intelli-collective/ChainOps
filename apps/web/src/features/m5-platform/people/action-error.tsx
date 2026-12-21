import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, retryAfterSeconds, type ProblemDetails } from "#api/error-display";
import styles from "./people.module.css";

export function problemOf(error: unknown): ProblemDetails | undefined {
  return error instanceof ApiResponseError
    ? (error.problem as ProblemDetails | undefined)
    : undefined;
}

/** A failed action that is not about a form field: show it by code (API-23), or a plain line. */
export function ActionError({ error }: { readonly error: unknown }) {
  const problem = problemOf(error);
  return (
    <div role="alert">
      {problem ? (
        <ErrorDisplay
          problem={problem}
          retryAfter={retryAfterSeconds(
            error instanceof ApiResponseError ? error.response.headers.get("Retry-After") : null,
          )}
        />
      ) : (
        <p className={styles.summary}>Something went wrong. Try again.</p>
      )}
    </div>
  );
}
