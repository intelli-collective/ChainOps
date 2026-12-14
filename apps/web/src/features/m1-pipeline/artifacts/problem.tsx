"use client";
import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { ErrorPanel } from "#ui/screen-states";

/** A failed artifact read: the server's problem by its code, with a retry only if it can help. */
export function Problem({
  error,
  retry,
  title = "Artifacts could not be loaded",
}: {
  readonly error: unknown;
  readonly retry: () => void;
  readonly title?: string;
}): ReactNode {
  const action = (
    <Button variant="secondary" onClick={retry}>
      Try again
    </Button>
  );
  if (
    error instanceof ApiResponseError &&
    error.problem &&
    typeof error.problem === "object" &&
    "code" in error.problem
  ) {
    const gone = error.response.status === 404 || error.response.status === 403;
    return (
      <ErrorDisplay problem={error.problem as ProblemDetails} action={gone ? undefined : action} />
    );
  }
  return <ErrorPanel title={title} message="Try again shortly." action={action} />;
}
