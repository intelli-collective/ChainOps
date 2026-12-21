"use client";

import { useState, type FormEvent } from "react";
import { Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TextInput } from "#ui/fields";
import { Button } from "#ui/button";
import { authDeps as deps } from "./auth-api";
import {
  runSignIn,
  safeReturnPath,
  validateSignIn,
  withReturnPath,
  type FieldErrors,
} from "./auth";
import { AuthShell, FailureNotice, readFailure } from "./auth-shell";
import { PasswordField } from "./password-field";
import styles from "./auth.module.css";

const FIELDS = ["email", "password"] as const;
type Field = (typeof FIELDS)[number];

/** M5.2.F02. Layout from finalized Figma 6290:39716. */
export function SignInForm({ returnTo }: { readonly returnTo?: unknown }) {
  const router = useRouter();
  const returnPath = safeReturnPath(returnTo);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [local, setLocal] = useState<FieldErrors<Field>>({});
  const [error, setError] = useState<unknown>(undefined);
  const [pending, setPending] = useState(false);

  const failure = readFailure(error, FIELDS);
  const errorsFor = (field: Field): string[] => [
    ...(local[field] ? [local[field]] : []),
    ...(failure.fields?.get(field) ?? []),
  ];

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const problems = validateSignIn({ email, password });
    setLocal(problems);
    if (Object.keys(problems).length) return;
    setPending(true);
    setError(undefined);
    const outcome = await runSignIn(deps, { email: email.trim(), password }, returnPath);
    if (outcome.kind === "done") router.push(outcome.path);
    else {
      if (outcome.kind === "failed") setError(outcome.error);
      setPending(false);
    }
  }

  return (
    <AuthShell>
      <form onSubmit={(event) => void submit(event)} noValidate className={styles.form}>
        <h1>Welcome back</h1>
        <p className={styles.lead}>Sign in to your ChainOps workspace.</p>
        <div className={styles.iconField}>
          <Mail className={styles.leadIcon} size={20} aria-hidden="true" />
          <TextInput
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            required
            value={email}
            errors={errorsFor("email")}
            onChange={(event) => {
              setLocal((previous) => ({ ...previous, email: undefined }));
              setEmail(event.target.value);
            }}
          />
        </div>
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          errors={errorsFor("password")}
          onChange={(event) => {
            setLocal((previous) => ({ ...previous, password: undefined }));
            setPassword(event.target.value);
          }}
        />
        <Link href="/forgot-password" className={styles.link}>
          Forgot password?
        </Link>
        <FailureNotice
          error={error}
          problem={failure.problem}
          summary={failure.summary}
          handledByFields={failure.fields !== undefined}
        />
        <Button type="submit" disabled={pending} aria-busy={pending} className={styles.submit}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
        <p className={styles.switch}>
          New to ChainOps?{" "}
          <Link href={withReturnPath("/sign-up", returnPath)}>Create an account</Link>
        </p>
      </form>
    </AuthShell>
  );
}
