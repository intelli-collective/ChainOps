import Link from "next/link";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { withReturnPath } from "../auth/auth";
import { AuthShell, FailureNotice } from "../auth/auth-shell";
import styles from "../auth/auth.module.css";
import { errorCodeOf, invitationMessages, type AcceptState } from "./accept";

export type AcceptViewProps = {
  readonly state: AcceptState;
  /** This page's own path, so sign-in and sign-up come back here. */
  readonly returnPath: string;
  readonly onAccept: () => void;
  readonly onRetry: () => void;
  readonly onSwitchAccount: () => void;
  readonly onOpenOrganizations: () => void;
};

/** No Figma frame (#187): the sign-in layout with the existing controls. */
export function AcceptInvitationView(props: AcceptViewProps) {
  return (
    <AuthShell>
      <div className={styles.form}>
        <Content {...props} />
      </div>
    </AuthShell>
  );
}

function Content({
  state,
  returnPath,
  onAccept,
  onRetry,
  onSwitchAccount,
  onOpenOrganizations,
}: AcceptViewProps) {
  if (state.kind === "loading") {
    return (
      <>
        <h1>Invitation</h1>
        <p className={styles.lead} role="status">
          Checking your invitation…
        </p>
      </>
    );
  }
  if (state.kind === "closed") {
    const used = state.code === "M5_INVITATION_ALREADY_ACCEPTED";
    return (
      <>
        <h1>{used ? "Invitation used" : "Invitation unavailable"}</h1>
        <p className={styles.lead} role="alert">
          {invitationMessages[state.code]}
        </p>
        <Failure error={state.error} />
        {used ? (
          <Button type="button" className={styles.submit} onClick={onOpenOrganizations}>
            Open your organizations
          </Button>
        ) : (
          <p className={styles.switch}>
            <Link href="/sign-in">Go to sign in</Link>
          </p>
        )}
      </>
    );
  }
  if (state.kind === "unavailable") {
    return (
      <>
        <h1>Invitation</h1>
        <Failure error={state.error} />
        <Button type="button" className={styles.submit} onClick={onRetry}>
          Try again
        </Button>
      </>
    );
  }
  const { inviterName, organizationName } = state.preview;
  const mismatch = errorCodeOf(state.error) === "M5_INVITATION_EMAIL_MISMATCH";
  return (
    <>
      <h1>Join {organizationName}</h1>
      <p className={styles.lead}>
        {inviterName ?? "Someone"} invited you to join {organizationName} on ChainOps.
      </p>
      <Failure error={state.error} />
      {mismatch ? (
        <Button type="button" className={styles.submit} onClick={onSwitchAccount}>
          Sign out and use another account
        </Button>
      ) : (
        <Button
          type="button"
          className={styles.submit}
          onClick={onAccept}
          disabled={state.pending}
          aria-busy={state.pending}
        >
          {state.pending ? "Accepting…" : "Accept invitation"}
        </Button>
      )}
      <p className={styles.switch}>
        Use the e-mail address this invitation was sent to.{" "}
        <Link href={withReturnPath("/sign-up", returnPath)}>Create an account</Link> or{" "}
        <Link href={withReturnPath("/sign-in", returnPath)}>sign in</Link>.
      </p>
    </>
  );
}

function Failure({ error }: { readonly error: unknown }) {
  if (error === undefined) return null;
  const message = invitationMessages[errorCodeOf(error) as keyof typeof invitationMessages];
  if (message) {
    return (
      <div role="alert" className={styles.summary}>
        <p>{message}</p>
      </div>
    );
  }
  const problem = error instanceof ApiResponseError ? error.problem : undefined;
  return (
    <FailureNotice
      error={error}
      problem={problem as Parameters<typeof FailureNotice>[0]["problem"]}
      summary={[]}
    />
  );
}
