"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { links, type DeploymentAttemptId, type ProjectId } from "@chainops/contracts";
import { DataTable } from "#ui/data-table";
import { Pagination } from "#ui/pagination";
import { Empty, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import { formatDate, formatUtc, networkNames, shortHex, type DeploymentPage } from "./deployments";
import { LoadError, losesAccess } from "./load-error";
import { useDeployments } from "./use-deployments";
import styles from "./deployments.module.css";

export function DeploymentsView({
  orgSlug,
  projectId,
  data,
  error,
  onRetry,
  previous,
  next,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly data: DeploymentPage | undefined;
  readonly error: unknown;
  readonly onRetry: () => void;
  readonly previous?: () => void;
  readonly next?: () => void;
}) {
  if (error && (!data || losesAccess(error))) return <LoadError error={error} onRetry={onRetry} />;
  if (!data) return <Loading message="Loading deployments…" />;

  const href = (id: string) =>
    links.deployment(orgSlug, projectId as ProjectId, id as DeploymentAttemptId);

  return (
    <section className={styles.screen} aria-labelledby="deployments-heading">
      <p className={styles.breadcrumbs}>
        Deploy <ChevronRight size={16} aria-hidden="true" /> Deployments
      </p>
      <h1 id="deployments-heading">Deployments</h1>
      <p className={styles.intro}>View and manage contract deployments for this project.</p>
      {error ? <p role="status">Could not refresh. Showing the last result.</p> : null}
      {data.items.length === 0 && !previous ? (
        <Empty
          title="No deployments yet"
          message="Deployments from approved runs will appear here."
        />
      ) : (
        <>
          <DataTable
            caption="Deployments"
            rows={data.items}
            getRowId={(row) => row.id}
            columns={[
              { id: "contract", header: "Contract", cell: (row) => row.contractName },
              { id: "target", header: "Target", cell: (row) => networkNames[row.network] },
              {
                id: "transaction",
                header: "Transaction",
                cell: (row) =>
                  row.txHash ? <code className={styles.link}>{shortHex(row.txHash)}</code> : "—",
              },
              {
                id: "status",
                header: "Status",
                cell: (row) => <StatusBadge domain="deploymentStatus" value={row.status} />,
              },
              {
                id: "date",
                header: "Date & time",
                cell: (row) => <time dateTime={row.createdAt}>{formatDate(row.createdAt)}</time>,
              },
              {
                id: "actions",
                header: "Actions",
                cell: (row) => (
                  <Link
                    className={styles.link}
                    href={href(row.id)}
                    aria-label={`View ${row.contractName} deployment of ${formatUtc(row.createdAt)}`}
                  >
                    View →
                  </Link>
                ),
              },
            ]}
          />
          <Pagination label="Deployment pages" previous={previous} next={next} />
        </>
      )}
    </section>
  );
}

/** M2.3.F01: the project's deployment attempts, newest first (Figma 6290:41811). */
export function DeploymentsListScreen({
  orgSlug,
  projectId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
}) {
  // Cursor history; the last entry is the page on screen (none = first page).
  const [cursors, setCursors] = useState<readonly string[]>([]);
  const { data, error, refetch } = useDeployments(projectId, cursors.at(-1));
  const nextCursor = data?.nextCursor;
  return (
    <DeploymentsView
      orgSlug={orgSlug}
      projectId={projectId}
      data={data}
      error={error}
      onRetry={() => void refetch()}
      previous={cursors.length ? () => setCursors(cursors.slice(0, -1)) : undefined}
      next={nextCursor ? () => setCursors([...cursors, nextCursor]) : undefined}
    />
  );
}
