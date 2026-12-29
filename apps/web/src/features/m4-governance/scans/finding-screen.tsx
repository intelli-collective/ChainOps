"use client";
import { LocalTime } from "#ui/local-time";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "#api/client";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { Denied, ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import { links, type ProjectId } from "@chainops/contracts";
import { ScanBreadcrumb } from "./scan-breadcrumb";
import {
  findingId,
  historyLabels,
  presenceSummary,
  runLabel,
  scanHref,
  scanRefLabel,
  type FindingTracking,
  type ProjectScan,
  type ScanFinding,
} from "./scans";
import styles from "./scans.module.css";

type FindingResponse = {
  scan: ProjectScan;
  finding: ScanFinding;
  tracking: FindingTracking | null;
};

type ViewProps = {
  orgSlug: string;
  projectId: string;
  scanId: string;
  data: FindingResponse | undefined;
  error: unknown;
  retry: () => void;
};

/** The API returns at most this many entries. */
const HISTORY_LIMIT = 50;

const originLabels = {
  project: "Project code",
  dependency: "Dependency code",
  mixed: "Project and dependency code",
  unknown: "Unknown",
} as const;

export function FindingView({ orgSlug, projectId, scanId, data, error, retry }: ViewProps) {
  const response = error instanceof ApiResponseError ? error : undefined;
  const retryButton = (
    <Button variant="secondary" onClick={retry}>
      Try again
    </Button>
  );
  let body;
  if (response && [401, 403, 404].includes(response.response.status)) {
    body = <Denied title="Finding not found" message="This finding could not be found." />;
  } else if (error) {
    body = response?.problem ? (
      <ErrorDisplay problem={response.problem as ProblemDetails} action={retryButton} />
    ) : (
      <ErrorPanel
        title="The finding could not be loaded"
        message="The finding could not be loaded. Try again."
        action={retryButton}
      />
    );
  } else if (!data) {
    body = <Loading message="Loading finding…" />;
  } else {
    const { scan, finding, tracking } = data;
    body = (
      <>
        {/* Scanner text is untrusted: rendered as text by React, never as markup. */}
        <p className={styles.eyebrow}>{findingId(finding)}</p>
        <h1 id="finding-heading">{finding.title}</h1>
        <p className={styles.intro}>
          Detected by Slither ({finding.detector}) · Static analysis finding, not a verified
          exploit.
        </p>
        <div className={styles.panel}>
          <div className={styles.badges}>
            <StatusBadge domain="findingSeverity" value={finding.severity} variant="outlined" />
            {tracking && (
              <StatusBadge domain="findingPresence" value={tracking.presence} variant="outlined" />
            )}
            <span>{finding.confidence} confidence</span>
          </div>
          {tracking ? (
            <p className={styles.note}>
              First detected in {scanRefLabel(tracking.firstSeen)} · commit{" "}
              {tracking.firstSeen.commitSha.slice(0, 7)} ·{" "}
              <LocalTime value={tracking.firstSeen.startedAt} />
              <br />
              {presenceSummary(tracking)} · Rechecked automatically on later scans
            </p>
          ) : (
            <p className={styles.note}>
              Not tracked: no successful scan of main has reported this finding.
            </p>
          )}
          <dl className={styles.metadata}>
            <div>
              <dt>File</dt>
              <dd>{finding.file ?? "—"}</dd>
            </div>
            <div>
              <dt>Line</dt>
              <dd>{finding.line ?? "—"}</dd>
            </div>
            <div>
              <dt>Contract</dt>
              <dd>{finding.contract ?? "—"}</dd>
            </div>
            <div>
              <dt>Function</dt>
              <dd>{finding.functionSignature ?? "—"}</dd>
            </div>
            <div>
              <dt>Code origin</dt>
              <dd>{originLabels[finding.origin]}</dd>
            </div>
            <div>
              <dt>Detector</dt>
              <dd>{finding.detector}</dd>
            </div>
            <div>
              <dt>Fingerprint</dt>
              <dd>
                <code>{finding.fingerprint}</code>
              </dd>
            </div>
          </dl>
          <p className={styles.note}>
            Detected in{" "}
            <Link className={styles.link} href={scanHref(orgSlug, projectId, scanId)}>
              {runLabel(scan)}
            </Link>{" "}
            · commit {scan.commitSha.slice(0, 7)} · {<LocalTime value={scan.startedAt} />}
          </p>
        </div>
        {tracking && (
          <div className={styles.panel}>
            <h2 id="history-heading">History on main</h2>
            {tracking.history.length >= HISTORY_LIMIT && (
              <p className={styles.note}>Showing the latest {HISTORY_LIMIT} entries.</p>
            )}
            <ol className={styles.history} aria-labelledby="history-heading">
              {tracking.history.map((entry) => (
                <li key={entry.scanId}>
                  <strong>{historyLabels[entry.event]}</strong> in{" "}
                  <Link className={styles.link} href={scanHref(orgSlug, projectId, entry.scanId)}>
                    {scanRefLabel(entry)}
                  </Link>{" "}
                  · commit {entry.commitSha.slice(0, 7)} · <LocalTime value={entry.startedAt} />
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className={styles.panel}>
          <h2>Slither description</h2>
          <p className={styles.description}>{finding.description}</p>
        </div>
      </>
    );
  }
  return (
    <section className={styles.screen} aria-labelledby="finding-heading">
      <ScanBreadcrumb
        backHref={scanHref(orgSlug, projectId, scanId)}
        backLabel="Back to the scan"
        trail={[
          {
            label: "Security",
            href: links.projectOverview(orgSlug, projectId as ProjectId),
          },
          { label: "Scans", href: links.scans(orgSlug, projectId as ProjectId) },
          {
            label: data ? runLabel(data.scan) : "Scan",
            href: scanHref(orgSlug, projectId, scanId),
          },
          { label: data?.finding.title ?? "Finding" },
        ]}
      />
      {body}
    </section>
  );
}

export function FindingScreen({
  orgSlug,
  projectId,
  scanId,
  ordinal,
}: {
  orgSlug: string;
  projectId: string;
  scanId: string;
  ordinal: number;
}) {
  const query = useQuery<FindingResponse>({
    queryKey: ["m4", projectId, "scan-finding", scanId, ordinal],
    enabled: Number.isSafeInteger(ordinal) && ordinal > 0,
    queryFn: async ({ signal }) => {
      const result = await api.GET(
        "/api/v1/projects/{projectId}/security/scans/{scanId}/findings/{ordinal}",
        { params: { path: { projectId, scanId, ordinal } }, signal },
      );
      if (!result.response.ok || !result.data)
        throw new ApiResponseError(result.error, result.response);
      return result.data;
    },
  });
  return (
    <FindingView
      orgSlug={orgSlug}
      projectId={projectId}
      scanId={scanId}
      data={query.data}
      error={query.error}
      retry={() => void query.refetch()}
    />
  );
}
