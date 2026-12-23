"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Mail, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Checkbox, TextInput } from "#ui/fields";
import { Button } from "#ui/button";
import { authDeps as deps, fetchSignUpMode } from "./auth-api";
import {
  authMessages,
  PASSWORD_HINT,
  runSignUp,
  safeReturnPath,
  signUpView,
  validateSignUp,
  withReturnPath,
  type FieldErrors,
  type SignUpDraft,
  type SignUpMode,
} from "./auth";
import { AuthShell, FailureNotice, readFailure } from "./auth-shell";
import { PasswordField } from "./password-field";
import styles from "./auth.module.css";

const FIELDS = ["fullName", "email", "password", "termsAccepted"] as const;
type Field = (typeof FIELDS)[number];

/** M5.2.F01. Layout from finalized Figma 6290:39780. */
export function SignUpForm({ returnTo }: { readonly returnTo?: unknown }) {
  const router = useRouter();
  const returnPath = safeReturnPath(returnTo);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [local, setLocal] = useState<FieldErrors<Field>>({});
  const [error, setError] = useState<unknown>(undefined);
  const [pending, setPending] = useState(false);

  const [mode, setMode] = useState<SignUpMode | undefined>(undefined);
  // A failed lookup leaves the form in place: the server refuses what is not allowed.
  useEffect(() => {
    void fetchSignUpMode().then(setMode, () => undefined);
  }, []);
  const view = signUpView(mode, returnPath);

  const failure = readFailure(error, FIELDS);
  const errorsFor = (field: Field): string[] => [
    ...(local[field] ? [local[field]] : []),
    ...(failure.fields?.get(field) ?? []),
  ];
  const clear = (field: Field) => setLocal((previous) => ({ ...previous, [field]: undefined }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const draft: SignUpDraft = {
      fullName: fullName.trim(),
      email: email.trim(),
      password,
      termsAccepted,
    };
    const problems = validateSignUp(draft);
    setLocal(problems);
    if (Object.keys(problems).length) return;
    setPending(true);
    setError(undefined);
    const outcome = await runSignUp(deps, draft, returnPath);
    if (outcome.kind === "done") router.push(outcome.path);
    else if (outcome.kind === "sign-in-needed") router.push(withReturnPath("/sign-in", returnPath));
    else {
      setError(outcome.error);
      setPending(false);
    }
  }

  if (view !== "form") {
    return (
      <AuthShell>
        <div className={styles.form}>
          <h1>{view === "closed" ? "Sign-up is closed" : "Invitation needed"}</h1>
          <p className={styles.lead} role="status">
            {view === "closed"
              ? authMessages.M5_SIGNUP_CLOSED
              : `${authMessages.M5_SIGNUP_INVITE_REQUIRED} Ask the person who runs this instance to invite you.`}
          </p>
          <p className={styles.switch}>
            Already have an account?{" "}
            <Link href={withReturnPath("/sign-in", returnPath)}>Sign in</Link>
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <form onSubmit={(event) => void submit(event)} noValidate className={styles.form}>
        <h1>Create your account</h1>
        <p className={styles.lead}>Start running your contract releases through ChainOps.</p>
        <div className={styles.iconField}>
          <User className={styles.leadIcon} size={20} aria-hidden="true" />
          <TextInput
            label="Full name"
            name="fullName"
            autoComplete="name"
            placeholder="Ada Lovelace"
            maxLength={200}
            required
            value={fullName}
            errors={errorsFor("fullName")}
            onChange={(event) => {
              clear("fullName");
              setFullName(event.target.value);
            }}
          />
        </div>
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
              clear("email");
              setEmail(event.target.value);
            }}
          />
        </div>
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          required
          description={PASSWORD_HINT}
          value={password}
          errors={errorsFor("password")}
          onChange={(event) => {
            clear("password");
            setPassword(event.target.value);
          }}
        />
        <Checkbox
          label="I agree to the Terms of Service and Privacy Policy."
          description={<Link href="/docs">Read the terms and privacy policy</Link>}
          name="termsAccepted"
          checked={termsAccepted}
          errors={errorsFor("termsAccepted")}
          onChange={(event) => {
            clear("termsAccepted");
            setTermsAccepted(event.target.checked);
          }}
        />
        <FailureNotice
          error={error}
          problem={failure.problem}
          summary={failure.summary}
          handledByFields={failure.fields !== undefined}
        />
        <Button type="submit" disabled={pending} aria-busy={pending} className={styles.submit}>
          {pending ? "Creating account…" : "Create account"}
        </Button>
        <p className={styles.switch}>
          Already have an account?{" "}
          <Link href={withReturnPath("/sign-in", returnPath)}>Sign in</Link>
        </p>
      </form>
    </AuthShell>
  );
}
