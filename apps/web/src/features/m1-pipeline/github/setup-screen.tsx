"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { links } from "@chainops/contracts";
import { type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { TextInput } from "#ui/fields";
import { Loading } from "#ui/screen-states";
import { browser } from "./browser";
import { connectGitHub, openGitHub } from "./connect";
import {
  buildManifest,
  manifestAction,
  readSetupIntent,
  validGitHubOrg,
  webhookUrl,
  type InstallationChoice,
  type SetupIntent,
  type SetupQuery,
} from "./github";
import { fetchSetupConfigured, finishInstall, finishSetup, startSetup } from "./github-api";
import { ProblemNotice } from "./problem-notice";
import { useLeaving } from "./use-leaving";
import styles from "./github.module.css";

function integrationsLink(orgSlug: string | null) {
  return orgSlug ? (
    <Link className={styles.link} href={links.orgIntegrations(orgSlug)}>
      Back to Integrations
    </Link>
  ) : (
    <Link className={styles.link} href="/sign-in">
      Go to ChainOps
    </Link>
  );
}

function SetupForm() {
  const [token, setToken] = useState("");
  const [githubOrg, setGithubOrg] = useState("");
  const [problems, setProblems] = useState<{ token?: string; githubOrg?: string }>({});
  const [error, setError] = useState<unknown>(undefined);
  const [needsTunnel, setNeedsTunnel] = useState(false);
  const [pending, setPending] = useLeaving();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const owner = githubOrg.trim();
    const found = {
      ...(token.trim() ? {} : { token: "Enter the setup token." }),
      ...(owner && !validGitHubOrg(owner)
        ? { githubOrg: "Enter a GitHub organization name." }
        : {}),
    };
    setProblems(found);
    if (Object.keys(found).length) return;
    setPending(true);
    setError(undefined);
    setNeedsTunnel(false);
    try {
      const session = await startSetup(token.trim());
      const origin = browser.origin();
      const hook = webhookUrl(origin, session.webhookProxyUrl);
      if (!hook) {
        setNeedsTunnel(true);
        setPending(false);
        return;
      }
      // App names are unique on all of GitHub; the user can still change it there.
      const suffix = session.state
        .replace(/[^a-z\d]/gi, "")
        .slice(0, 6)
        .toLowerCase();
      browser.rememberSetup(session.state);
      browser.postManifest(
        manifestAction(owner, session.state),
        buildManifest(origin, hook, suffix),
      );
    } catch (failure) {
      setError(failure);
      setPending(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
      <p className={styles.text}>
        Create the GitHub App for this ChainOps install. You do this once. GitHub asks you to
        confirm, then sends you back here.
      </p>
      <TextInput
        label="Setup token"
        name="setupToken"
        type="password"
        autoComplete="off"
        required
        description="The value of CHAINOPS_SETUP_TOKEN in this install's .env file."
        value={token}
        errors={problems.token ? [problems.token] : []}
        onChange={(event) => setToken(event.target.value)}
      />
      <TextInput
        label="GitHub organization (optional)"
        name="githubOrg"
        autoComplete="off"
        description="Leave empty to create the App on your own GitHub account."
        value={githubOrg}
        errors={problems.githubOrg ? [problems.githubOrg] : []}
        onChange={(event) => setGithubOrg(event.target.value)}
      />
      {needsTunnel && (
        <p role="alert" className={styles.problem}>
          GitHub cannot reach this computer. Set CHAINOPS_WEBHOOK_PROXY_URL in .env, restart
          ChainOps and try again.
        </p>
      )}
      {error !== undefined && <ProblemNotice error={error} title="Setup could not start" />}
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {pending ? "Opening GitHub…" : "Create GitHub App ↗"}
      </Button>
    </form>
  );
}

function AppReady() {
  return (
    <>
      <p className={styles.text} role="status">
        The GitHub App is set up. An Org Owner or Admin can now connect GitHub on the
        organization&apos;s Integrations page.
      </p>
      {integrationsLink(null)}
    </>
  );
}

function SetupStart() {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ["m1", "setup", "status"],
    queryFn: ({ signal }) => fetchSetupConfigured(signal),
  });
  if (isPending) return <Loading message="Checking setup…" />;
  if (error) {
    return (
      <ProblemNotice
        error={error}
        title="Setup could not be checked"
        action={
          <Button variant="secondary" onClick={() => void refetch()}>
            Try again
          </Button>
        }
      />
    );
  }
  return data ? <AppReady /> : <SetupForm />;
}

type Organization = { readonly orgId: string; readonly orgSlug: string };

