"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { links, type ProjectId, RUN_STATUS_VALUES, RUN_OUTCOME_VALUES } from "@chainops/contracts";
import { DataTable, type TableColumn } from "#ui/data-table";
import { Dialog } from "#ui/dialog";
import { Pagination } from "#ui/pagination";
import { StatusBadge } from "#ui/status-badge";
import { Empty, Loading, ErrorPanel } from "#ui/screen-states";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { statusBadges } from "#ui/status-badge-map";
import { RunTabs } from "../artifacts/run-tabs";
import { useRuns, useRun, useCancelRun, useStageLog } from "./use-runs";
import { type RunStage, type RunSummary, formatRunDuration, stageLabels } from "./runs";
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
  const [branch, setBranch] = useState("");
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
        (branch === "" || branch === run.branch) &&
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
              <option value="">All branches</option>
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

function StageLogPanel({
  projectId,
  runNumber,
  stage,
}: {
  readonly projectId: string;
  readonly runNumber: number;
  readonly stage: RunStage;
}) {
  const log = useStageLog(projectId, runNumber, stage.name, stage.status);
  const label = `${stageLabels[stage.name]} log`;
  if (stage.status === "skipped") return <p>This stage did not run, so it has no log.</p>;
  if (stage.status === "pending" || stage.status === "running")
    return <p>The log appears when this stage finishes.</p>;
  if (log.isPending) return <Loading message="Loading log…" />;
  if (log.error)
    return (
      <p role="alert">
        The log could not be loaded.{" "}
        <Button variant="secondary" onClick={() => void log.refetch()}>
          Try again
        </Button>
      </p>
    );
  if (log.data.text === "") return <p>No log was stored for this stage.</p>;
  return (
    <pre className={styles.log} aria-label={label} tabIndex={0}>
      {log.data.text}
    </pre>
  );
}

