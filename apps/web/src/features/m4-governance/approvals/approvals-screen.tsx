"use client";

import { links, type ApprovalFilter, type ProjectId } from "@chainops/contracts";
import type { operations } from "@chainops/api-client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import Image from "next/image";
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
import { ScanBreadcrumb } from "../scans/scan-breadcrumb";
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

const pageSizes = [15, 30, 50] as const;
type PageSize = (typeof pageSizes)[number];
type Filters = { search: string; reviewer: string; decidedFrom: string; decidedThrough: string };
const emptyFilters: Filters = { search: "", reviewer: "", decidedFrom: "", decidedThrough: "" };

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
  filters: Filters;
  applyFilters: (filters: Filters) => void;
  searchActive?: boolean;
  data: ApprovalsPage | undefined;
  error: unknown;
  retry: () => void;
  allowSelfApproval?: boolean;
  page: number;
  pageSize: PageSize;
  changePageSize: (size: PageSize) => void;
  previous?: () => void;
  next?: () => void;
};

export function ApprovalsView({
  orgSlug,
  projectId,
  filter,
  changeFilter,
  filters,
  applyFilters,
  searchActive,
  data,
  error,
  retry,
  allowSelfApproval,
  page,
  pageSize,
  changePageSize,
  previous,
  next,
}: ViewProps) {
  const [draft, setDraft] = useState(filters);
  const invalidDates = Boolean(
    draft.decidedFrom && draft.decidedThrough && draft.decidedFrom > draft.decidedThrough,
  );
  const responseError = error instanceof ApiResponseError ? error : undefined;
  const inaccessible = responseError && [401, 403, 404].includes(responseError.response.status);
  const project = projectId as ProjectId;
  const rangeStart = (page - 1) * pageSize + 1;
  const rangeEnd = rangeStart + (data?.items.length ?? 0) - 1;
  const retryButton = (
    <Button variant="secondary" onClick={retry}>
      Try again
    </Button>
  );
  return (
    <section className={styles.screen} aria-labelledby="approvals-heading">
      <ScanBreadcrumb
        backHref={links.builds(orgSlug, project)}
        backLabel="Back to pipeline runs"
        trail={[{ label: "Approvals" }]}
      />
      <header className={styles.header}>
        <h1 id="approvals-heading">Approvals</h1>
        {!inaccessible && (
          // ASSUMPTION: Policies stays beside Scans until a shared link helper is approved.
          <Link
            className={styles.policyLink}
            href={links.scans(orgSlug, project).replace(/\/scans$/, "/policies")}
          >
            Release Policies
          </Link>
        )}
      </header>
      {inaccessible ? (
        <Denied
          title="Approvals are unavailable"
          message="This project could not be found or you do not have access."
        />
      ) : (
        <>
          <p className={styles.intro}>
            Review approval status for main-branch runs that passed policy.
            {allowSelfApproval === false && (
              <>
                {" "}
                Self-approval is off for this project. See{" "}
                <Link href={links.projectSettings(orgSlug, project, "governance")}>
                  Project Settings → Governance
                </Link>
                .
              </>
            )}
          </p>
          <form
            className={styles.toolbar}
            aria-label="Filter approvals"
            onSubmit={(event) => {
              event.preventDefault();
              if (!invalidDates) applyFilters({ ...draft, search: draft.search.trim() });
            }}
          >
            <label className={styles.search}>
              <Image src="/monitoring/search.svg" width={20} height={20} alt="" />
              <input
                type="search"
                aria-label="Search runs, commits or people"
                placeholder="Search runs, commits or people…"
                maxLength={120}
                value={draft.search}
                onChange={(event) => setDraft({ ...draft, search: event.currentTarget.value })}
              />
            </label>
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
            <select
              aria-label="Reviewer"
              value={draft.reviewer}
              onChange={(event) => setDraft({ ...draft, reviewer: event.currentTarget.value })}
            >
              <option value="">All reviewers</option>
              <option value="system">System</option>
              {data?.reviewers.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <label className={styles.date}>
              Decided from (UTC)
              <input
                type="date"
                value={draft.decidedFrom}
                onChange={(event) => setDraft({ ...draft, decidedFrom: event.currentTarget.value })}
              />
            </label>
            <label className={styles.date}>
              Decided through (UTC)
              <input
                type="date"
                min={draft.decidedFrom || undefined}
                value={draft.decidedThrough}
                onChange={(event) =>
                  setDraft({ ...draft, decidedThrough: event.currentTarget.value })
                }
              />
            </label>
            <Button type="submit" variant="secondary" disabled={invalidDates}>
              Apply
            </Button>
            {(searchActive ||
              filters.reviewer ||
              filters.decidedFrom ||
              filters.decidedThrough) && (
              <Button
                variant="secondary"
                onClick={() => {
                  setDraft(emptyFilters);
                  applyFilters(emptyFilters);
                }}
              >
                Clear filters
              </Button>
            )}
            {invalidDates && <p role="alert">End date must be on or after start date.</p>}
          </form>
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
                    searchActive && next
                      ? "No matches in this batch. Choose Next page to continue searching."
                      : filter !== "all" ||
                          searchActive ||
                          filters.reviewer ||
                          filters.decidedFrom ||
                          filters.decidedThrough
                        ? "No approvals match these filters."
                        : "Runs that enter approval will appear here."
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
                          variant="pill"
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
                          className={
                            row.status === "pending_approval" ? styles.reviewLink : styles.viewLink
                          }
                          href={links.approval(orgSlug, project, row.runNumber)}
                          aria-label={`${row.status === "pending_approval" ? "Review" : "View"} run #${row.runNumber}`}
                        >
                          {row.status === "pending_approval" ? "Review" : "View →"}
                        </Link>
                      ),
                    },
                  ]}
                />
              )}
              <footer className={styles.footer}>
                <span className={styles.range} role="status">
                  {data.items.length
                    ? searchActive
                      ? `${data.items.length} matching approvals on this page`
                      : `Showing ${rangeStart}–${rangeEnd} approvals`
                    : null}
                </span>
                <label className={styles.pageSize}>
                  Results per page
                  <select
                    value={pageSize}
                    onChange={(event) =>
                      changePageSize(Number(event.currentTarget.value) as PageSize)
                    }
                  >
                    {pageSizes.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </label>
                <Pagination
                  label="Approval pages"
                  previous={previous}
                  next={next}
                  positionLabel={`Page ${page}`}
                />
              </footer>
            </>
          )}
        </>
      )}
    </section>
  );
}