/** GitHub lists several accounts with the App. The choice goes through GitHub's check again. */
function ChooseAccount({
  organization,
  installations,
}: {
  readonly organization: Organization;
  readonly installations: readonly InstallationChoice[];
}) {
  const [pending, setPending] = useLeaving();
  const [error, setError] = useState<unknown>(undefined);

  async function choose(installationId: string) {
    setPending(true);
    setError(undefined);
    try {
      await connectGitHub({ ...organization, installationId });
    } catch (failure) {
      setError(failure);
      setPending(false);
    }
  }

  return (
    <>
      <p className={styles.text}>
        The ChainOps GitHub App is installed on several accounts. Choose the one for this
        organization.
      </p>
      {installations.map(({ githubInstallationId, accountLogin }) => (
        <Button
          key={githubInstallationId}
          variant="secondary"
          disabled={pending}
          onClick={() => void choose(githubInstallationId)}
        >
          {accountLogin}
        </Button>
      ))}
      {error !== undefined && <ProblemNotice error={error} title="GitHub could not be opened" />}
      {integrationsLink(organization.orgSlug)}
    </>
  );
}

type Phase =
  | { readonly kind: "reading" }
  | { readonly kind: "ready" }
  | { readonly kind: "intent"; readonly intent: SetupIntent }
  | {
      readonly kind: "choose";
      readonly organization: Organization;
      readonly installations: readonly InstallationChoice[];
    }
  | { readonly kind: "failed"; readonly error: unknown; readonly orgSlug: string | null };

const STOPPED = {
  requested:
    "Your request was sent to the owners of the GitHub account. After they approve it, open Integrations and connect GitHub again.",
  cancelled: "You cancelled the GitHub install, so nothing was connected. You can try again.",
  unmatched:
    "This GitHub connection was not started in this browser tab, or it has expired. Return to Integrations and try again.",
} as const;

/** M1.1.F01. No Figma frame: built from the shared components (#153). */
export function SetupScreen({ query }: { readonly query: SetupQuery }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: "reading" });
  const started = useRef(false);

  useEffect(() => {
    // The code and state work once, so a second effect run must not send them again.
    if (started.current) return;
    started.current = true;
    const intent = readSetupIntent(query, browser.readInstall(), browser.readSetup());
    if (intent.kind !== "setup") browser.clearQuery();
    setPhase({ kind: "intent", intent });
    if (intent.kind === "finish-install") {
      browser.forgetInstall();
      finishInstall(intent).then(
        (outcome) => {
          const organization = { orgId: intent.orgId, orgSlug: intent.orgSlug };
          if (outcome.kind === "connected") router.push(links.orgIntegrations(intent.orgSlug));
          else if (outcome.kind === "install-required") openGitHub(outcome.githubUrl, organization);
          else {
            const { installations } = outcome;
            setPhase({ kind: "choose", organization, installations });
          }
        },
        (error: unknown) => setPhase({ kind: "failed", error, orgSlug: intent.orgSlug }),
      );
    } else if (intent.kind === "finish-app") {
      finishSetup({ code: intent.code, state: intent.state }).then(
        () => setPhase({ kind: "ready" }),
        (error: unknown) => setPhase({ kind: "failed", error, orgSlug: null }),
      );
    }
  }, [query, router]);

  let content: ReactNode;
  if (phase.kind === "reading") content = <Loading message="Checking setup…" />;
  else if (phase.kind === "ready") content = <AppReady />;
  else if (phase.kind === "failed") {
    const accessProblem =
      phase.error instanceof ApiResponseError &&
      (phase.error.problem as ProblemDetails | undefined)?.code ===
        "M1_INSTALLATION_NOT_ACCESSIBLE";
    content = (
      <>
        <ProblemNotice error={phase.error} title="GitHub could not be connected" />
        <p className={styles.text}>
          {accessProblem
            ? "Check your GitHub permissions and try again."
            : "Try again in a moment."}
        </p>
        {phase.orgSlug ? (
          integrationsLink(phase.orgSlug)
        ) : (
          <a className={styles.link} href="/setup">
            Start setup again
          </a>
        )}
      </>
    );
  } else if (phase.kind === "choose") {
    content = (
      <ChooseAccount organization={phase.organization} installations={phase.installations} />
    );
  } else if (phase.intent.kind === "setup") content = <SetupStart />;
  else if (phase.intent.kind === "install-stopped") {
    const label = phase.intent.reason === "requested" ? "Back to Integrations" : "Try again";
    content = (
      <>
        <p className={styles.text} role="status">
          {STOPPED[phase.intent.reason]}
        </p>
        {phase.intent.orgSlug ? (
          <Link className={styles.link} href={links.orgIntegrations(phase.intent.orgSlug)}>
            {label}
          </Link>
        ) : (
          <a className={styles.link} href="/setup">
            {label}
          </a>
        )}
      </>
    );
  } else content = <Loading message="Connecting GitHub…" />;

  return (
    <main className={styles.page}>
      <div className={styles.setupCard}>
        <Image src="/chainops-brand.png" alt="ChainOps" width={165} height={51} priority />
        <h1>GitHub App setup</h1>
        {content}
      </div>
    </main>
  );
}
