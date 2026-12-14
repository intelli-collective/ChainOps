"use client";

import { links, type ApprovalFilter, type ProjectId } from "@chainops/contracts";
import type { operations } from "@chainops/api-client";
import Link from "next/link";
import { useState } from "react";
import { api } from "#api/client";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { usePolling } from "#polling/use-polling";
import { Button } from "#ui/button";
import { DataTable } from "#ui/data-table";
import { Pagination } from "#ui/pagination";
import { Denied, Empty, ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import styles from "./approvals.module.css";

type Filter = ApprovalFilter | "all";
type ApprovalsPage =
  operations["ApprovalsController_list"]["responses"][200]["content"]["application/json"];
const filterLabels: Record<Filter, string> = {
  all: "All statuses",
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  auto_approved_local_only: "Auto-approved — Local only",
};

const dateFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

type ViewProps = {
  orgSlug: string;
  projectId: string;
  filter: Filter;
  changeFilter: (filter: Filter) => void;
  data: ApprovalsPage | undefined;
  error: unknown;
  retry: () => void;
  previous?: () => void;
  next?: () => void;
};

export function ApprovalsView({
  orgSlug,
  projectId,
  filter,
  changeFilter,
  data,
  error,
  retry,
  previous,
  next,
}: ViewProps) {
  const responseError = error instanceof ApiResponseError ? error : undefined;
  const inaccessible = responseError && [401, 403, 404].includes(responseError.response.status);
  const retryButton = (
    <Button variant="secondary" onClick={retry}>
      Try again
    </Button>
  );
  return (
    <section className={styles.screen} aria-labelledby="approvals-heading">
      <h1 id="approvals-heading">Approvals</h1>
      {inaccessible ? (
        <Denied
          title="Approvals are unavailable"
          message="This project could not be found or you do not have access."
        />
      ) : (
        <>
          <p className={styles.intro}>
            Review approval status for main-branch runs that passed policy.
          </p>
          <div className={styles.toolbar}>
            <label htmlFor="approval-filter">Status</label>
            <select
              id="approval-filter"
              value={filter}
              onChange={(event) => changeFilter(event.currentTarget.value as Filter)}
            >
              {Object.entries(filterLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {error && !data ? (
            responseError?.problem ? (
              <ErrorDisplay
                problem={responseError.problem as ProblemDetails}
                action={retryButton}
              />
            ) : (
              <ErrorPanel title="Approvals could not be loaded" action={retryButton} />
            )
          ) : !data ? (
            <Loading message="Loading approvals…" />
          ) : (
            <>
              {error ? <p role="status">Could not refresh. Showing the last result.</p> : null}
              {data.items.length === 0 ? (
                <Empty
                  title="No approvals found"
                  message={
                    filter === "all"
                      ? "Runs that enter approval will appear here."
                      : "Choose another status to see more runs."
                  }
                />
              ) : (
                <DataTable
                  caption="Approvals"
                  rows={data.items}
                  getRowId={(row) => row.runId}
                  columns={[
                    {
                      id: "run",
                      header: "Pipeline run",
                      cell: (row) => (
                        <div className={styles.run}>
                          <strong>Run #{row.runNumber}</strong>
                          <small>
                            {[row.commitSha?.slice(0, 7), row.branch, row.startedBy]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                          {row.policyDecision === "review_required" ? (
                            <small>{["Review required", ...row.policyReasons].join(" · ")}</small>
                          ) : null}
                        </div>
                      ),
                    },
                    {
                      id: "status",
                      header: "Status",
                      cell: (row) => (
                        <StatusBadge
                          domain="approvalStatus"
                          value={row.status}
                          approvalSource={row.source}
                        />
                      ),
                    },
                    {
                      id: "reviewer",
                      header: "Decided by",
                      cell: (row) => (row.source === "system" ? "System" : (row.decidedBy ?? "—")),
                    },
                    {
                      id: "date",
                      header: "Decided at",
                      cell: (row) =>
                        row.decidedAt ? (
                          <time dateTime={row.decidedAt}>
                            {dateFormat.format(new Date(row.decidedAt))} UTC
                          </time>
                        ) : (
                          "—"
                        ),
                    },
                    { id: "note", header: "Note", cell: (row) => row.note ?? "—" },
                    {
                      id: "action",
                      header: "Action",
                      cell: (row) => (
                        <Link
                          className={styles.link}
                          href={links.approval(orgSlug, projectId as ProjectId, row.runNumber)}
                          aria-label={`Review run #${row.runNumber}`}
                        >
                          Review →
                        </Link>
                      ),
                    },
                  ]}
                />
              )}
              <Pagination label="Approval pages" previous={previous} next={next} />
            </>
          )}
        </>
      )}
    </section>
  );
}

export function ApprovalsScreen({ orgSlug, projectId }: Pick<ViewProps, "orgSlug" | "projectId">) {
  const [filter, setFilter] = useState<Filter>("all");
  const [cursors, setCursors] = useState<readonly string[]>([]);
  const cursor = cursors.at(-1);
  const { data, error, refetch } = usePolling<ApprovalsPage>({
    queryKey: ["m4", "approvals", orgSlug, projectId, filter, cursor ?? null],
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/approvals", {
        params: {
          path: { projectId },
          query: {
            ...(filter === "all" ? {} : { filter }),
            ...(cursor === undefined ? {} : { cursor }),
          },
        },
        signal,
      });
      if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
      if (!result.data) throw new Error("Approvals response is missing.");
      return result.data;
    },
    isTerminal: () => false,
  });
  const nextCursor = data?.nextCursor;
  return (
    <ApprovalsView
      orgSlug={orgSlug}
      projectId={projectId}
      filter={filter}
      changeFilter={(value) => {
        setFilter(value);
        setCursors([]);
      }}
      data={data}
      error={error}
      retry={() => void refetch()}
      previous={cursors.length ? () => setCursors(cursors.slice(0, -1)) : undefined}
      next={nextCursor ? () => setCursors([...cursors, nextCursor]) : undefined}
    />
  );
}
