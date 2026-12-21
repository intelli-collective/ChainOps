"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { links } from "@chainops/contracts";
import { afterSignInPath } from "./auth";
import { fetchOrgSlugs, verifyDeps as deps } from "./auth-api";
import { loadVerification, runResend, type Resend, type Verification } from "./verify-email";
import { VerifyEmailView } from "./verify-email-view";

/** `/verify-email?token=…` (#165). */
export function VerifyEmailScreen({ token }: { readonly token?: string }) {
  const router = useRouter();
  const [state, setState] = useState<Verification>({ kind: "loading" });
  const [resend, setResend] = useState<Resend>({ kind: "idle" });
  const [attempt, setAttempt] = useState(0);
  // A link works once, so React running the effect twice must not post it twice.
  const request = useRef<{ attempt: number; result: Promise<Verification> } | undefined>(undefined);

  useEffect(() => {
    let current = true;
    if (request.current?.attempt !== attempt) {
      request.current = { attempt, result: loadVerification(deps, token) };
    }
    void request.current.result.then((next) => {
      if (!current) return;
      setState(next);
      // Drops a spent token from the address bar and from the sign-in return path, so signing in
      // for a new link does not come back to the dead one.
      if (next.kind === "verified" || next.kind === "invalid") {
        window.history.replaceState(null, "", "/verify-email");
      }
    });
    return () => {
      current = false;
    };
  }, [token, attempt]);

  async function sendAgain() {
    if (resend.kind === "pending") return;
    setResend({ kind: "pending" });
    setResend(await runResend(deps));
  }

  async function proceed() {
    try {
      router.push(afterSignInPath(await fetchOrgSlugs(), links.orgProjects));
    } catch {
      // Signed out, the API client has already sent the person to sign-in.
      router.push("/sign-in");
    }
  }

  return (
    <VerifyEmailView
      state={state}
      resend={resend}
      onResend={() => void sendAgain()}
      onRetry={() => {
        setState({ kind: "loading" });
        setAttempt((value) => value + 1);
      }}
      onContinue={() => void proceed()}
    />
  );
}
