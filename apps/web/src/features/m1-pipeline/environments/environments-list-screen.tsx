"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { type EnvironmentId, links, type ProjectId } from "@chainops/contracts";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { useOrgProjects } from "#m5/orgs";
import { Button } from "#ui/button";
import { Empty, ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import {
  formatChecked,
  shortAddress,
  type EditAccess,
  type EnvironmentView,
  networkLabels,
} from "./environments";
import { EnvironmentActions } from "./environment-actions";
import { useEditAccess, useEnvironments } from "./use-environments";
import styles from "./environments.module.css";

export function addEnvironmentHref(orgSlug: string, projectId: string): string {
  return `${links.environments(orgSlug, projectId as ProjectId)}/new`;
}

export function editEnvironmentHref(orgSlug: string, projectId: string, id: string): string {
  return `${links.environment(orgSlug, projectId as ProjectId, id as EnvironmentId)}/edit`;
}

function EnvironmentCard({
  environment,
  actions,
}: {
  readonly environment: EnvironmentView;
  readonly actions?: ReactNode;
}) {
  const local = environment.network === "local_hardhat";
  return (
    <li className={styles.card}>
      <div className={styles.cardHead}>
        <div>
          <h2>{environment.name}</h2>
          <p className={styles.sub}>
            {networkLabels[environment.network]} · Chain ID {environment.chainId}
          </p>
        </div>
        <span className={styles.checked}>
          <StatusBadge domain="environmentConnectionStatus" value={environment.connectionStatus} />
          {environment.connectionCheckedAt ? (
            <time dateTime={environment.connectionCheckedAt}>
              checked {formatChecked(environment.connectionCheckedAt)}
            </time>
          ) : null}
        </span>
      </div>
      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>Network</dt>
          <dd>{local ? "Built-in node (fixed address)" : "RPC URL stored, encrypted"}</dd>
          <dd>Explorer {environment.explorerUrl ? environment.explorerUrl : "none"}</dd>
        </div>
        <div className={styles.fact}>
          <dt>Deployer account</dt>
          <dd className={styles.address}>
            {environment.walletAddress
              ? shortAddress(environment.walletAddress)
              : "Key is being generated"}
          </dd>
          <dd>
            {local
              ? "Hardhat built-in account #0 · no key to manage"
              : "ChainOps-generated key (encrypted)"}
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>Deployment rules</dt>
          <dd>{environment.deploymentRulesSummary}</dd>
          <dd>
            {environment.confirmations} block confirmation
            {environment.confirmations === 1 ? "" : "s"}
          </dd>
        </div>
      </dl>
      {actions}
    </li>
  );
}

export function EnvironmentsView({
  orgSlug,
  projectId,
  environments,
  access,
  renderActions,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly environments: readonly EnvironmentView[];
  readonly access: EditAccess | undefined;
  /** Edit, test and balance live in a client component, so this view stays renderable without a query client. */
  readonly renderActions?: (environment: EnvironmentView) => ReactNode;
}) {
  return (
    <section className={styles.screen} aria-labelledby="environments-heading">
      <p className={styles.breadcrumbs}>
        Manage <ChevronRight size={16} aria-hidden="true" /> Environments
      </p>
      <div className={styles.header}>
        <div>
          <h1 id="environments-heading">Environments</h1>
          <p className={styles.intro}>
            Networks this project can deploy to. Each one has its own RPC connection, deployer
            account and deployment rules.
          </p>
        </div>
        {access?.visibility === "shown" ? (
          <Link className={styles.primaryLink} href={addEnvironmentHref(orgSlug, projectId)}>
            + Add environment
          </Link>
        ) : null}
        {access?.visibility === "disabled" ? (
          <div>
            <Button disabled aria-describedby="add-environment-reason">
              + Add environment
            </Button>
            <p id="add-environment-reason" className={styles.denied}>
              {access.reason ?? "Only the project PM can add environments."}
            </p>
          </div>
        ) : null}
      </div>
      {environments.length === 0 ? (
        <Empty
          title="No environments yet"
          message="Add Local Hardhat or Sepolia to deploy from approved runs."
        />
      ) : (
        <ul className={styles.list} aria-label="Environments">
          {environments.map((environment) => (
            <EnvironmentCard
              key={environment.id}
              environment={environment}
              actions={renderActions?.(environment)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const problem =
    error instanceof ApiResponseError ? (error.problem as ProblemDetails | undefined) : undefined;
  const retry = (
    <Button variant="secondary" onClick={onRetry}>
      Try again
    </Button>
  );
  return problem ? (
    <ErrorDisplay problem={problem} action={retry} />
  ) : (
    <ErrorPanel
      title="Environments could not be loaded"
      message="Try again shortly."
      action={retry}
    />
  );
}

/** M1.6.F01: the project's environments with their connection state (Figma 6290:40353). */
export function EnvironmentsListScreen({
  orgSlug,
  projectId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
}) {
  const org = useOrgProjects(orgSlug);
  const environments = useEnvironments(org.data?.organization.id, projectId);
  const access = useEditAccess(orgSlug, projectId);
  const error = org.error ?? environments.error;
  if (error) {
    return (
      <LoadError
        error={error}
        onRetry={() => void (org.error ? org.refetch() : environments.refetch())}
      />
    );
  }
  if (!environments.data) return <Loading message="Loading environments…" />;
  return (
    <EnvironmentsView
      orgSlug={orgSlug}
      projectId={projectId}
      environments={environments.data}
      access={access.data}
      renderActions={(environment) => (
        <EnvironmentActions
          orgId={org.data?.organization.id}
          projectId={projectId}
          environment={environment}
          editHref={
            access.data?.visibility === "shown"
              ? editEnvironmentHref(orgSlug, projectId, environment.id)
              : undefined
          }
        />
      )}
    />
  );
}
