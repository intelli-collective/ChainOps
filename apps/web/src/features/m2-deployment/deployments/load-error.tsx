import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { ErrorPanel } from "#ui/screen-states";

/** 401/403/404 mean the data on screen may no longer be the caller's to see. */
export function losesAccess(error: unknown): boolean {
  return error instanceof ApiResponseError && [401, 403, 404].includes(error.response.status);
}

export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const problem =
    error instanceof ApiResponseError ? (error.problem as ProblemDetails | undefined) : undefined;
  const retry = (
    <Button variant="secondary" onClick={onRetry}>
      Try again
    </Button>
  );
  return problem ? (
    <ErrorDisplay problem={problem} action={retry} />
  ) : (
    <ErrorPanel
      title="Deployments could not be loaded"
      message="Try again shortly."
      action={retry}
    />
  );
}
