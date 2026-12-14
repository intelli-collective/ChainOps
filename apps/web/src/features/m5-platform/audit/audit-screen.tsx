"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { useOrgProjects } from "#m5/orgs";
import { Button } from "#ui/button";
import { DataTable } from "#ui/data-table";
import { Pagination } from "#ui/pagination";
import { Empty, ErrorPanel, Loading } from "#ui/screen-states";
import {
  actionLabel,
  actorLabel,
  formatAuditTime,
  formatAuditTimeFull,
  resourceHref,
  resourceLabel,
  type AuditPage,
} from "./audit";
import { useAuditLog } from "./use-audit";
import styles from "./audit.module.css";

/** 401/403/404 mean the data on screen may no longer be the caller's to see. */
export function losesAccess(error: unknown): boolean {
  return error instanceof ApiResponseError && [401, 403, 404].includes(error.response.status);
}

/** 403 is the forbidden state (no `audit.view`); 404 is "not found or no access" (API-06). */
function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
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
      title="The audit log could not be loaded"
      message="Try again shortly."
      action={retry}
    />
  );
}

export function AuditView({
  orgSlug,
  projectId,
  projectName,
  data,
  error,
  onRetry,
  previous,
  next,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  /** Undefined until the project list has loaded. */
  readonly projectName?: string;
  readonly data: AuditPage | undefined;
  readonly error: unknown;
  readonly onRetry: () => void;
  readonly previous?: () => void;
  readonly next?: () => void;
}) {
  if (error && (!data || losesAccess(error))) {
    return (
      <div className={styles.screen}>
        <LoadError error={error} onRetry={onRetry} />
        {/* A later page that fails must not strand the reader: keep the way back. */}
        {previous && !losesAccess(error) ? (
          <Pagination label="Audit trail pages" previous={previous} />
        ) : null}
      </div>
    );
  }
  if (!data) return <Loading message="Loading the audit trail…" />;

  return (
    <section className={styles.screen} aria-labelledby="audit-heading">
      <p className={styles.breadcrumbs}>
        Operate <ChevronRight size={16} aria-hidden="true" /> Audit Trail
      </p>
      <h1 id="audit-heading">Audit Trail</h1>
      <p className={styles.intro}>
        Complete record of actions across your workspace, from code to deployment and operations.
      </p>
      {error ? <p role="status">Could not refresh. Showing the last result.</p> : null}
      {data.items.length === 0 && !previous ? (
        <Empty
          title="No audit events yet"
          message="Approvals, deployments and other changes will appear here."
        />
      ) : (
        <>
          <DataTable
            caption="Audit trail"
            rows={data.items}
            getRowId={(row) => row.id}
            columns={[
              {
                id: "time",
                header: "Time (UTC)",
                cell: (row) => (
                  <time dateTime={row.occurredAt} title={formatAuditTimeFull(row.occurredAt)}>
                    {formatAuditTime(row.occurredAt)}
                  </time>
                ),
              },
              { id: "actor", header: "Actor", cell: (row) => actorLabel(row.actor) },
              {
                id: "action",
                header: "Event",
                cell: (row) => <span title={row.action}>{actionLabel(row.action)}</span>,
              },
              {
                id: "resource",
                header: "Resource",
                cell: (row) => resourceLabel(row.resource),
              },
              { id: "project", header: "Project", cell: () => projectName ?? "—" },
              {
                id: "view",
                header: "View",
                cell: (row) => {
                  const href = resourceHref(orgSlug, projectId, row.resource);
                  return href ? (
                    <Link
                      className={styles.link}
                      href={href}
                      aria-label={`View ${resourceLabel(row.resource)}`}
                    >
                      View →
                    </Link>
                  ) : (
                    "—"
                  );
                },
              },
            ]}
          />
          <Pagination label="Audit trail pages" previous={previous} next={next} />
        </>
      )}
    </section>
  );
}

/** M5.8.F01 / M5.8.F02: the project's audit log (Figma 6290:41726). */
export function AuditScreen({
  orgSlug,
  projectId,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
}) {
  // Cursor history; the last entry is the page on screen (none = first page).
  const [cursors, setCursors] = useState<readonly string[]>([]);
  const { data, error, refetch } = useAuditLog(projectId, cursors.at(-1));
  const nextCursor = data?.nextCursor;
  // Display only: the name from the caller's own project list.
  const projects = useOrgProjects(orgSlug);
  const projectName = projects.data?.projects.find((project) => project.id === projectId)?.name;
  return (
    <AuditView
      orgSlug={orgSlug}
      projectId={projectId}
      projectName={projectName}
      data={data}
      error={error}
      onRetry={() => void refetch()}
      previous={cursors.length ? () => setCursors(cursors.slice(0, -1)) : undefined}
      next={nextCursor ? () => setCursors([...cursors, nextCursor]) : undefined}
    />
  );
}
