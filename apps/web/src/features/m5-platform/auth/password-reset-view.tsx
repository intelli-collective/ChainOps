import type { FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Mail, MailCheck } from "lucide-react";
import { Button } from "#ui/button";
import { TextInput } from "#ui/fields";
import type { FieldErrors } from "./auth";
import { AuthShell, FailureNotice, readFailure } from "./auth-shell";
import { PasswordField } from "./password-field";
import { RESET_TOKEN_INVALID_MESSAGE } from "./password-reset";
import styles from "./auth.module.css";

const BackToSignIn = () => (
  <Link href="/sign-in" className={styles.link} style={{ justifySelf: "start", marginTop: 0 }}>
    <ArrowLeft size={14} aria-hidden="true" /> Back to sign in
  </Link>
);

export type ForgotViewProps = {
  readonly sent: boolean;
  readonly email: string;
  readonly errors: FieldErrors<"email">;
  readonly error: unknown;
  readonly pending: boolean;
  readonly onEmail: (value: string) => void;
  readonly onSubmit: (event: FormEvent) => void;
};

/** M5.2.F03. Content from Figma 6290:43858 (form) and 6290:43872 (check your inbox). */
export function ForgotPasswordView(props: ForgotViewProps) {
  const failure = readFailure(props.error, ["email"] as const);
  if (props.sent) {
    return (
      <AuthShell>
        <div className={styles.form}>
          <MailCheck size={32} aria-hidden="true" />
          <h1>Check your inbox</h1>
          <p className={styles.lead} role="status">
            If an account exists for that email address, you&apos;ll receive a password reset link.
          </p>
          <Link href="/sign-in" className={styles.submit} style={{ textAlign: "center" }}>
            Return to sign in
          </Link>
        </div>
      </AuthShell>
    );
  }
  return (
    <AuthShell>
      <form onSubmit={props.onSubmit} noValidate className={styles.form}>
        <KeyRound size={32} aria-hidden="true" />
        <h1>Reset your password</h1>
        <p className={styles.lead}>
          Enter your email address and we&apos;ll send you a link to reset your password.
        </p>
        <div className={styles.iconField}>
          <Mail className={styles.leadIcon} size={20} aria-hidden="true" />
          <TextInput
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            required
            value={props.email}
            errors={[
              ...(props.errors.email ? [props.errors.email] : []),
              ...(failure.fields?.get("email") ?? []),
            ]}
            onChange={(event) => props.onEmail(event.target.value)}
          />
        </div>
        <FailureNotice
          error={props.error}
          problem={failure.problem}
          summary={failure.summary}
          handledByFields={failure.fields !== undefined}
        />
        <Button
          type="submit"
          disabled={props.pending}
          aria-busy={props.pending}
          className={styles.submit}
        >
          {props.pending ? "Sending…" : "Send reset link →"}
        </Button>
        <BackToSignIn />
      </form>
    </AuthShell>
  );
}

export type ResetViewProps = {
  readonly state: "form" | "done" | "invalid";
  readonly password: string;
  readonly confirm: string;
  readonly errors: FieldErrors<"password" | "confirm">;
  readonly error: unknown;
  readonly pending: boolean;
  readonly onPassword: (value: string) => void;
  readonly onConfirm: (value: string) => void;
  readonly onSubmit: (event: FormEvent) => void;
};

/** No Figma frame (#166): the same layout as the two frames above, with the existing controls. */
export function ResetPasswordView(props: ResetViewProps) {
  const failure = readFailure(props.error, ["password"] as const);
  if (props.state === "done") {
    return (
      <AuthShell>
        <div className={styles.form}>
          <h1>Password updated</h1>
          <p className={styles.lead} role="status">
            Your password was changed and you were signed out everywhere. Sign in with the new one.
          </p>
          <Link href="/sign-in" className={styles.submit} style={{ textAlign: "center" }}>
            Sign in
          </Link>
        </div>
      </AuthShell>
    );
  }
  if (props.state === "invalid") {
    return (
      <AuthShell>
        <div className={styles.form}>
          <h1>Link not valid</h1>
          <p className={styles.lead} role="alert">
            {RESET_TOKEN_INVALID_MESSAGE} A link works once, for 30 minutes, and a newer one
            replaces it.
          </p>
          <Link href="/forgot-password" className={styles.submit} style={{ textAlign: "center" }}>
            Request a new link
          </Link>
          <BackToSignIn />
        </div>
      </AuthShell>
    );
  }
  return (
    <AuthShell>
      <form onSubmit={props.onSubmit} noValidate className={styles.form}>
        <KeyRound size={32} aria-hidden="true" />
        <h1>Choose a new password</h1>
        <p className={styles.lead}>You will be signed out on every device.</p>
        <PasswordField
          label="New password"
          name="password"
          autoComplete="new-password"
          required
          value={props.password}
          errors={[
            ...(props.errors.password ? [props.errors.password] : []),
            ...(failure.fields?.get("password") ?? []),
          ]}
          onChange={(event) => props.onPassword(event.target.value)}
        />
        <PasswordField
          label="Confirm new password"
          name="confirm"
          autoComplete="new-password"
          required
          value={props.confirm}
          errors={props.errors.confirm ? [props.errors.confirm] : []}
          onChange={(event) => props.onConfirm(event.target.value)}
        />
        <FailureNotice
          error={props.error}
          problem={failure.problem}
          summary={failure.summary}
          handledByFields={failure.fields !== undefined}
        />
        <Button
          type="submit"
          disabled={props.pending}
          aria-busy={props.pending}
          className={styles.submit}
        >
          {props.pending ? "Saving…" : "Set new password"}
        </Button>
        <BackToSignIn />
      </form>
    </AuthShell>
  );
}