export function ApprovalsScreen({ orgSlug, projectId }: Pick<ViewProps, "orgSlug" | "projectId">) {
  const [filter, setFilter] = useState<Filter>("all");
  const [filters, setFilters] = useState(emptyFilters);
  const [pageSize, setPageSize] = useState<PageSize>(15);
  const { data: allowSelfApproval } = useQuery({
    queryKey: ["m4", "project-self-approval", projectId],
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/governance", {
        params: { path: { projectId } },
        signal,
      });
      if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
      const settings: unknown = result.data;
      return settings &&
        typeof settings === "object" &&
        "allowSelfApproval" in settings &&
        typeof settings.allowSelfApproval === "boolean"
        ? settings.allowSelfApproval
        : null;
    },
  });
  const [cursors, setCursors] = useState<readonly string[]>([]);
  const cursor = cursors.at(-1);
  const { data, error, refetch } = usePolling<ApprovalsPage>({
    queryKey: ["m4", "approvals", orgSlug, projectId, filter, filters, pageSize, cursor ?? null],
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/approvals", {
        params: {
          path: { projectId },
          query: {
            limit: pageSize,
            search: filters.search || undefined,
            reviewer: filters.reviewer || undefined,
            decidedFrom: filters.decidedFrom || undefined,
            decidedThrough: filters.decidedThrough || undefined,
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
      filters={filters}
      searchActive={Boolean(filters.search)}
      applyFilters={(value) => {
        setFilters(value);
        setCursors([]);
      }}
      allowSelfApproval={allowSelfApproval ?? undefined}
      page={cursors.length + 1}
      pageSize={pageSize}
      changePageSize={(size) => {
        setPageSize(size);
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
