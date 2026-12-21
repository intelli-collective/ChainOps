"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { links } from "@chainops/contracts";
import { afterSignInPath, withReturnPath } from "../auth/auth";
import { fetchOrgSlugs, signOut } from "../auth/auth-api";
import {
  loadInvitation,
  runAccept,
  runOpenOrganizations,
  runSwitchAccount,
  type AcceptState,
} from "./accept";
import { AcceptInvitationView } from "./accept-view";
import { acceptDeps as deps } from "./invitations-api";

/** `/invitations/accept?token=…` (#187). */
export function AcceptInvitationScreen({ token }: { readonly token?: string }) {
  const router = useRouter();
  const [state, setState] = useState<AcceptState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const returnPath = token
    ? `/invitations/accept?token=${encodeURIComponent(token)}`
    : "/invitations/accept";

  useEffect(() => {
    const controller = new AbortController();
    void loadInvitation(deps, token, controller.signal).then((next) => {
      if (!controller.signal.aborted) setState(next);
    });
    return () => controller.abort();
  }, [token, attempt]);

  const accept = useCallback(async () => {
    if (!token || state.kind !== "ready" || state.pending) return;
    const { preview } = state;
    setState({ kind: "ready", preview, pending: true });
    const outcome = await runAccept(deps, token);
    if (outcome.kind === "accepted") router.push(links.orgProjects(outcome.slug));
    else if (outcome.kind === "closed") setState(outcome);
    else setState({ kind: "ready", preview, error: outcome.error });
  }, [router, state, token]);

  function switchAccount() {
    return runSwitchAccount(
      { signOut, load: (path) => window.location.assign(path) },
      withReturnPath("/sign-in", returnPath),
    );
  }

  // Signed out, the lookup answers 401 and the API client sends the person to sign-in.
  async function openOrganizations() {
    if (state.kind !== "closed") return;
    const { code } = state;
    const outcome = await runOpenOrganizations(fetchOrgSlugs);
    if (outcome.kind === "found") router.push(afterSignInPath(outcome.slugs, links.orgProjects));
    else setState({ kind: "closed", code, error: outcome.error });
  }

  return (
    <AcceptInvitationView
      state={state}
      returnPath={returnPath}
      onAccept={() => void accept()}
      onRetry={() => {
        setState({ kind: "loading" });
        setAttempt((value) => value + 1);
      }}
      onSwitchAccount={() => void switchAccount()}
      onOpenOrganizations={() => void openOrganizations()}
    />
  );
}