/** Cancel this run (#241): a confirm dialog, then shows Cancelled once the server answers. */
function CancelRunControl({
  orgSlug,
  projectId,
  runNumber,
  status,
}: Scope & { readonly runNumber: number; readonly status: RunSummary["status"] }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const cancel = useCancelRun(orgSlug, projectId, runNumber);
  if (status !== "queued" && status !== "running") return null;

  async function confirm() {
    setError(undefined);
    try {
      await cancel.mutateAsync();
      setOpen(false);
    } catch (err) {
      setError(
        err instanceof ApiResponseError && err.response.status === 409
          ? "This run already finished."
          : err instanceof ApiResponseError && err.response.status === 403
            ? "You do not have permission to cancel this run."
            : "Could not cancel this run. Try again.",
      );
    }
  }

  return (
    <>
      <Button
        variant="caution"
        onClick={() => {
          setError(undefined);
          setOpen(true);
        }}
      >
        Cancel run
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!cancel.isPending) setOpen(next);
        }}
        title="Cancel this run?"
        description={
          status === "queued"
            ? "This run has not started yet. It will be marked Cancelled right away."
            : "The run will stop as soon as possible. Stages already finished keep their result."
        }
        dismissible={!cancel.isPending}
        footer={
          <div className={styles.views}>
            <Button variant="secondary" disabled={cancel.isPending} onClick={() => setOpen(false)}>
              Keep running
            </Button>
            <Button variant="caution" disabled={cancel.isPending} onClick={() => void confirm()}>
              {cancel.isPending ? "Cancelling…" : "Confirm cancel"}
            </Button>
          </div>
        }
      >
        {error && <p role="alert">{error}</p>}
      </Dialog>
    </>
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
  const showSummary =
    selected === "summary" ||
    (selected === null && run.status === "finished" && run.outcome === "passed");
  const stage =
    stages.find((item) => item.name === selected) ??
    stages.find((item) => item.status === "running") ??
    stages.find((item) => item.status === "failed") ??
    stages[0];
  return (
    <section className={styles.screen} aria-labelledby="run-heading">
      <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
        <Link
          href={links.builds(orgSlug, projectId as ProjectId)}
          aria-label="Back to pipeline runs"
        >
          <Image src="/pipeline/back.svg" width={30} height={30} alt="" />
        </Link>
        <Link href={links.builds(orgSlug, projectId as ProjectId)}>Pipeline Runs</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Run #{run.runNumber}</span>
      </nav>
      <div className={styles.header}>
        <h1 id="run-heading">Pipeline Run #{run.runNumber}</h1>
        <CancelRunControl
          orgSlug={orgSlug}
          projectId={projectId}
          runNumber={run.runNumber}
          status={run.status}
        />
      </div>
      <RunTabs
        orgSlug={orgSlug}
        projectId={projectId}
        runNumber={run.runNumber}
        current="summary"
      />
      <div className={styles.runState} role="status" aria-live="polite">
        <RunBadge run={run} />
        <span>
          Triggered by {{ push: "push", manual: "manual run", rerun: "re-run" }[run.trigger]} to{" "}
          {run.branch}
          {run.durationMs === null ? "" : ` · ${formatRunDuration(run.durationMs)}`}
        </span>
      </div>
      <div className={styles.commit}>
        <div>
          <span className={styles.eyebrow}>Commit context</span>
          <strong>
            <code>{run.commitSha?.slice(0, 7) ?? "—"}</code>
          </strong>
          <span>
            {run.branch} · {{ push: "Push", manual: "Manual", rerun: "Re-run" }[run.trigger]}
          </span>
        </div>
        <div className={styles.runContext}>
          <strong>Run #{run.runNumber}</strong>
          <time dateTime={run.createdAt}>{new Date(run.createdAt).toLocaleString()}</time>
        </div>
      </div>
      <div className={run.status === "finished" ? styles.finished : styles.panel}>
        {stages.length === 0 ? (
          <Empty
            title={run.status === "queued" ? "Waiting in queue" : "No stage results yet"}
            message="Stage progress will appear here as the run executes."
          />
        ) : (
          <>
            <ol className={styles.stages} aria-label="Pipeline stages">
              {stages.map((item) => (
                <li key={item.name} data-status={item.status}>
                  <button
                    type="button"
                    aria-label={`${stageLabels[item.name]} ${item.status}`}
                    aria-pressed={
                      run.status !== "queued" && !showSummary && stage?.name === item.name
                    }
                    onClick={() => setSelected(item.name)}
                  >
                    <span className={styles.marker} aria-hidden="true">
                      {item.status === "passed" || item.status === "failed" ? (
                        <Image
                          src={`/pipeline/${item.status === "passed" ? "complete" : "failed"}.svg`}
                          width={30}
                          height={30}
                          alt=""
                        />
                      ) : item.status === "cancelled" ? (
                        "×"
                      ) : (
                        "—"
                      )}
                    </span>
                    <strong>{stageLabels[item.name]}</strong>
                    <span className={styles.stageTiming}>
                      {run.status === "queued"
                        ? "Waiting"
                        : run.status === "finished" &&
                            item.status === "passed" &&
                            item.durationMs !== null
                          ? formatRunDuration(item.durationMs)
                          : {
                              passed: "Complete",
                              running: "In progress",
                              pending: "Pending",
                              failed: "Failed",
                              skipped: "Not run",
                              cancelled: "Cancelled",
                            }[item.status]}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            {run.status === "finished" && (
              <div className={styles.views} aria-label="Run views">
                <Button
                  variant={showSummary ? "primary" : "secondary"}
                  aria-pressed={showSummary}
                  onClick={() => setSelected("summary")}
                >
                  Summary
                </Button>
              </div>
            )}
            {showSummary ? (
              <section
                className={`${styles.output} ${styles.summaryOutput}`}
                aria-label="Run summary"
              >
                <div className={styles.reportHeading}>
                  <h2>Run summary</h2>
                  <RunBadge run={run} />
                </div>
                <dl className={styles.summary}>
                  <div>
                    <dt>Commit</dt>
                    <dd>
                      <code>{run.commitSha ?? "—"}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Branch</dt>
                    <dd>{run.branch}</dd>
                  </div>
                  <div>
                    <dt>Trigger</dt>
                    <dd>{{ push: "Push", manual: "Manual", rerun: "Re-run" }[run.trigger]}</dd>
                  </div>
                  <div>
                    <dt>Duration</dt>
                    <dd>{formatRunDuration(run.durationMs)}</dd>
                  </div>
                  <div>
                    <dt>Created</dt>
                    <dd>
                      <time dateTime={run.createdAt}>
                        {new Date(run.createdAt).toLocaleString()}
                      </time>
                    </dd>
                  </div>
                  {run.finishedAt && (
                    <div>
                      <dt>Finished</dt>
                      <dd>
                        <time dateTime={run.finishedAt}>
                          {new Date(run.finishedAt).toLocaleString()}
                        </time>
                      </dd>
                    </div>
                  )}
                </dl>
                <details className={styles.stageSummaries}>
                  <summary>Stage summaries</summary>
                  {stages.map((item) => (
                    <section key={item.name} aria-label={`${stageLabels[item.name]} summary`}>
                      <h3>{stageLabels[item.name]}</h3>
                      <p>
                        <StatusBadge domain="stageStatus" value={item.status} /> ·{" "}
                        {formatRunDuration(item.durationMs)}
                      </p>
                      <pre>{item.summary ?? "No output reported for this stage."}</pre>
                      {item.isLogTruncated && (
                        <p role="note">Output was truncated at the run log limit.</p>
                      )}
                    </section>
                  ))}
                </details>
              </section>
            ) : run.status === "queued" ? (
              <section className={styles.output} aria-label="Queue status">
                <h2>Waiting in queue</h2>
                <p>Stage progress will appear when this run starts.</p>
              </section>
            ) : (
              stage && (
                <section className={styles.output} aria-label={`${stageLabels[stage.name]} output`}>
                  <h2>
                    {stageLabels[stage.name]}
                    {stage.status === "running"
                      ? " in progress"
                      : stage.status === "failed"
                        ? " stage failed"
                        : ""}
                  </h2>
                  <pre>{stage.summary ?? "No output reported for this stage."}</pre>
                  <StageLogPanel
                    key={stage.name}
                    projectId={projectId}
                    runNumber={run.runNumber}
                    stage={stage}
                  />
                  {stage.isLogTruncated && (
                    <p role="note">Output was truncated at the run log limit.</p>
                  )}
                </section>
              )
            )}
          </>
        )}
      </div>
      {run.status === "finished" && (
        <Link className={styles.backLink} href={links.builds(orgSlug, projectId as ProjectId)}>
          <span aria-hidden="true">← </span>All pipeline runs
        </Link>
      )}
    </section>
  );
}
