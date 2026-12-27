"use client";
import { LocalTime } from "#ui/local-time";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  links,
  WATCHER_FAILURE_STATUS_VALUES,
  type ProjectId,
  type WatcherFailureId,
  type WatcherId,
} from "@chainops/contracts";
import { DataTable, type TableColumn } from "#ui/data-table";
import { Pagination } from "#ui/pagination";
import { StatusBadge } from "#ui/status-badge";
import { Empty, Loading, ErrorPanel } from "#ui/screen-states";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { CopyButton } from "#ui/copy-button";
import { useFailure, useFailures } from "./use-failures";
import {
  failureCauseText,
  failureTypeLabel,
  filterFailures,
  networkName,
  shortAddress,
  type FailureRow,
} from "./failures";
import styles from "./failures.module.css";

type Scope = { readonly orgSlug: string; readonly projectId: string };
function FailureError({ error, retry }: { readonly error: unknown; readonly retry: () => void }) {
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
  )
    return (
      <ErrorDisplay
        problem={error.problem as ProblemDetails}
        action={error.response.status === 403 || error.response.status === 404 ? undefined : action}
      />
    );
  return (
    <ErrorPanel title="Failures could not be loaded" message="Try again shortly." action={action} />
  );
}
function Breadcrumb({ orgSlug, projectId }: Scope) {
  return (
    <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
      <Link href={links.projectOverview(orgSlug, projectId as ProjectId)}>Operate</Link>
      <span aria-hidden="true">›</span>
      <Link href={links.monitoring(orgSlug, projectId as ProjectId)}>Monitoring</Link>
    </nav>
  );
}
export function FailuresScreen({ orgSlug, projectId }: Scope) {
  const [cursors, setCursors] = useState<readonly (string | null)[]>([null]);
  const [limit, setLimit] = useState(15);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const query = useFailures(orgSlug, projectId, cursors.at(-1) ?? null, limit);
  const items = query.data?.items ?? [];
  const visible = filterFailures(items, search, status);
  const columns: readonly [TableColumn<FailureRow>, ...TableColumn<FailureRow>[]] = [
    {
      id: "contract",
      header: "Contract",
      cell: (row) => row.contractName ?? `Watcher …${row.watcherId.slice(-8)}`,
    },
    { id: "failure", header: "Failure", cell: (row) => failureTypeLabel(row.type) },
    {
      id: "status",
      header: "Status",
      cell: (row) => <StatusBadge domain="watcherFailureStatus" value={row.status} />,
    },
    {
      id: "lastSeen",
      header: "Last seen (local)",
      cell: (row) => <LocalTime value={row.lastFailedAt} />,
    },
    {
      id: "action",
      header: "Action",
      cell: (row) => (
        <Link href={links.failure(orgSlug, projectId as ProjectId, row.id as WatcherFailureId)}>
          View →
        </Link>
      ),
    },
  ];
  return (
    <section className={styles.screen}>
      <Breadcrumb orgSlug={orgSlug} projectId={projectId} />
      <h1>Watcher Failures</h1>
      <p className={styles.intro}>Review indexing, decoding and connection issues.</p>
      {query.isPending ? (
        <Loading message="Loading failures…" />
      ) : query.isError && !query.data ? (
        <FailureError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          {query.isError && <FailureError error={query.error} retry={() => void query.refetch()} />}
          <div className={styles.filters}>
            <label className={styles.search}>
              <Image src="/monitoring/search.svg" width={18} height={18} alt="" />
              <input
                aria-label="Search failures or contracts on this page"
                placeholder="Search failures or contracts…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <select
              aria-label="Status on this page"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="all">All statuses</option>
              {WATCHER_FAILURE_STATUS_VALUES.map((value) => (
                <option key={value} value={value}>
                  {value[0]!.toUpperCase() + value.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <DataTable
            caption="Watcher failures"
            rows={visible}
            getRowId={(row) => row.id}
            columns={columns}
            empty={
              <Empty
                title={items.length ? "No matching failures on this page" : "No failures"}
                message={
                  items.length
                    ? "Change the filters or move to another page."
                    : "Watcher failures appear here when indexing, decoding or connecting to a network fails."
                }
              />
            }
          />
          <footer className={styles.footer}>
            <span>
              {visible.length} of {items.length} failures on this page
            </span>
            <label>
              Results per page{" "}
              <select
                value={limit}
                onChange={(event) => {
                  setLimit(Number(event.target.value));
                  setCursors([null]);
                }}
              >
                <option>15</option>
                <option>30</option>
                <option>50</option>
              </select>
            </label>
            <Pagination
              label="Failure pages"
              busy={query.isFetching}
              positionLabel={`Page ${cursors.length}`}
              previous={cursors.length > 1 ? () => setCursors(cursors.slice(0, -1)) : undefined}
              next={
                query.data?.nextCursor
                  ? () => setCursors([...cursors, query.data.nextCursor])
                  : undefined
              }
            />
          </footer>
        </>
      )}
    </section>
  );
}
export function FailureScreen({
  orgSlug,
  projectId,
  failureId,
}: Scope & { readonly failureId: string }) {
  const query = useFailure(orgSlug, projectId, failureId);
  const row = query.data;
  return (
    <section className={styles.screen}>
      <Breadcrumb orgSlug={orgSlug} projectId={projectId} />
      <h1>Watcher Failure{row?.contractName ? ` · ${row.contractName}` : ""}</h1>
      <p className={styles.intro}>Watcher failure evidence and recovery actions.</p>
      {query.isPending ? (
        <Loading message="Loading failure…" />
      ) : query.isError && !row ? (
        <FailureError error={query.error} retry={() => void query.refetch()} />
      ) : (
        row && (
          <>
            {query.isError && (
              <FailureError error={query.error} retry={() => void query.refetch()} />
            )}
            <article className={styles.panel}>
              <div className={styles.identity}>
                <Image src="/monitoring/failure-circle-x.svg" width={24} height={24} alt="" />
                <div>
                  <h2>{failureTypeLabel(row.type)}</h2>
                  <p>
                    {row.contractName ?? `Watcher …${row.watcherId.slice(-8)}`} ·{" "}
                    {networkName(row.chainId)}
                  </p>
                </div>
                <StatusBadge domain="watcherFailureStatus" value={row.status} />
              </div>
              <dl className={styles.facts}>
                <div>
                  <dt>Network</dt>
                  <dd>{networkName(row.chainId)}</dd>
                </div>
                <div>
                  <dt>Contract</dt>
                  <dd>
                    <Link
                      href={links.watcher(
                        orgSlug,
                        projectId as ProjectId,
                        row.watcherId as WatcherId,
                      )}
                    >
                      {row.contractName ?? `Watcher …${row.watcherId.slice(-8)}`}
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt>Address</dt>
                  <dd>
                    <code title={row.contractAddress}>{shortAddress(row.contractAddress)}</code>{" "}
                    <CopyButton value={row.contractAddress} label="Copy contract address" />
                  </dd>
                </div>
                <div>
                  <dt>First failed</dt>
                  <dd>{<LocalTime value={row.firstFailedAt} />}</dd>
                </div>
                <div>
                  <dt>Last seen</dt>
                  <dd>{<LocalTime value={row.lastFailedAt} />}</dd>
                </div>
                <div>
                  <dt>Retries</dt>
                  <dd>{row.retryCount}</dd>
                </div>
              </dl>
              <div className={styles.cause}>
                <p>Cause</p>
                <p>{failureCauseText(row.type)}</p>
                {row.status === "recovered" && row.recoveredAt ? (
                  <p>Recovered {<LocalTime value={row.recoveredAt} />}. No action needed.</p>
                ) : (
                  <p>
                    Check the watcher&rsquo;s RPC connectivity and the network before retrying.
                    {row.nextRetryAt && (
                      <>
                        {" "}
                        Next automatic retry: <LocalTime value={row.nextRetryAt} />.
                      </>
                    )}
                  </p>
                )}
              </div>
              <div className={styles.actions}>
                <Link
                  className={styles.actionButton}
                  href={links.watcher(orgSlug, projectId as ProjectId, row.watcherId as WatcherId)}
                >
                  View watcher settings
                </Link>
              </div>
            </article>
            <Link className={styles.back} href={links.failures(orgSlug, projectId as ProjectId)}>
              ← Back to failures
            </Link>
          </>
        )
      )}
    </section>
  );
}
