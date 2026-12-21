import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { AuthShell, FailureNotice } from "./auth-shell";
import { verificationMessages, type Resend, type Verification } from "./verify-email";
import styles from "./auth.module.css";

export type VerifyEmailViewProps = {
  readonly state: Verification;
  readonly resend: Resend;
  readonly onResend: () => void;
  readonly onRetry: () => void;
  readonly onContinue: () => void;
};

/** No Figma frame (#165): the sign-in layout with the existing controls. */
export function VerifyEmailView(props: VerifyEmailViewProps) {
  return (
    <AuthShell>
      <div className={styles.form}>
        <Content {...props} />
      </div>
    </AuthShell>
  );
}

function Content({ state, resend, onResend, onRetry, onContinue }: VerifyEmailViewProps) {
  if (state.kind === "loading") {
    return (
      <>
        <h1>Email verification</h1>
        <p className={styles.lead} role="status">
          Checking your link…
        </p>
      </>
    );
  }
  if (state.kind === "verified") {
    return (
      <>
        <h1>Email address confirmed</h1>
        <p className={styles.lead} role="status">
          Your email address is confirmed.
        </p>
        <Button type="button" className={styles.submit} onClick={onContinue}>
          Continue
        </Button>
      </>
    );
  }
  if (state.kind === "unavailable") {
    return (
      <>
        <h1>Email verification</h1>
        <Failure error={state.error} />
        <Button type="button" className={styles.submit} onClick={onRetry}>
          Try again
        </Button>
      </>
    );
  }
  return (
    <>
      <h1>{state.kind === "invalid" ? "Link not valid" : "Confirm your email address"}</h1>
      {state.kind === "invalid" ? (
        <p className={styles.lead} role="alert">
          {verificationMessages["M5_VERIFICATION_TOKEN_INVALID"]} A link works once, for 24 hours,
          and a newer one replaces it. Sign in to get a new one.
        </p>
      ) : (
        <p className={styles.lead}>
          {state.email} is not confirmed yet. Open the link in your email, or send a new one.
        </p>
      )}
      <ResendControl resend={resend} onResend={onResend} />
    </>
  );
}

const RESEND_RESULTS = {
  queued: "We sent a new link. It replaces the older ones.",
  not_needed: "Your email address is already confirmed. You do not need a new link.",
  off: "Email confirmation is turned off here. You do not need a link.",
} as const;

function ResendControl({ resend, onResend }: Pick<VerifyEmailViewProps, "resend" | "onResend">) {
  if (resend.kind === "queued" || resend.kind === "not_needed" || resend.kind === "off") {
    return (
      <p className={styles.lead} role="status">
        {RESEND_RESULTS[resend.kind]}
      </p>
    );
  }
  const pending = resend.kind === "pending";
  return (
    <>
      {resend.kind === "failed" && <Failure error={resend.error} />}
      <Button
        type="button"
        className={styles.submit}
        onClick={onResend}
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? "Sending…" : "Send a new link"}
      </Button>
    </>
  );
}

function Failure({ error }: { readonly error: unknown }) {
  const problem = error instanceof ApiResponseError ? error.problem : undefined;
  return (
    <FailureNotice
      error={error}
      problem={problem as Parameters<typeof FailureNotice>[0]["problem"]}
      summary={[]}
    />
  );
}
