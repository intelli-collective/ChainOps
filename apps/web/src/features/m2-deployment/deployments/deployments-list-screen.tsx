"use client";
import { LocalTime, useDisplayTimeZone } from "#ui/local-time";
import { formatDateTime } from "#format/date-time";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { links, type DeploymentAttemptId, type ProjectId } from "@chainops/contracts";
import { DataTable } from "#ui/data-table";
import { Select } from "#ui/fields";
import { Pagination } from "#ui/pagination";
import { Empty, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import {
  defaultFilters,
  firstPageOf,
  hasActiveFilters,
  networkNames,
  shortHex,
  statusOptions,
  type DeploymentFilters,
  type DeploymentPage,
  withFilter,
} from "./deployments";
import { LoadError, losesAccess } from "./load-error";
import { useDeployments } from "./use-deployments";
import styles from "./deployments.module.css";

const networkChoices = Object.entries(networkNames) as ReadonlyArray<
  [keyof typeof networkNames, string]
>;

/** Status, target and sort controls (LATER-M2-007). Choosing one goes back to the first page. */
export function DeploymentFiltersBar({
  filters,
  onChange,
}: {
  readonly filters: DeploymentFilters;
  readonly onChange: (filters: DeploymentFilters) => void;
}) {
  return (
    <form
      className={styles.filters}
      aria-label="Filter deployments"
      onSubmit={(e) => e.preventDefault()}
    >
      <Select
        label="Status"
        value={filters.status ?? ""}
        onChange={(e) => onChange(withFilter(filters, { status: e.target.value }))}
      >
        <option value="">All statuses</option>
        {statusOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
      <Select
        label="Target"
        value={filters.network ?? ""}
        onChange={(e) => onChange(withFilter(filters, { network: e.target.value }))}
      >
        <option value="">All targets</option>
        {networkChoices.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
      <Select
        label="Sort"
        value={filters.sort}
        onChange={(e) => onChange(withFilter(filters, { sort: e.target.value }))}
      >
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
      </Select>
    </form>
  );
}

export function DeploymentsView({
  orgSlug,
  projectId,
  data,
  error,
  onRetry,
  previous,
  next,
  filters = defaultFilters,
  onFilters,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly data: DeploymentPage | undefined;
  readonly error: unknown;
  readonly onRetry: () => void;
  readonly previous?: () => void;
  readonly next?: () => void;
  readonly filters?: DeploymentFilters;
  readonly onFilters?: (filters: DeploymentFilters) => void;
}) {
  const timeZone = useDisplayTimeZone();
  if (error && (!data || losesAccess(error))) return <LoadError error={error} onRetry={onRetry} />;
  const bar = onFilters ? <DeploymentFiltersBar filters={filters} onChange={onFilters} /> : null;

  const href = (id: string) =>
    links.deployment(orgSlug, projectId as ProjectId, id as DeploymentAttemptId);

  return (
    <section className={styles.screen} aria-labelledby="deployments-heading">
      <p className={styles.breadcrumbs}>
        Deploy <ChevronRight size={16} aria-hidden="true" /> Deployments
      </p>
      <div className={styles.headerRow}>
        <div>
          <h1 id="deployments-heading">Deployments</h1>
          <p className={styles.intro}>View and manage contract deployments for this project.</p>
        </div>
        <Link
          className={styles.primaryLink}
          href={`${links.deployments(orgSlug, projectId as ProjectId)}/new`}
        >
          New deployment
        </Link>
      </div>
      {error ? <p role="status">Could not refresh. Showing the last result.</p> : null}
      {!data ? (
        <>
          {bar}
          <Loading message="Loading deployments…" />
        </>
      ) : data.items.length === 0 && !previous && hasActiveFilters(filters) ? (
        <>
          {bar}
          <Empty
            title="No deployments match these filters"
            message="Change or clear the filters to see more."
          />
        </>
      ) : data.items.length === 0 && !previous ? (
        <Empty
          title="No deployments yet"
          message="Deployments from approved runs will appear here."
        />
      ) : (
        <>
          {bar}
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
                cell: (row) => <LocalTime value={row.createdAt} display="date" />,
              },
              {
                id: "actions",
                header: "Actions",
                cell: (row) => (
                  <Link
                    className={styles.link}
                    href={href(row.id)}
                    aria-label={`View ${row.contractName} deployment of ${formatDateTime(row.createdAt, timeZone)?.text ?? "unknown time"}`}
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
  const [filters, setFilters] = useState<DeploymentFilters>(defaultFilters);
  const { data, error, refetch } = useDeployments(projectId, cursors.at(-1), filters);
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
      filters={filters}
      onFilters={(next) => {
        const reset = firstPageOf(next);
        setCursors([...reset.cursors]);
        setFilters(reset.filters);
      }}
    />
  );
}
