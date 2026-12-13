import type { ReactNode } from "react";
import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, retryAfterSeconds, type ProblemDetails } from "#api/error-display";
import { ErrorPanel } from "#ui/screen-states";
import { githubMessages } from "./github";

/** Shows a failed request by its error code (API-23). */
export function ProblemNotice({
  error,
  title,
  action,
}: {
  readonly error: unknown;
  readonly title: string;
  readonly action?: ReactNode;
}) {
  const failed = error instanceof ApiResponseError ? error : undefined;
  return (
    <div role="alert">
      {failed?.problem ? (
        <ErrorDisplay
          problem={failed.problem as ProblemDetails}
          tables={[githubMessages]}
          retryAfter={retryAfterSeconds(failed.response.headers.get("Retry-After"))}
          action={action}
        />
      ) : (
        <ErrorPanel title={title} message="Try again shortly." action={action} />
      )}
    </div>
  );
}
