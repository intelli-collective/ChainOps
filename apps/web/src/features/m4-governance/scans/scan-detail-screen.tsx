"use client";

import Link from "next/link";
import { links, type ProjectId } from "@chainops/contracts";
import { useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api } from "#api/client";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { DataTable } from "#ui/data-table";
import { Denied, Empty, ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import { ScanBreadcrumb } from "./scan-breadcrumb";
import { ChangesPanel, PolicyPanel } from "./scan-insight-panels";
import {
  dateFormat,
  findingHref,
  findingId,
  locationLabel,
  otherCountsLabel,
  revision,
  runLabel,
  scanBody,
  severityLabels,
  severityOrder,
  type FindingSeverity,
  type ProjectScan,
  type ScanComparison,
  type ScanFinding,
  type ScanFindingsPage,
  type ScanPolicy,
} from "./scans";
import styles from "./scans.module.css";

export type SeverityFilter = FindingSeverity | "all";

type ViewProps = {
  orgSlug: string;
  projectId: string;
  scan: ProjectScan | undefined;
  findings: readonly ScanFinding[] | undefined;
  /** `undefined` while loading, `null` when the run has no policy evaluation. */
  policy: ScanPolicy | null | undefined;
  comparison: ScanComparison | undefined;
  severity: SeverityFilter;
  onSeverity: (severity: SeverityFilter) => void;
  error: unknown;
  retry: () => void;
  more?: (() => void) | undefined;
  loadingMore?: boolean;
};

export function ScanDetailView({
  orgSlug,
  projectId,
  scan,
  findings,
  policy,
  comparison,
  severity,
  onSeverity,
  error,
  retry,
  more,
  loadingMore,
}: ViewProps) {
  const project = projectId as ProjectId;
  const response = error instanceof ApiResponseError ? error : undefined;
  const retryButton = (
    <Button variant="secondary" onClick={retry}>
      Try again
    </Button>
  );
  let body;
  if (response && [401, 403, 404].includes(response.response.status)) {
    body = <Denied title="Scan not found" message="This scan could not be found." />;
  } else if (error) {
    body = response?.problem ? (
      <ErrorDisplay problem={response.problem as ProblemDetails} action={retryButton} />
    ) : (
      <ErrorPanel
        title="The scan could not be loaded"
        message="The scan could not be loaded. Try again."
        action={retryButton}
      />
    );
  } else if (scan === undefined) {
    body = <Loading message="Loading scan…" />;
  } else {
    const state = scanBody(scan);
    const heading = `Security Scan · ${runLabel(scan)}`;
    const identity = (
      <div className={styles.identity}>
        <div>
          <p className={styles.eyebrow}>SCANNED REVISION</p>
          <h2>{runLabel(scan)}</h2>
          <p className={styles.intro}>
            {revision(scan)}
            {scan.slitherVersion ? ` · Slither ${scan.slitherVersion}` : ""}
          </p>
        </div>
        <ul className={styles.facts}>
          <li>
            <StatusBadge domain="scanStatus" value={scan.status} />
          </li>
          <li>
            Scanned{" "}
            <time dateTime={scan.startedAt}>{dateFormat.format(new Date(scan.startedAt))} UTC</time>
          </li>
          {scan.runNumber !== null && (
            <li>
              <Link className={styles.link} href={links.run(orgSlug, project, scan.runNumber)}>
                Open pipeline run →
              </Link>
            </li>
          )}
        </ul>
      </div>
    );
    const insight = (
      <>
        <PolicyPanel policy={policy} />
        {state.kind !== "running" && (
          <ChangesPanel comparison={comparison} orgSlug={orgSlug} projectId={projectId} />
        )}
      </>
    );
    let details;
    if (state.kind === "running") {
      details = (
        <Empty title="Scan running" message="The findings appear here when the scan completes." />
      );
    } else if (state.kind === "failed") {
      details = (
        <ErrorPanel
          title="The scan did not complete"
          message={`${state.reason}. This is a scan failure, not a clean result.`}
        />
      );
    } else {
      details = (
        <>
          <div className={styles.panel}>
            <h2>Findings by severity</h2>
            <ul className={styles.headline} aria-label="Findings by severity">
              {(["high", "medium", "low"] as const).map((key) => (
                <li key={key}>
                  {scan.findingCounts[key]} {severityLabels[key]}
                </li>
              ))}
            </ul>
            <p className={styles.note}>{otherCountsLabel(scan)}</p>
          </div>
          {state.kind === "clean" ? (
            <Empty
              title="No findings"
              message="The scan completed successfully and found no issues."
            />
          ) : (
            <>
              <div className={styles.toolbar}>
                <label>
                  Severity
                  <select
                    value={severity}
                    onChange={(event) => onSeverity(event.target.value as SeverityFilter)}
                  >
                    <option value="all">All severities</option>
                    {severityOrder.map((key) => (
                      <option key={key} value={key}>
                        {severityLabels[key]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {findings === undefined ? (
                <Loading message="Loading findings…" />
              ) : findings.length === 0 ? (
                <Empty
                  title="No findings at this severity"
                  message="Choose another severity to see more findings."
                />
              ) : (
                <DataTable
                  caption="Scan findings"
                  rows={findings}
                  getRowId={(row) => row.ordinal}
                  columns={[
                    {
                      id: "title",
                      header: "Title",
                      cell: (row) => (
                        // Scanner text is untrusted: rendered as text by React, never as markup.
                        <Link
                          className={styles.link}
                          href={findingHref(orgSlug, projectId, scan.scanId, row.ordinal)}
                        >
                          {row.title}
                        </Link>
                      ),
                    },
                    { id: "identifier", header: "Identifier", cell: findingId },
                    {
                      id: "severity",
                      header: "Severity",
                      cell: (row) => <StatusBadge domain="findingSeverity" value={row.severity} />,
                    },
                    {
                      id: "location",
                      header: "Location",
                      cell: (row) => locationLabel(row) ?? "—",
                    },
                    { id: "confidence", header: "Confidence", cell: (row) => row.confidence },
                  ]}
                />
              )}
              {more && (
                <Button variant="secondary" onClick={more} disabled={loadingMore}>
                  {loadingMore ? "Loading…" : "Show more findings"}
                </Button>
              )}
            </>
          )}
        </>
      );
    }
    body = (
      <>
        <h1 id="scan-heading">{heading}</h1>
        <p className={styles.intro}>
          Findings are analyzer output; the release policy decides whether the run may continue.
        </p>
        {identity}
        {insight}
        {details}
      </>
    );
  }
  return (
    <section className={styles.screen} aria-labelledby="scan-heading">
      <ScanBreadcrumb
        backHref={links.scans(orgSlug, project)}
        backLabel="Back to security scans"
        trail={[
          { label: "Security", href: links.projectOverview(orgSlug, project) },
          { label: "Scans", href: links.scans(orgSlug, project) },
          { label: scan ? runLabel(scan) : "Scan" },
        ]}
      />
      {body}
    </section>
  );
}

export function ScanDetailScreen({
  orgSlug,
  projectId,
  scanId,
}: {
  orgSlug: string;
  projectId: string;
  scanId: string;
}) {
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const scan = useQuery<ProjectScan>({
    queryKey: ["m4", projectId, "scan", scanId],
    refetchInterval: (query) => (query.state.data?.status === "running" ? 5_000 : false),
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/security/scans/{scanId}", {
        params: { path: { projectId, scanId } },
        signal,
      });
      if (!result.response.ok || !result.data)
        throw new ApiResponseError(result.error, result.response);
      return result.data.scan;
    },
  });
  const policy = useQuery<ScanPolicy | null>({
    queryKey: ["m4", projectId, "scan-policy", scanId],
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/security/scans/{scanId}/policy", {
        params: { path: { projectId, scanId } },
        signal,
      });
      if (!result.response.ok || !result.data)
        throw new ApiResponseError(result.error, result.response);
      return result.data.policy;
    },
  });
  const comparison = useQuery<ScanComparison>({
    queryKey: ["m4", projectId, "scan-comparison", scanId],
    enabled: scan.data !== undefined && scan.data.status !== "running",
    queryFn: async ({ signal }) => {
      const result = await api.GET(
        "/api/v1/projects/{projectId}/security/scans/{scanId}/comparison",
        { params: { path: { projectId, scanId } }, signal },
      );
      if (!result.response.ok || !result.data)
        throw new ApiResponseError(result.error, result.response);
      return result.data.comparison;
    },
  });
  const pages = useInfiniteQuery<
    ScanFindingsPage,
    Error,
    { pages: ScanFindingsPage[] },
    readonly unknown[],
    number | undefined
  >({
    queryKey: ["m4", projectId, "scan-findings", scanId, severity],
    enabled: scan.data?.status === "succeeded",
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => (last.nextCursor === null ? undefined : Number(last.nextCursor)),
    queryFn: async ({ pageParam, signal }) => {
      const result = await api.GET(
        "/api/v1/projects/{projectId}/security/scans/{scanId}/findings",
        {
          params: {
            path: { projectId, scanId },
            query: {
              limit: 50,
              ...(severity === "all" ? {} : { severity }),
              ...(pageParam === undefined ? {} : { cursor: pageParam }),
            },
          },
          signal,
        },
      );
      if (!result.response.ok || !result.data)
        throw new ApiResponseError(result.error, result.response);
      return result.data;
    },
  });
  return (
    <ScanDetailView
      orgSlug={orgSlug}
      projectId={projectId}
      scan={scan.data}
      findings={pages.data?.pages.flatMap((page) => page.items)}
      policy={policy.data}
      comparison={comparison.data}
      severity={severity}
      onSeverity={setSeverity}
      error={scan.error ?? policy.error ?? comparison.error ?? pages.error}
      retry={() => {
        void scan.refetch();
        void policy.refetch();
        void comparison.refetch();
        void pages.refetch();
      }}
      more={pages.hasNextPage ? () => void pages.fetchNextPage() : undefined}
      loadingMore={pages.isFetchingNextPage}
    />
  );
}
