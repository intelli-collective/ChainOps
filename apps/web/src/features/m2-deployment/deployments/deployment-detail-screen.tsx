"use client";

import Link from "next/link";
import { Check, ChevronRight, Minus, X } from "lucide-react";
import { links, type ProjectId } from "@chainops/contracts";
import { formatEth } from "#format/eth-wei";
import { Button } from "#ui/button";
import { KeyValuePanel } from "#ui/key-value-panel";
import { Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import {
  formatGwei,
  formatUtc,
  networkNames,
  outcome,
  progressSteps,
  requiredConfirmations,
  shortHex,
  type DeploymentDetail,
  type StepState,
} from "./deployments";
import { LoadError, losesAccess } from "./load-error";
import { useDeployment } from "./use-deployments";
import styles from "./deployments.module.css";

const stepIcons = { done: Check, current: Minus, failed: X, todo: Minus };
const stepWords: Record<StepState, string> = {
  done: "done",
  current: "in progress",
  failed: "failed",
  todo: "not done",
};

function Progress({ deployment }: { readonly deployment: DeploymentDetail }) {
  return (
    <ol className={styles.steps} data-status={deployment.status} aria-label="Deployment progress">
      {progressSteps(deployment).map(({ label, state }) => {
        const Icon = stepIcons[state];
        return (
          <li
            key={label}
            data-state={state}
            aria-current={state === "current" ? "step" : undefined}
          >
            <span className={styles.marker}>
              <Icon size={16} aria-hidden="true" />
            </span>
            {label}
            <span className={styles.visuallyHidden}>, {stepWords[state]}</span>
          </li>
        );
      })}
    </ol>
  );
}

const time = (value: string | null) =>
  value === null ? null : <time dateTime={value}>{formatUtc(value)}</time>;

const eth = (wei: string | null | undefined) => (wei == null ? null : formatEth(wei));

function Evidence({ deployment }: { readonly deployment: DeploymentDetail }) {
  const tx = deployment.transaction;
  const confirmations = tx?.confirmations
    ? `${tx.confirmations} (${requiredConfirmations[deployment.network]} required)`
    : null;
  const timeline = [
    { id: "created", label: "Prepared", value: deployment.createdAt },
    { id: "signed", label: "Signed", value: deployment.signedAt },
    { id: "submitted", label: "Submitted", value: deployment.submittedAt },
    { id: "mined", label: "Mined", value: tx?.receiptAt ?? null },
    { id: "confirmed", label: "Confirmed", value: deployment.confirmedAt },
    { id: "failed", label: "Failed", value: deployment.failedAt },
    { id: "unknown", label: "Outcome unknown", value: deployment.unknownAt },
  ].filter((entry) => entry.value !== null);

  return (
    <div className={styles.panels}>
      <KeyValuePanel
        title="Transaction overview"
        items={[
          {
            id: "hash",
            label: "Transaction hash",
            value: deployment.txHash && <code>{shortHex(deployment.txHash)}</code>,
            copyValue: deployment.txHash ?? undefined,
          },
          { id: "network", label: "Network", value: networkNames[deployment.network] },
          { id: "block", label: "Block number", value: tx?.blockNumber },
          { id: "confirmations", label: "Confirmations", value: confirmations },
          {
            id: "receipt",
            label: "Receipt",
            value: tx?.receiptStatus && (
              <StatusBadge domain="receiptStatus" value={tx.receiptStatus} />
            ),
          },
          {
            id: "from",
            label: "From",
            value: tx && <code>{shortHex(tx.signerAddress)}</code>,
            copyValue: tx?.signerAddress,
          },
          { id: "to", label: "To", value: "Contract creation" },
          { id: "value", label: "Value", value: eth(deployment.valueWei) },
          { id: "gas", label: "Gas used", value: tx?.gasUsed },
          {
            id: "price",
            label: "Gas price",
            value: tx?.effectiveGasPriceWei ? formatGwei(tx.effectiveGasPriceWei) : null,
          },
          { id: "fee", label: "Total transaction fee", value: eth(tx?.feeWei) },
          { id: "maxCost", label: "Maximum cost", value: eth(deployment.maxCostWei) },
        ]}
      />
      <KeyValuePanel
        title="Timeline (UTC)"
        items={timeline.map(({ id, label, value }) => ({ id, label, value: time(value) }))}
      />
    </div>
  );
}

export function DeploymentDetailView({
  orgSlug,
  projectId,
  data,
  error,
  onRefresh,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly data: DeploymentDetail | undefined;
  readonly error: unknown;
  readonly onRefresh: () => void;
}) {
  if (error && (!data || losesAccess(error))) {
    return <LoadError error={error} onRetry={onRefresh} />;
  }
  if (!data) return <Loading message="Loading deployment…" />;

  const project = projectId as ProjectId;
  const history = links.deployments(orgSlug, project);
  const { title, intro, heading, lines, checklist } = outcome(data);
  const waiting = data.status === "pending" || data.status === "unknown";

  return (
    <section className={styles.screen} aria-labelledby="deployment-heading">
      <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
        <Link href={history}>Deployments</Link>
        <ChevronRight size={16} aria-hidden="true" />
        <span aria-current="page">{data.contractName} deployment</span>
      </nav>
      <h1 id="deployment-heading">{title}</h1>
      <p className={styles.intro}>{intro}</p>
      {error ? <p role="status">Could not refresh. Showing the last result.</p> : null}
      <Progress deployment={data} />
      <div className={styles.release}>
        <p>
          <small>Pinned release</small>
          <strong>{data.contractName}</strong>
        </p>
        <span>{networkNames[data.network]}</span>
      </div>
      <section className={styles.card} data-status={data.status} aria-label="Deployment status">
        <StatusBadge domain="deploymentStatus" value={data.status} />
        {data.stage && <StatusBadge domain="deploymentStage" value={data.stage} />}
        <h2>{heading}</h2>
        {checklist && (
          <ul className={styles.checklist}>
            {checklist.map((item) => (
              <li key={item.label}>
                <span aria-hidden="true">{item.done ? "✓" : "◉"}</span> {item.label}
              </li>
            ))}
          </ul>
        )}
        {checklist && data.txHash && (
          <p>
            Transaction: <code>{shortHex(data.txHash)}</code>
          </p>
        )}
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
        {data.status === "failed" && data.errorMessage && <p>Reason: {data.errorMessage}</p>}
        {data.status === "failed" && data.failureDetailCode && (
          <p>
            Code: <code>{data.failureDetailCode}</code>
          </p>
        )}
        {data.status === "confirmed" && (
          <p>
            Registry: <StatusBadge domain="registrySyncStatus" value={data.registrySyncStatus} />
          </p>
        )}
        {data.registrySyncError && <p>Registry error: {data.registrySyncError}</p>}
        <div className={styles.actions}>
          {/* Re-reads the status only. It never sends or retries a transaction (ADR-025 rule 3). */}
          {waiting && (
            <Button variant="secondary" onClick={onRefresh}>
              {data.status === "unknown" ? "Recheck transaction status" : "Refresh status"}
            </Button>
          )}
          {data.registrySyncStatus === "registered" && (
            <Link className={styles.link} href={links.registry(orgSlug, project)}>
              Open Contract Registry
            </Link>
          )}
          <Link className={styles.link} href={history}>
            View deployment history
          </Link>
        </div>
      </section>
      <Evidence deployment={data} />
    </section>
  );
}

/** M2.2.F02 / M2.3.F01: one attempt (Figma 6290:41983, 42019, 42053, 42087, 42121). */
export function DeploymentDetailScreen({
  orgSlug,
  projectId,
  deploymentId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly deploymentId: string;
}) {
  const { data, error, refetch } = useDeployment(projectId, deploymentId);
  return (
    <DeploymentDetailView
      orgSlug={orgSlug}
      projectId={projectId}
      data={data}
      error={error}
      onRefresh={() => void refetch()}
    />
  );
}
