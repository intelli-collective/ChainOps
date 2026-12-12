"use client";
import { useState } from "react";
import Link from "next/link";
import { links, type ProjectId, RUN_STATUS_VALUES, RUN_OUTCOME_VALUES } from "@chainops/contracts";
import { DataTable, type TableColumn } from "#ui/data-table";
import { Pagination } from "#ui/pagination";
import { StatusBadge } from "#ui/status-badge";
import { Empty, Loading, ErrorPanel } from "#ui/screen-states";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { statusBadges } from "#ui/status-badge-map";
import { useRuns, useRun } from "./use-runs";
import { type RunSummary, formatRunDuration, stageLabels } from "./runs";
import styles from "./runs.module.css";

type Scope = { readonly orgSlug: string; readonly projectId: string };
export function RunBadge({ run }: { readonly run: RunSummary }) {
  if (run.status !== "finished" && run.outcome !== null) {
    return (
      <span>
        <StatusBadge domain="runStatus" value={run.status} /> ·{" "}
        <StatusBadge domain="runOutcome" value={run.outcome} />
      </span>
    );
  }
  return run.outcome === null ? (
    <StatusBadge domain="runStatus" value={run.status} />
  ) : (
    <StatusBadge domain="runOutcome" value={run.outcome} />
  );
}
function RunError({ error, retry }: { readonly error: unknown; readonly retry: () => void }) {
  const action = (
    <Button variant="secondary" onClick={retry}>
      Try again
    </Button>
  );
  if (
    error instanceof ApiResponseError &&
    error.problem &&
    typeof error.problem === "object" &&
    "code" in error.problem
  ) {
    return (
      <ErrorDisplay
        problem={error.problem as ProblemDetails}
        action={error.response.status === 404 || error.response.status === 403 ? undefined : action}
      />
    );
  }
  return (
    <ErrorPanel title="Runs could not be loaded" message="Try again shortly." action={action} />
  );
}
export function RunsScreen({ orgSlug, projectId }: Scope) {
  const [cursors, setCursors] = useState<readonly (string | null)[]>([null]);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [branch, setBranch] = useState("all");
  const cursor = cursors[cursors.length - 1] ?? null;
  const query = useRuns(orgSlug, projectId, cursor, limit);
  const columns: readonly [TableColumn<RunSummary>, ...TableColumn<RunSummary>[]] = [
    {
      id: "run",
      header: "Run",
      cell: (run) => (
        <Link href={links.run(orgSlug, projectId as ProjectId, run.runNumber)}>
          #{run.runNumber}
        </Link>
      ),
    },
    {
      id: "commit",
      header: "Commit",
      cell: (run) => (
        <code title={run.commitSha ?? undefined}>{run.commitSha?.slice(0, 7) ?? "—"}</code>
      ),
    },
    { id: "branch", header: "Branch", cell: (run) => run.branch },
    { id: "duration", header: "Duration", cell: (run) => formatRunDuration(run.durationMs) },
    { id: "status", header: "Status", cell: (run) => <RunBadge run={run} /> },
    {
      id: "trigger",
      header: "Author · Trigger",
      cell: (run) => (
        <span title={run.triggeredByUserId ?? undefined}>
          {run.triggeredByUserId ? `…${run.triggeredByUserId.slice(-8)}` : "—"} ·{" "}
          {{ push: "Push", manual: "Manual", rerun: "Re-run" }[run.trigger]}
        </span>
      ),
    },
    {
      id: "started",
      header: "Created",
      cell: (run) => (
        <time dateTime={run.createdAt}>{new Date(run.createdAt).toLocaleString()}</time>
      ),
    },
  ];
  const rows =
    query.data?.items.filter(
      (run) =>
        (status === "all" || status === run.status || status === run.outcome) &&
        (branch === "all" || branch === run.branch) &&
        `${run.runNumber} ${run.commitSha ?? ""} ${run.branch}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    ) ?? [];
  return (
    <section className={styles.screen} aria-labelledby="runs-heading">
      <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
        <span>Build (CI) Pipeline</span>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Pipeline Runs</span>
      </nav>
      <h1 id="runs-heading">Pipeline Runs</h1>
      <p className={styles.intro}>Build, test, and analyze smart contracts with security checks.</p>
      {query.isPending ? (
        <Loading message="Loading runs…" />
      ) : query.error ? (
        <RunError error={query.error} retry={() => void query.refetch()} />
      ) : query.data?.items.length === 0 && cursor === null ? (
        <Empty
          title="No runs yet"
          message="Pipeline runs will appear here when your project runs a build."
        />
      ) : (
        <>
          <div className={styles.tools}>
            <input
              aria-label="Search runs on this page"
              type="search"
              placeholder="Search this page by run, commit or branch…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select
              aria-label="Filter status on this page"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="all">All statuses</option>
              {RUN_STATUS_VALUES.filter((value) => value !== "finished").map((value) => (
                <option key={value} value={value}>
                  {statusBadges.runStatus[value][0]}
                </option>
              ))}
              {RUN_OUTCOME_VALUES.map((value) => (
                <option key={value} value={value}>
                  {statusBadges.runOutcome[value][0]}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter branch on this page"
              value={branch}
              onChange={(event) => setBranch(event.target.value)}
            >
              <option value="all">All branches</option>
              {[...new Set(query.data?.items.map((run) => run.branch))].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
          <DataTable
            caption="Pipeline runs"
            rows={rows}
            getRowId={(run) => run.runId}
            columns={columns}
            busy={query.isFetching}
            empty="No matching runs on this page"
          />
          <div className={styles.footer}>
            <label>
              Results per page{" "}
              <select
                aria-label="Results per page"
                value={limit}
                onChange={(event) => {
                  setLimit(Number(event.target.value));
                  setCursors([null]);
                }}
              >
                {[10, 15, 25, 50].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <Pagination
              label="Pipeline runs pages"
              busy={query.isFetching}
              positionLabel={`Page ${cursors.length}`}
              rangeLabel={`Showing ${rows.length} runs on this page`}
              previous={cursors.length > 1 ? () => setCursors(cursors.slice(0, -1)) : undefined}
              next={
                query.data?.nextCursor
                  ? () => setCursors([...cursors, query.data.nextCursor])
                  : undefined
              }
            />
          </div>
        </>
      )}
    </section>
  );
}

export function RunScreen({
  orgSlug,
  projectId,
  runNumber,
}: Scope & { readonly runNumber: number }) {
  const query = useRun(orgSlug, projectId, runNumber);
  const [selected, setSelected] = useState<string | null>(null);
  if (!Number.isSafeInteger(runNumber) || runNumber < 1)
    return <ErrorPanel title="Not found or no access" message="This run could not be found." />;
  if (query.isPending) return <Loading message="Loading run…" />;
  if (query.error || !query.data)
    return <RunError error={query.error} retry={() => void query.refetch()} />;
  const run = query.data;
  const stages = [...run.stages].sort((a, b) => a.position - b.position);
  const stage =
    stages.find((item) => item.name === selected) ??
    stages.find((item) => item.status === "running") ??
    stages.find((item) => item.status === "failed") ??
    stages[0];
  return (
    <section className={styles.screen} aria-labelledby="run-heading">
      <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
        <Link href={links.builds(orgSlug, projectId as ProjectId)}>Pipeline Runs</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Run #{run.runNumber}</span>
      </nav>
      <h1 id="run-heading">Pipeline Run #{run.runNumber}</h1>
      <div className={styles.runState} role="status" aria-live="polite">
        <RunBadge run={run} />
        <span>
          {run.branch} · {formatRunDuration(run.durationMs)}
        </span>
      </div>
      <div className={styles.commit}>
        <div>
          <span className={styles.eyebrow}>Current commit</span>
          <strong>
            <code>{run.commitSha?.slice(0, 7) ?? "—"}</code>
          </strong>
          <span>
            {run.branch} · {{ push: "Push", manual: "Manual", rerun: "Re-run" }[run.trigger]}
          </span>
        </div>
        <time dateTime={run.createdAt}>{new Date(run.createdAt).toLocaleString()}</time>
      </div>
      <div className={styles.panel}>
        {stages.length === 0 ? (
          <Empty
            title={run.status === "queued" ? "Waiting to start" : "No stage results yet"}
            message="Stage progress will appear here as the run executes."
          />
        ) : (
          <>
            <ol className={styles.stages} aria-label="Pipeline stages">
              {stages.map((item) => (
                <li key={item.name}>
                  <button
                    type="button"
                    aria-pressed={stage?.name === item.name}
                    onClick={() => setSelected(item.name)}
                  >
                    <strong>{stageLabels[item.name]}</strong>
                    <StatusBadge domain="stageStatus" value={item.status} />
                  </button>
                </li>
              ))}
            </ol>
            {stage && (
              <section className={styles.output} aria-label={`${stageLabels[stage.name]} output`}>
                <h2>{stageLabels[stage.name]}</h2>
                <p>
                  <StatusBadge domain="stageStatus" value={stage.status} /> ·{" "}
                  {formatRunDuration(stage.durationMs)}
                </p>
                <pre>{stage.summary ?? "No output reported for this stage."}</pre>
                {stage.isLogTruncated && (
                  <p role="note">Output was truncated at the run log limit.</p>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </section>
  );
}
