"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { links } from "@chainops/contracts";
import { useMyOrganizations } from "#m5/orgs";
import { Button } from "#ui/button";
import { ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import { connectGitHub } from "./connect";
import type { GitHubConnection } from "./github";
import { fetchConnection } from "./github-api";
import { ProblemNotice } from "./problem-notice";
import { useLeaving } from "./use-leaving";
import styles from "./github.module.css";

export const githubKeys = {
  connection: (orgId: string) => ["m1", "orgs", orgId, "github"] as const,
};

const PROBLEMS = {
  removed: {
    title: "GitHub access was removed",
    text: "The ChainOps GitHub App is no longer installed on this account. New pushes do not start runs until GitHub is connected again.",
  },
  suspended: {
    title: "GitHub access is suspended",
    text: "The ChainOps GitHub App is suspended on this account. New pushes do not start runs until it is resumed on GitHub.",
  },
  disconnected: {
    title: null,
    text: "ChainOps lost access to GitHub. New pushes do not start runs until GitHub is connected again.",
  },
} as const;

function problemOf(connection: GitHubConnection): keyof typeof PROBLEMS | null {
  if (connection.status === "not_connected") return null;
  if (connection.liveAccess === "removed" || connection.liveAccess === "suspended") {
    return connection.liveAccess;
  }
  return connection.status === "disconnected" ? "disconnected" : null;
}

function accountLine({ accountLogin, grantedRepositoryCount: count }: GitHubConnection): string {
  if (count === null) return accountLogin ?? "";
  return `${accountLogin} · ${count} ${count === 1 ? "repository" : "repositories"} granted`;
}

function ManageLink({ url }: { readonly url: string }) {
  return (
    <a className={styles.utilityLink} href={url} target="_blank" rel="noreferrer">
      Manage on GitHub ↗
    </a>
  );
}

function GitHubCard({
  orgId,
  orgSlug,
  connection,
}: {
  readonly orgId: string;
  readonly orgSlug: string;
  readonly connection: GitHubConnection;
}) {
  const [pending, setPending] = useLeaving();
  const [error, setError] = useState<unknown>(undefined);
  const problem = problemOf(connection);
  const needsConnect =
    connection.status === "not_connected" || problem === "removed" || problem === "disconnected";

  async function connect() {
    setPending(true);
    setError(undefined);
    try {
      await connectGitHub({ orgId, orgSlug });
    } catch (failure) {
      setError(failure);
      setPending(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="github-heading">
      <h2 id="github-heading">GitHub</h2>
      {connection.status === "not_connected" ? (
        <p className={styles.text}>Not connected</p>
      ) : (
        <div className={styles.statusRow}>
          {problem === "removed" || problem === "suspended" ? (
            <strong className={styles.problem}>{PROBLEMS[problem].title}</strong>
          ) : (
            <StatusBadge domain="connectionStatus" value={connection.status} variant="pill" dot />
          )}
          <span className={styles.account}>{accountLine(connection)}</span>
        </div>
      )}
      <p className={styles.text}>
        {problem
          ? PROBLEMS[problem].text
          : connection.status === "not_connected"
            ? "Install the ChainOps GitHub App once for this organization, then choose which repositories it can see. Only Org Owners and Admins can connect GitHub."
            : "Installed once for the whole organization. Choose which repositories ChainOps can see on GitHub; link one when creating a project."}
      </p>
      {connection.liveAccess === "unknown" && (
        <p className={styles.text} role="status">
          GitHub could not be checked just now, so this may be out of date.
        </p>
      )}
      {error !== undefined && <ProblemNotice error={error} title="GitHub could not be opened" />}
      {connection.canManage && needsConnect && (
        <Button
          variant="secondary"
          className={styles.utility}
          disabled={pending}
          aria-busy={pending}
          onClick={() => void connect()}
        >
          {pending ? "Opening GitHub…" : "Connect GitHub ↗"}
        </Button>
      )}
      {connection.manageUrl && !needsConnect && <ManageLink url={connection.manageUrl} />}
    </section>
  );
}

function Connection({ orgId, orgSlug }: { readonly orgId: string; readonly orgSlug: string }) {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: githubKeys.connection(orgId),
    queryFn: ({ signal }) => fetchConnection(orgId, signal),
  });
  if (isPending) return <Loading message="Checking GitHub…" />;
  if (error) {
    return (
      <ProblemNotice
        error={error}
        title="The GitHub connection could not be loaded"
        action={
          <Button variant="secondary" onClick={() => void refetch()}>
            Try again
          </Button>
        }
      />
    );
  }
  return <GitHubCard orgId={orgId} orgSlug={orgSlug} connection={data} />;
}

/** M1.1.F01. Figma 6290:43516 (connected) and 6290:46202 (not connected). */
export function IntegrationsScreen({ orgSlug }: { readonly orgSlug: string }) {
  const { data, error, isPending, refetch } = useMyOrganizations();
  const organization = data?.find((entry) => entry.slug === orgSlug);
  return (
    <section className={styles.screen} aria-labelledby="integrations-heading">
      <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
        <Link href={links.orgProjects(orgSlug)}>Organization</Link>
        <ChevronRight size={16} aria-hidden="true" />
        <span aria-current="page">Integrations</span>
      </nav>
      <h1 id="integrations-heading">Integrations</h1>
      <p className={styles.text}>Manage connections available to projects in this organization.</p>
      {organization ? (
        <Connection orgId={organization.id} orgSlug={orgSlug} />
      ) : isPending ? (
        <Loading message="Loading organization…" />
      ) : error ? (
        <ProblemNotice
          error={error}
          title="The organization could not be loaded"
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <ErrorPanel title="Not found or no access" message="Not found, or you don't have access." />
      )}
    </section>
  );
}
