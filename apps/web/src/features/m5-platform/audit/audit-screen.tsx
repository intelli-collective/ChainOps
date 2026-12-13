"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { DataTable } from "#ui/data-table";
import { Pagination } from "#ui/pagination";
import { Empty, ErrorPanel, Loading } from "#ui/screen-states";
import {
  actionLabel,
  actorLabel,
  formatAuditTime,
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
  data,
  error,
  onRetry,
  previous,
  next,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly data: AuditPage | undefined;
  readonly error: unknown;
  readonly onRetry: () => void;
  readonly previous?: () => void;
  readonly next?: () => void;
}) {
  if (error && (!data || losesAccess(error))) return <LoadError error={error} onRetry={onRetry} />;
  if (!data) return <Loading message="Loading the audit log…" />;

  return (
    <section className={styles.screen} aria-labelledby="audit-heading">
      <p className={styles.breadcrumbs}>
        Manage <ChevronRight size={16} aria-hidden="true" /> Audit log
      </p>
      <h1 id="audit-heading">Audit log</h1>
      <p className={styles.intro}>Who did what in this project, newest first. Times are UTC.</p>
      {error ? <p role="status">Could not refresh. Showing the last result.</p> : null}
      {data.items.length === 0 && !previous ? (
        <Empty
          title="No audit events yet"
          message="Approvals, deployments and other changes will appear here."
        />
      ) : (
        <>
          <DataTable
            caption="Audit log"
            rows={data.items}
            getRowId={(row) => row.id}
            columns={[
              {
                id: "time",
                header: "Date & time",
                cell: (row) => (
                  <time dateTime={row.occurredAt}>{formatAuditTime(row.occurredAt)}</time>
                ),
              },
              { id: "actor", header: "Who", cell: (row) => actorLabel(row.actor) },
              {
                id: "action",
                header: "Action",
                cell: (row) => <span title={row.action}>{actionLabel(row.action)}</span>,
              },
              {
                id: "resource",
                header: "Resource",
                cell: (row) => {
                  const href = resourceHref(orgSlug, projectId, row.resource);
                  return href ? (
                    <Link className={styles.link} href={href}>
                      {resourceLabel(row.resource)}
                    </Link>
                  ) : (
                    resourceLabel(row.resource)
                  );
                },
              },
            ]}
          />
          <Pagination label="Audit log pages" previous={previous} next={next} />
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
  return (
    <AuditView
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
