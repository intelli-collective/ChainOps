"use client";

import Link from "next/link";
import { links, type ProjectId } from "@chainops/contracts";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { api } from "#api/client";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { RunTabs } from "#m1/artifacts";
import { Button } from "#ui/button";
import { Denied, Empty, ErrorPanel, Loading } from "#ui/screen-states";
import {
  headline,
  locationLabel,
  otherCounts,
  scanView,
  severityLabels,
  type RunScan,
  type ScanFindingsPage,
  type ScanFinding,
} from "./findings";
import styles from "./findings.module.css";

type ViewProps = {
  orgSlug: string;
  projectId: string;
  runNumber: number;
  scan: RunScan | undefined;
  findings: readonly ScanFinding[];
  error: unknown;
  retry: () => void;
  more?: (() => void) | undefined;
  loadingMore?: boolean;
};

function Cards({ findings }: { findings: readonly ScanFinding[] }) {
  return (
    <ul className={styles.list} aria-label="Findings">
      {findings.map((item) => {
        const place = locationLabel(item);
        return (
          <li key={item.ordinal} className={styles.card}>
            {/* All scanner text is untrusted: React renders it as text, never as markup. */}
            <h3 className={styles.cardTitle}>
              {severityLabels[item.severity]} · {item.title}
            </h3>
            <p className={styles.cardBody}>
              {place ? `${place} — ` : ""}
              {item.description}
            </p>
            <p className={styles.meta}>
              {item.detector} · {item.confidence} confidence
              {item.origin === "dependency" || item.origin === "mixed"
                ? " · involves dependency code"
                : ""}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function RunFindingsView({
  orgSlug,
  projectId,
  runNumber,
  scan,
  findings,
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
    body = <Denied title="Findings are not available" message="This run could not be found." />;
  } else if (error) {
    body = response?.problem ? (
      <ErrorDisplay problem={response.problem as ProblemDetails} action={retryButton} />
    ) : (
      <ErrorPanel
        title="Findings could not be loaded"
        message="The findings could not be loaded. Try again."
        action={retryButton}
      />
    );
  } else if (scan === undefined) {
    body = <Loading message="Loading findings…" />;
  } else {
    const view = scanView(scan);
    if (view.kind === "not-started") {
      body = (
        <Empty
          title="No scan yet"
          message="Slither runs after Build and Test pass. This run has no scan, which is not the same as no findings."
        />
      );
    } else if (view.kind === "running") {
      body = (
        <Empty title="Scan running" message="The findings appear here when the scan completes." />
      );
    } else if (view.kind === "failed") {
      body = (
        <ErrorPanel
          title="The scan did not complete"
          message={`${view.reason}. This is a scan failure, not a clean result.`}
        />
      );
    } else if (scan) {
      body = (
        <div className={styles.panel}>
          <ul className={styles.headline} aria-label="Findings by severity">
            {headline(scan.findingCounts).map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
          <p className={styles.others}>{otherCounts(scan.findingCounts).join(" · ")}</p>
          <p className={styles.message}>
            {view.kind === "clean"
              ? "The scan completed successfully and found no issues."
              : "The scan completed successfully. The findings below remain available for review."}
          </p>
          {view.kind === "findings" && <Cards findings={findings} />}
          {more && (
            <Button variant="secondary" onClick={more} disabled={loadingMore}>
              {loadingMore ? "Loading…" : "Show more findings"}
            </Button>
          )}
          <Link className={styles.link} href={links.approvals(orgSlug, project)}>
            Open Approvals →
          </Link>
        </div>
      );
    }
  }
  return (
    <section className={styles.screen} aria-labelledby="findings-heading">
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <Link href={links.builds(orgSlug, project)}>Pipelines</Link>
        <span aria-hidden="true">›</span>
        <Link href={links.run(orgSlug, project, runNumber)}>Pipeline Run #{runNumber}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Findings</span>
      </nav>
      <h1 id="findings-heading">Pipeline Run #{runNumber} · Findings</h1>
      <p className={styles.intro}>Security evidence from the completed Slither scan.</p>
      <RunTabs orgSlug={orgSlug} projectId={projectId} runNumber={runNumber} current="findings" />
      {body}
    </section>
  );
}

async function readRunId(projectId: string, runNumber: number, signal: AbortSignal) {
  const result = await api.GET("/api/v1/projects/{projectId}/runs/{runNumber}", {
    params: { path: { projectId, runNumber } },
    signal,
  });
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  const body = result.data as { runId?: unknown } | undefined;
  if (typeof body?.runId !== "string") throw new Error("The run has no id.");
  return body.runId;
}

export function RunFindingsScreen({
  orgSlug,
  projectId,
  runNumber,
}: Pick<ViewProps, "orgSlug" | "projectId" | "runNumber">) {
  const run = useQuery({
    queryKey: ["m4", projectId, "run-id", runNumber],
    queryFn: ({ signal }) => readRunId(projectId, runNumber, signal),
    enabled: Number.isSafeInteger(runNumber) && runNumber > 0,
  });
  const runId = run.data;
  const scan = useQuery<RunScan>({
    queryKey: ["m4", projectId, "scan", runId],
    enabled: runId !== undefined,
    // A running scan is looked at again until it ends.
    refetchInterval: (query) => (query.state.data?.status === "running" ? 5_000 : false),
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/runs/{runId}/scan", {
        params: { path: { projectId, runId: runId as string } },
        signal,
      });
      if (!result.response.ok || !result.data)
        throw new ApiResponseError(result.error, result.response);
      return result.data.scan;
    },
  });
  const succeeded = scan.data?.status === "succeeded";
  const pages = useInfiniteQuery<
    ScanFindingsPage,
    Error,
    { pages: ScanFindingsPage[] },
    readonly unknown[],
    number | undefined
  >({
    queryKey: ["m4", projectId, "findings", runId],
    enabled: runId !== undefined && succeeded,
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => (last.nextCursor === null ? undefined : Number(last.nextCursor)),
    queryFn: async ({ pageParam, signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/runs/{runId}/scan/findings", {
        params: {
          path: { projectId, runId: runId as string },
          query: { limit: 50, ...(pageParam === undefined ? {} : { cursor: pageParam }) },
        },
        signal,
      });
      if (!result.response.ok || !result.data)
        throw new ApiResponseError(result.error, result.response);
      return result.data;
    },
  });
  const error = run.error ?? scan.error ?? pages.error;
  return (
    <RunFindingsView
      orgSlug={orgSlug}
      projectId={projectId}
      runNumber={runNumber}
      scan={scan.data}
      findings={pages.data?.pages.flatMap((page) => page.items) ?? []}
      error={error}
      retry={() => {
        void run.refetch();
        void scan.refetch();
        void pages.refetch();
      }}
      more={pages.hasNextPage ? () => void pages.fetchNextPage() : undefined}
      loadingMore={pages.isFetchingNextPage}
    />
  );
}
