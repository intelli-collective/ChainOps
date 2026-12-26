"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { links, type ProjectId } from "@chainops/contracts";
import { api } from "#api/client";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { DataTable } from "#ui/data-table";
import { Denied, Empty, ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import { ScanBreadcrumb } from "./scan-breadcrumb";
import {
  changesLabel,
  countsLabel,
  dateFormat,
  policyFilters,
  revision,
  runLabel,
  scanHref,
  type PolicyFilter,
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
  policyFilter: PolicyFilter;
  onPolicyFilter: (filter: PolicyFilter) => void;
  /** The applied search (branch or commit). */
  search: string;
  onSearch: (search: string) => void;
  error: unknown;
  retry: () => void;
  /** Every scan matching the filters, whatever the page. */
  total?: number;
  pageSize?: number;
  onPageSize?: (size: number) => void;
  /** 1-based. */
  page?: number;
  /** A move is undefined when there is nowhere to go. */
  first?: (() => void) | undefined;
  previous?: (() => void) | undefined;
  next?: (() => void) | undefined;
  last?: (() => void) | undefined;
  busy?: boolean;
};

export const pageSizes = [15, 30, 50] as const;

/** A native select with the Figma chevron; the label is the aria-label, not visible text. */
function Dropdown({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <span className={styles.dropdown}>
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
      <ChevronDown size={18} aria-hidden="true" />
    </span>
  );
}

export function ScansView({
  orgSlug,
  projectId,
  scans,
  filter,
  onFilter,
  policyFilter,
  onPolicyFilter,
  search,
  onSearch,
  error,
  retry,
  total,
  pageSize = pageSizes[0],
  onPageSize,
  page = 1,
  first,
  previous,
  next,
  last,
  busy,
}: ViewProps) {
  const [draft, setDraft] = useState(search);
  const filtered = filter !== "all" || policyFilter !== "all" || search !== "";
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch(draft.trim());
  };
  // There is no Search button: typing searches after a short pause, and Enter searches at once.
  useEffect(() => {
    if (draft.trim() === search) return;
    const timer = setTimeout(() => onSearch(draft.trim()), 350);
    return () => clearTimeout(timer);
  }, [draft, search, onSearch]);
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
          filtered
            ? "No scan matches these filters. Change or clear them to see more scans."
            : "Scans appear here after a run reaches the Slither stage."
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
              id: "policy",
              header: "Policy result",
              cell: (row) =>
                row.policy ? (
                  <StatusBadge domain="policyDecision" value={row.policy.decision} />
                ) : (
                  <span className={styles.muted}>Not evaluated</span>
                ),
            },
            {
              id: "changes",
              header: "vs previous scan",
              cell: (row) => (
                <span className={row.changes ? undefined : styles.muted}>{changesLabel(row)}</span>
              ),
            },
            {
              id: "scanned",
              header: "Scanned (UTC)",
              cell: (row) => (
                <time dateTime={row.startedAt}>{dateFormat.format(new Date(row.startedAt))}</time>
              ),
            },
          ]}
        />
      </>
    );
  }
  const shown = scans?.length ?? 0;
  const from = (page - 1) * pageSize + 1;
  const pages = Math.max(1, Math.ceil((total ?? shown) / pageSize));
  const parent = links.projectOverview(orgSlug, projectId as ProjectId);
  return (
    <section className={styles.screen} aria-labelledby="scans-heading">
      <ScanBreadcrumb
        backHref={parent}
        backLabel="Back to the project"
        trail={[{ label: "Security", href: parent }, { label: "Scans" }]}
      />
      <h1 id="scans-heading">Security Scans</h1>
      {/* ASSUMPTION: policy editor route is local until a shared link builder is coordinated. */}
      <Link href={links.scans(orgSlug, projectId as ProjectId).replace(/\/scans$/, "/policies")}>
        Release policies →
      </Link>
      <p className={styles.intro}>
        Every Slither scan run by the pipeline, newest first. Open a scan to see its findings and
        policy result.
      </p>
      <div className={styles.toolbar}>
        <form role="search" className={styles.search} onSubmit={submit}>
          <Image src="/monitoring/search.svg" width={18} height={18} alt="" />
          <input
            type="search"
            aria-label="Search runs or commits"
            value={draft}
            maxLength={100}
            placeholder="Search runs or commits…"
            onChange={(event) => setDraft(event.target.value)}
          />
        </form>
        <Dropdown
          label="Status"
          value={filter}
          onChange={(value) => onFilter(value as StatusFilter)}
        >
          {filters.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Dropdown>
        <Dropdown
          label="Policy result"
          value={policyFilter}
          onChange={(value) => onPolicyFilter(value as PolicyFilter)}
        >
          {policyFilters.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Dropdown>
      </div>
      {body}
      <p className={styles.tableNote}>
        Runs that stop before the Slither stage (compile or test failures, cancelled runs) have no
        scan.
      </p>
      {scans !== undefined && scans.length > 0 && (
        <nav className={styles.pagination} aria-label="Scan pages">
          <span role="status" className={styles.count}>
            Showing {from}–{from + shown - 1} of {total ?? shown}{" "}
            {(total ?? shown) === 1 ? "scan" : "scans"}
          </span>
          <div className={styles.pager}>
            <label className={styles.count}>
              Results per page:
              <Dropdown
                label="Results per page"
                value={String(pageSize)}
                onChange={(value) => onPageSize?.(Number(value))}
              >
                {pageSizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </Dropdown>
            </label>
            <PageButton label="First page" action={busy ? undefined : first}>
              <ChevronsLeft size={20} aria-hidden="true" />
            </PageButton>
            <PageButton label="Previous page" action={busy ? undefined : previous}>
              <ChevronLeft size={20} aria-hidden="true" />
            </PageButton>
            <span className={styles.count}>
              Page {page} of {pages}
            </span>
            <PageButton label="Next page" action={busy ? undefined : next}>
              <ChevronRight size={20} aria-hidden="true" />
            </PageButton>
            <PageButton label="Last page" action={busy ? undefined : last}>
              <ChevronsRight size={20} aria-hidden="true" />
            </PageButton>
          </div>
        </nav>
      )}
    </section>
  );
}

function PageButton({
  label,
  action,
  children,
}: {
  label: string;
  action: (() => void) | undefined;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant="secondary"
      className={styles.pageButton}
      aria-label={label}
      onClick={action}
      disabled={!action}
    >
      {children}
    </Button>
  );
}

export function ScansScreen({ orgSlug, projectId }: { orgSlug: string; projectId: string }) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [policyFilter, setPolicyFilter] = useState<PolicyFilter>("all");
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState<number>(pageSizes[0]);
  // The cursor each page starts from; the first page has none. Pages are keyset-paged, so the
  // screen walks forward and keeps the way back.
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const client = useQueryClient();
  const cursor = cursors[cursors.length - 1] ?? null;
  const key = (from: string | null) =>
    ["m4", projectId, "scans", filter, policyFilter, search, pageSize, from] as const;
  const fetchPage = async (from: string | null, signal?: AbortSignal): Promise<ScansPage> => {
    const result = await api.GET("/api/v1/projects/{projectId}/security/scans", {
      params: {
        path: { projectId },
        query: {
          limit: pageSize,
          ...(filter === "all" ? {} : { status: filter }),
          ...(policyFilter === "all" ? {} : { policy: policyFilter }),
          ...(search === "" ? {} : { search }),
          ...(from === null ? {} : { cursor: from }),
        },
        ...(signal ? { signal } : {}),
      },
    });
    if (!result.response.ok || !result.data) {
      throw new ApiResponseError(result.error, result.response);
    }
    return result.data;
  };
  const query = useQuery<ScansPage>({
    queryKey: key(cursor),
    // A running scan is looked at again until it ends.
    refetchInterval: (q) =>
      q.state.data?.items.some((scan) => scan.status === "running") ? 5_000 : false,
    queryFn: ({ signal }) => fetchPage(cursor, signal),
  });
  // Bumped whenever the list is restarted, so a walk to the last page that began earlier is dropped.
  const epoch = useRef(0);
  const [walking, setWalking] = useState(false);
  const [walkError, setWalkError] = useState<unknown>();
  const restart = () => {
    epoch.current += 1;
    setWalkError(undefined);
    setCursors([null]);
  };
  const nextCursor = query.data?.nextCursor ?? null;
  const goLast = async () => {
    if (walking) return;
    // A cursor cannot be jumped to, so the last page is reached by walking the pages in between.
    const started = epoch.current;
    const walked = [...cursors];
    // Enough steps to cover every scan once; a list that keeps growing cannot loop forever.
    const limit = Math.ceil((query.data?.total ?? 0) / pageSize) + 1;
    setWalking(true);
    try {
      let from = nextCursor;
      while (from !== null && walked.length <= limit) {
        walked.push(from);
        const at = from;
        const fetched = await client.fetchQuery({
          queryKey: key(at),
          queryFn: () => fetchPage(at),
        });
        from = fetched.nextCursor;
      }
      if (epoch.current === started) setCursors(walked);
    } catch (caught) {
      if (epoch.current === started) setWalkError(caught);
    } finally {
      setWalking(false);
    }
  };
  return (
    <ScansView
      orgSlug={orgSlug}
      projectId={projectId}
      scans={query.data?.items}
      total={query.data?.total}
      filter={filter}
      onFilter={(value) => {
        setFilter(value);
        restart();
      }}
      policyFilter={policyFilter}
      onPolicyFilter={(value) => {
        setPolicyFilter(value);
        restart();
      }}
      search={search}
      onSearch={(value) => {
        setSearch(value);
        restart();
      }}
      pageSize={pageSize}
      onPageSize={(size) => {
        setPageSize(size);
        restart();
      }}
      page={cursors.length}
      first={cursors.length > 1 ? restart : undefined}
      previous={cursors.length > 1 ? () => setCursors(cursors.slice(0, -1)) : undefined}
      next={nextCursor ? () => setCursors([...cursors, nextCursor]) : undefined}
      last={nextCursor ? () => void goLast() : undefined}
      busy={walking || (query.isFetching && query.data === undefined)}
      error={walkError ?? query.error}
      retry={() => {
        setWalkError(undefined);
        void query.refetch();
      }}
    />
  );
}
