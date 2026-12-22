"use client";

import Link from "next/link";
import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "#api/client";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { DataTable } from "#ui/data-table";
import { Denied, Empty, ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import {
  countsLabel,
  dateFormat,
  revision,
  runLabel,
  scanHref,
  type ProjectScan,
  type ScanStatus,
  type ScansPage,
} from "./scans";
import styles from "./scans.module.css";

export type StatusFilter = ScanStatus | "all";
const filters: readonly [StatusFilter, string][] = [
  ["all", "All statuses"],
  ["succeeded", "Succeeded"],
  ["running", "Running"],
  ["failed", "Failed"],
];

type ViewProps = {
  orgSlug: string;
  projectId: string;
  scans: readonly ProjectScan[] | undefined;
  filter: StatusFilter;
  onFilter: (filter: StatusFilter) => void;
  error: unknown;
  retry: () => void;
  more?: (() => void) | undefined;
  loadingMore?: boolean;
};

export function ScansView({
  orgSlug,
  projectId,
  scans,
  filter,
  onFilter,
  error,
  retry,
  more,
  loadingMore,
}: ViewProps) {
  const response = error instanceof ApiResponseError ? error : undefined;
  const retryButton = (
    <Button variant="secondary" onClick={retry}>
      Try again
    </Button>
  );
  let body;
  if (response && [401, 403, 404].includes(response.response.status)) {
    body = <Denied title="Scans are not available" message="This project could not be found." />;
  } else if (error) {
    body = response?.problem ? (
      <ErrorDisplay problem={response.problem as ProblemDetails} action={retryButton} />
    ) : (
      <ErrorPanel
        title="Scans could not be loaded"
        message="The scans could not be loaded. Try again."
        action={retryButton}
      />
    );
  } else if (scans === undefined) {
    body = <Loading message="Loading scans…" />;
  } else if (scans.length === 0) {
    body = (
      <Empty
        title="No scans found"
        message={
          filter === "all"
            ? "Scans appear here after a run reaches the Slither stage."
            : "Choose another status to see more scans."
        }
      />
    );
  } else {
    body = (
      <>
        <DataTable
          caption="Security scans"
          rows={scans}
          getRowId={(row) => row.scanId}
          columns={[
            {
              id: "run",
              header: "Pipeline run",
              cell: (row) => (
                <Link className={styles.link} href={scanHref(orgSlug, projectId, row.scanId)}>
                  {runLabel(row)}
                </Link>
              ),
            },
            {
              id: "status",
              header: "Status",
              cell: (row) => <StatusBadge domain="scanStatus" value={row.status} />,
            },
            { id: "revision", header: "Revision", cell: revision },
            { id: "findings", header: "Findings", cell: countsLabel },
            {
              id: "scanned",
              header: "Scanned (UTC)",
              cell: (row) => (
                <time dateTime={row.startedAt}>{dateFormat.format(new Date(row.startedAt))}</time>
              ),
            },
          ]}
        />
        <div className={styles.footer}>
          <span>
            Showing {scans.length} {scans.length === 1 ? "scan" : "scans"}
          </span>
          {more && (
            <Button variant="secondary" onClick={more} disabled={loadingMore}>
              {loadingMore ? "Loading…" : "Show more scans"}
            </Button>
          )}
        </div>
      </>
    );
  }
  return (
    <section className={styles.screen} aria-labelledby="scans-heading">
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <span>Security</span>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Scans</span>
      </nav>
      <h1 id="scans-heading">Security Scans</h1>
      <p className={styles.intro}>
        Every Slither scan run by the pipeline, newest first. Open a scan to see its findings.
      </p>
      <div className={styles.toolbar}>
        <label>
          Status
          <select value={filter} onChange={(event) => onFilter(event.target.value as StatusFilter)}>
            {filters.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {body}
      <p className={styles.note}>
        Runs that stop before the Slither stage (compile or test failures, cancelled runs) have no
        scan.
      </p>
    </section>
  );
}

export function ScansScreen({ orgSlug, projectId }: { orgSlug: string; projectId: string }) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const query = useInfiniteQuery<
    ScansPage,
    Error,
    { pages: ScansPage[] },
    readonly unknown[],
    string | undefined
  >({
    queryKey: ["m4", projectId, "scans", filter],
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // A running scan is looked at again until it ends.
    refetchInterval: (q) =>
      q.state.data?.pages.some((page) => page.items.some((scan) => scan.status === "running"))
        ? 5_000
        : false,
    queryFn: async ({ pageParam, signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/security/scans", {
        params: {
          path: { projectId },
          query: {
            limit: 25,
            ...(filter === "all" ? {} : { status: filter }),
            ...(pageParam === undefined ? {} : { cursor: pageParam }),
          },
        },
        signal,
      });
      if (!result.response.ok || !result.data)
        throw new ApiResponseError(result.error, result.response);
      return result.data;
    },
  });
  return (
    <ScansView
      orgSlug={orgSlug}
      projectId={projectId}
      scans={query.data?.pages.flatMap((page) => page.items)}
      filter={filter}
      onFilter={setFilter}
      error={query.error}
      retry={() => void query.refetch()}
      more={query.hasNextPage ? () => void query.fetchNextPage() : undefined}
      loadingMore={query.isFetchingNextPage}
    />
  );
}
