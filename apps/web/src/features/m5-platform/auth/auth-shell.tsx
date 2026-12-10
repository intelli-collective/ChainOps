import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ApiResponseError } from "#api/response-error";
import { ErrorDisplay, retryAfterSeconds, type ProblemDetails } from "#api/error-display";
import { mapProblemFields } from "../../../components/forms/problem-fields";
import { authMessages } from "./auth";
import styles from "./auth.module.css";

const NAV = [
  { href: "/", label: "Product" },
  { href: "/workflow", label: "Workflow" },
  { href: "/security", label: "Security" },
  { href: "/docs", label: "Docs" },
] as const;

/** Top bar of the Figma frames (6290:39717): logo left, public links in a pill. */
function AuthNav() {
  return (
    <header className={styles.nav}>
      <Link href="/" className={styles.logo}>
        <Image src="/chainops-brand.png" alt="ChainOps" width={165} height={51} priority />
      </Link>
      <nav aria-label="Public" className={styles.menu}>
        {NAV.map((item, index) => (
          <Link
            key={item.href}
            href={item.href}
            className={index === 0 ? styles.menuFirst : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

/** Two-column layout of the Figma Sign in / Sign up frames: brand panel left, form card right. */
export function AuthShell({
  headline,
  points,
  children,
}: {
  readonly headline: string;
  readonly points: readonly string[];
  readonly children: ReactNode;
}) {
  return (
    <div className={styles.screen}>
      <AuthNav />
      <main className={styles.page}>
        <section className={styles.brand} aria-label="About ChainOps">
          {/* Decorative: exported from Figma 6290:39722 (hex mark with orbits). */}
          <Image
            src="/auth-brand-artwork.webp"
            alt=""
            width={1021}
            height={542}
            className={styles.artwork}
            priority
          />
          <h2>{headline}</h2>
          <ul>
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
        <div className={styles.card}>{children}</div>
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
    <div role="alert">
      {problem ? (
        <ErrorDisplay
          problem={problem}
          tables={[authMessages]}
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
