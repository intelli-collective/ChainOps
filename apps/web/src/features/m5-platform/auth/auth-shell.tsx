import type { ReactNode } from "react";
import Image from "next/image";
import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, retryAfterSeconds, type ProblemDetails } from "#api/error-display";
import { mapProblemFields } from "../../../components/forms/problem-fields";
import { authMessages } from "./auth";
import { BrandLink } from "../public/public-shell";
import styles from "./auth.module.css";

/** One message for both screens, so signing in and signing up say the same thing. */
export const AUTH_HEADLINE = "Engineered for reliability.";
export const AUTH_SUBLINE = "Build better. Release with confidence.";

/**
 * Final sign-in and sign-up layout: two equal halves. The left half is the brand panel with the
 * artwork, the right half holds the form. On a phone only the form is shown, under the logo.
 */
export function AuthShell({ children }: { readonly children: ReactNode }) {
  return (
    <div className={styles.screen}>
      <section className={styles.visual} aria-label="About ChainOps">
        <BrandLink className={styles.logo} />
        <div className={styles.art}>
          {/* Decorative artwork from the approved design. */}
          <Image
            src="/landing/auth-art.webp"
            alt=""
            width={836}
            height={594}
            sizes="(max-width: 900px) 0px, 50vw"
            className={styles.artImage}
            priority
          />
        </div>
        <div className={styles.tagline}>
          <h2>{AUTH_HEADLINE}</h2>
          <p>{AUTH_SUBLINE}</p>
        </div>
      </section>
      <main className={styles.formSide}>
        <BrandLink className={styles.mobileLogo} />
        <div className={styles.formWrap}>{children}</div>
      </main>
    </div>
  );
}

/** Splits a failed request into field errors (400 validation) and a general error panel. */
export function readFailure<Path extends string>(error: unknown, paths: readonly Path[]) {
  const problem =
    error instanceof ApiResponseError ? (error.problem as ProblemDetails | undefined) : undefined;
  const feedback = problem ? mapProblemFields(problem, paths) : undefined;
  return {
    problem,
    fields: feedback?.kind === "validation" ? feedback.fields : undefined,
    summary: feedback?.kind === "validation" ? feedback.summary : [],
  };
}

export function FailureNotice({
  error,
  problem,
  summary,
  handledByFields = false,
}: {
  readonly error: unknown;
  readonly handledByFields?: boolean;
  readonly problem: ProblemDetails | undefined;
  readonly summary: readonly string[];
}) {
  if (summary.length > 0) {
    return (
      <div role="alert" className={styles.summary}>
        {summary.map((message, index) => (
          <p key={index}>{message}</p>
        ))}
      </div>
    );
  }
  if (!error || handledByFields) return null;
  return (
    <div role="alert" className={styles.summary}>
      {problem ? (
        <ErrorDisplay
          problem={problem}
          tables={[authMessages]}
          retryAfter={retryAfterSeconds(
            error instanceof ApiResponseError ? error.response.headers.get("Retry-After") : null,
          )}
        />
      ) : (
        <p>Something went wrong. Try again.</p>
      )}
    </div>
  );
}
