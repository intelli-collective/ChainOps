"use client";

import { useState, type FormEvent } from "react";
import { type FieldErrors } from "./auth";
import { resetDeps as deps } from "./auth-api";
import { runForgot, runReset, validateForgot, validateReset } from "./password-reset";
import { ForgotPasswordView, ResetPasswordView } from "./password-reset-view";

/** `/forgot-password` (#166). */
export function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<FieldErrors<"email">>({});
  const [error, setError] = useState<unknown>(undefined);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const problems = validateForgot({ email });
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setPending(true);
    setError(undefined);
    const outcome = await runForgot(deps, email);
    if (outcome.kind === "sent") setSent(true);
    else setError(outcome.error);
    setPending(false);
  }

  return (
    <ForgotPasswordView
      sent={sent}
      email={email}
      errors={errors}
      error={error}
      pending={pending}
      onEmail={(value) => {
        setErrors({});
        setEmail(value);
      }}
      onSubmit={(event) => void submit(event)}
    />
  );
}

/** `/reset-password?token=…` (#166). */
export function ResetPasswordScreen({ token }: { readonly token?: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<FieldErrors<"password" | "confirm">>({});
  const [error, setError] = useState<unknown>(undefined);
  const [pending, setPending] = useState(false);
  const [state, setState] = useState<"form" | "done" | "invalid">(
    token === undefined || token === "" ? "invalid" : "form",
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const problems = validateReset({ password, confirm });
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setPending(true);
    setError(undefined);
    const outcome = await runReset(deps, token, password);
    if (outcome.kind === "done") setState("done");
    else if (outcome.kind === "invalid") setState("invalid");
    else setError(outcome.error);
    setPending(false);
  }

  return (
    <ResetPasswordView
      state={state}
      password={password}
      confirm={confirm}
      errors={errors}
      error={error}
      pending={pending}
      onPassword={(value) => {
        setErrors((previous) => ({ ...previous, password: undefined }));
        setPassword(value);
      }}
      onConfirm={(value) => {
        setErrors((previous) => ({ ...previous, confirm: undefined }));
        setConfirm(value);
      }}
      onSubmit={(event) => void submit(event)}
    />
  );
}
