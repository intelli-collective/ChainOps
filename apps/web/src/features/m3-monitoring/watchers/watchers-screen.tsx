"use client";
import { LocalTime } from "#ui/local-time";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  links,
  WATCHER_STATE_VALUES,
  type ProjectId,
  type RegistryEntryId,
  type WatcherId,
} from "@chainops/contracts";
import { api } from "#api/client";
import { DataTable, type TableColumn } from "#ui/data-table";
import { Pagination } from "#ui/pagination";
import { StatusBadge } from "#ui/status-badge";
import { Empty, Loading, ErrorPanel } from "#ui/screen-states";
import { ErrorDisplay, toErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { CopyButton } from "#ui/copy-button";
import { mapProblemFields } from "../../../components/forms/problem-fields";
import { useWatchers, useWatcher } from "./use-watchers";
import {
  filterWatchers,
  healthSummary,
  networkName,
  pauseLabels,
  settingsFields,
  shortAddress,
  watcherMessages,
  type WatcherDetail,
  type WatcherView,
} from "./watchers";
import styles from "./watchers.module.css";

const tabs = ["events", "abi", "confirmations", "advanced"] as const;
type Tab = (typeof tabs)[number];
const tabLabels: Record<Tab, string> = {
  events: "Events",
  abi: "ABI Source",
  confirmations: "Confirmations",
  advanced: "Advanced",
};

type Scope = { readonly orgSlug: string; readonly projectId: string };
function WatcherError({ error, retry }: { readonly error: unknown; readonly retry: () => void }) {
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
    <ErrorPanel title="Watchers could not be loaded" message="Try again shortly." action={action} />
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
function Health({ items }: { readonly items: readonly WatcherView[] }) {
  const label = healthSummary(items);
  const networks = [...new Set(items.map((item) => item.chainId))];
  const blocks = items.map((item) => item.lastIndexedBlock);
  const minimum =
    blocks.length && blocks.every((block) => block !== null) && networks.length === 1
      ? blocks.reduce((a, b) => (BigInt(a) < BigInt(b) ? a : b))
      : null;
  const intervals = [...new Set(items.map((item) => item.pollIntervalMs))];
  return (
    <section className={styles.health} aria-label="Watcher health">
      <div className={styles.connection} role="status">
        {label === "Connected" && (
          <Image src="/monitoring/connected.svg" alt="" width={19} height={19} />
        )}
        {label}
      </div>
      <dl className={styles.facts}>
        <div>
          <dt>Network</dt>
          <dd>
            {networks.length === 1
              ? networkName(networks[0]!)
              : networks.length
                ? "Multiple networks"
                : "—"}
          </dd>
        </div>
        <div>
          <dt>Last indexed block</dt>
          <dd>{minimum === null ? "Not available" : BigInt(minimum).toLocaleString()}</dd>
        </div>
        <div>
          <dt>Poll interval</dt>
          <dd>
            {intervals.length === 1
              ? `${intervals[0]! / 1000} seconds`
              : intervals.length
                ? "Varies by watcher"
                : "—"}
          </dd>
        </div>
      </dl>
    </section>
  );
}
function Badge({ row }: { readonly row: WatcherView }) {
  return (
    <span className={styles.state}>
      <StatusBadge domain="watcherState" value={row.state} />
      {row.pauseReason && <small>{pauseLabels[row.pauseReason]}</small>}
    </span>
  );
}
/** FR-M3-007 Disconnect (Pause) and Resume Monitoring; hidden for callers without `watcher.manage`. */
function WatcherActions({
  orgSlug,
  projectId,
  row,
  onChanged,
}: {
  readonly orgSlug: string;
  readonly projectId: string;
  readonly row: WatcherDetail;
  readonly onChanged: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!row.canManage) return null;
  const resuming = row.state === "paused";
  const path = { projectId: projectId as ProjectId, watcherId: row.id as WatcherId };
  const send = async () => {
    setPending(true);
    setError(null);
    const response = resuming
      ? await api.POST("/api/v1/projects/{projectId}/watchers/{watcherId}/resume", {
          params: { path },
        })
      : await api.POST("/api/v1/projects/{projectId}/watchers/{watcherId}/pause", {
          params: { path },
        });
    setPending(false);
    if (response.response.ok) {
      onChanged();
      return;
    }
    const problem = response.error as ProblemDetails | undefined;
    setError(
      problem
        ? toErrorDisplay(problem, [watcherMessages]).message
        : "Could not update this watcher. Try again.",
    );
  };
  const remove = async () => {
    setPending(true);
    setError(null);
    const response = await api.DELETE("/api/v1/projects/{projectId}/watchers/{watcherId}", {
      params: { path },
    });
    if (response.response.ok) {
      router.push(links.watchers(orgSlug, projectId as ProjectId));
      router.refresh();
      return;
    }
    setPending(false);
    const problem = response.error as ProblemDetails | undefined;
    setError(
      problem
        ? toErrorDisplay(problem, [watcherMessages]).message
        : "Could not remove this watcher. Try again.",
    );
  };
  return (
    <div className={styles.actions}>
      {resuming ? (
        row.pauseReason === "local_network_reset" ? null : (
          <Button variant="secondary" disabled={pending} onClick={() => void send()}>
            {pending ? "Resuming…" : "Resume monitoring"}
          </Button>
        )
      ) : (
        <Button variant="caution" disabled={pending} onClick={() => void send()}>
          <Image src="/figma/m3-watchers/disconnect.svg" width={15} height={15} alt="" />
          {pending ? "Disconnecting…" : "Disconnect"}
        </Button>
      )}
      <Button variant="caution" disabled={pending} onClick={() => void remove()}>
        {pending ? "Removing…" : "Remove"}
      </Button>
      {error && <p className={styles.actionError}>{error}</p>}
    </div>
  );
}
export function WatchersScreen({ orgSlug, projectId }: Scope) {
  const [cursors, setCursors] = useState<readonly (string | null)[]>([null]);
  const [limit, setLimit] = useState(15);
  const [search, setSearch] = useState("");
  const [state, setState] = useState("all");
  const [network, setNetwork] = useState("all");
  const query = useWatchers(orgSlug, projectId, cursors.at(-1) ?? null, limit);
  const items = query.data?.items ?? [];
  const visible = filterWatchers(items, search, state, network);
  const columns: readonly [TableColumn<WatcherView>, ...TableColumn<WatcherView>[]] = [
    {
      id: "contract",
      header: "Contract",
      cell: (row) => (
        <Link
          href={links.registryEntry(
            orgSlug,
            projectId as ProjectId,
            row.registryEntryId as RegistryEntryId,
          )}
        >
          {row.contractName ?? `Entry …${row.registryEntryId.slice(-8)}`}
        </Link>
      ),
    },
    {
      id: "events",
      header: "Events",
      cell: (row) => `${row.eventCount} ${row.eventCount === 1 ? "event" : "events"}`,
    },
    {
      id: "address",
      header: "Address",
      cell: (row) => <code title={row.contractAddress}>{shortAddress(row.contractAddress)}</code>,
    },
    { id: "network", header: "Network", cell: (row) => networkName(row.chainId) },
    {
      id: "block",
      header: "Last indexed block",
      cell: (row) =>
        row.lastIndexedBlock === null
          ? "Not indexed yet"
          : BigInt(row.lastIndexedBlock).toLocaleString(),
    },
    { id: "state", header: "Status", cell: (row) => <Badge row={row} /> },
    {
      id: "action",
      header: "Action",
      cell: (row) => (
        <Link href={links.watcher(orgSlug, projectId as ProjectId, row.id as WatcherId)}>
          View details →
        </Link>
      ),
    },
  ];
  return (
    <section className={styles.screen}>
      <Breadcrumb orgSlug={orgSlug} projectId={projectId} />
      <div className={styles.titleRow}>
        <h1>Watchers</h1>
        {query.data?.canManage && (
          <Link
            className={styles.primaryLink}
            href={links.addWatcher(orgSlug, projectId as ProjectId)}
          >
            Add contract →
          </Link>
        )}
      </div>
      <p className={styles.intro}>
        Contracts ChainOps is watching on each network, and how far indexing has reached.
      </p>
      {query.isPending ? (
        <Loading message="Loading watchers…" />
      ) : query.isError && !query.data ? (
        <WatcherError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          {query.isError && <WatcherError error={query.error} retry={() => void query.refetch()} />}
          <Health items={visible} />
          <div className={styles.filters}>
            <label className={styles.search}>
              <Image src="/monitoring/search.svg" width={19.6} height={19.6} alt="" />
              <input
                aria-label="Search contracts or addresses on this page"
                placeholder="Search contracts or addresses…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <select
              aria-label="Network on this page"
              value={network}
              onChange={(event) => setNetwork(event.target.value)}
            >
              <option value="all">All networks</option>
              {[...new Set(items.map((item) => item.chainId))].map((chain) => (
                <option key={chain} value={chain}>
                  {networkName(chain)}
                </option>
              ))}
            </select>
            <select
              aria-label="Status on this page"
              value={state}
              onChange={(event) => setState(event.target.value)}
            >
              <option value="all">All statuses</option>
              {WATCHER_STATE_VALUES.map((value) => (
                <option key={value} value={value}>
                  {value[0]!.toUpperCase() + value.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <DataTable
            caption="Watchers"
            rows={visible}
            getRowId={(row) => row.id}
            columns={columns}
            empty={
              <Empty
                title={items.length ? "No matching watchers on this page" : "No watchers yet"}
                message={
                  items.length
                    ? "Change the filters or move to another page."
                    : "A watcher starts after a contract is registered in an environment with automatic monitoring enabled."
                }
              />
            }
          />
          <footer className={styles.footer}>
            <span>
              {visible.length} of {items.length} watchers on this page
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
              label="Watcher pages"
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
function EventsTab({
  orgSlug,
  projectId,
  row,
  onChanged,
}: Scope & { readonly row: WatcherDetail; readonly onChanged: () => Promise<unknown> }) {
  const [busySignature, setBusySignature] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  async function toggle(signature: string, enabled: boolean) {
    setBusySignature(signature);
    setFeedback("");
    try {
      const { data, error } = await api.PATCH(
        "/api/v1/projects/{projectId}/watchers/{watcherId}/subscriptions/{signature}",
        {
          params: {
            path: { projectId, watcherId: row.id, signature },
            header: { "Idempotency-Key": crypto.randomUUID() },
          },
          body: { enabled },
        },
      );
      if (data) {
        await onChanged();
        return;
      }
      const problem: unknown = error;
      setFeedback(
        problem &&
          typeof problem === "object" &&
          "detail" in problem &&
          typeof problem.detail === "string"
          ? problem.detail
          : "This event could not be updated. Try again.",
      );
    } catch {
      setFeedback("This event could not be updated. Check your connection and retry.");
    } finally {
      setBusySignature(null);
    }
  }
  return (
    <>
      <div className={styles.sectionHead}>
        <h2>Subscribed events</h2>
        <Link href={links.addWatcherEvent(orgSlug, projectId as ProjectId, row.id as WatcherId)}>
          + Add event
        </Link>
      </div>
      {feedback && (
        <p role="alert" className={styles.feedback}>
          {feedback}
        </p>
      )}
      {row.subscriptions.length ? (
        <ul className={styles.events}>
          {row.subscriptions.map((event) => (
            <li key={event.signature}>
              <span>{event.signature}</span>
              <label className={styles.toggleRow}>
                <input
                  type="checkbox"
                  checked={event.enabled}
                  disabled={busySignature === event.signature}
                  onChange={() => void toggle(event.signature, !event.enabled)}
                />
                {event.enabled ? "Enabled" : "Disabled"}
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p>No event subscriptions.</p>
      )}
    </>
  );
}
function AbiSourceTab({ row }: { readonly row: WatcherDetail }) {
  if (!row.abiSource)
    return <p role="status">ABI source information is not available right now.</p>;
  const source = row.abiSource;
  return (
    <dl className={styles.facts}>
      <div>
        <dt>Contract</dt>
        <dd>{source.contractName}</dd>
      </div>
      <div>
        <dt>Source path</dt>
        <dd>{source.sourcePath}</dd>
      </div>
      <div>
        <dt>Source revision</dt>
        <dd>
          <code>{source.sourceRevision}</code>
        </dd>
      </div>
      <div>
        <dt>Pipeline evidence</dt>
        <dd>Run #{source.pipelineEvidenceRunNumber}</dd>
      </div>
    </dl>
  );
}
export function WatcherScreen({
  orgSlug,
  projectId,
  watcherId,
}: Scope & { readonly watcherId: string }) {
  const query = useWatcher(orgSlug, projectId, watcherId);
  const row = query.data;
  const [tab, setTab] = useState<Tab>("events");
  const [initialized, setInitialized] = useState(false);
  const [confirmations, setConfirmations] = useState(1);
  const [pollSeconds, setPollSeconds] = useState(2);
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [errors, setErrors] = useState<ReadonlyMap<string, readonly string[]>>(new Map());
  useEffect(() => {
    if (!initialized && row) {
      setConfirmations(row.confirmations);
      setPollSeconds(Math.round(row.pollIntervalMs / 1000));
      setExpectedUpdatedAt(row.updatedAt);
      setInitialized(true);
    }
  }, [initialized, row]);
  async function save() {
    if (!row) return;
    setBusy(true);
    setFeedback("");
    setErrors(new Map());
    try {
      const { data, error } = await api.PUT(
        "/api/v1/projects/{projectId}/watchers/{watcherId}/settings",
        {
          params: {
            path: { projectId, watcherId: row.id },
            header: { "Idempotency-Key": crypto.randomUUID() },
          },
          body: {
            confirmations,
            pollIntervalMs: pollSeconds * 1000,
            expectedUpdatedAt,
          },
        },
      );
      if (data) {
        setFeedback("Settings saved.");
        await query.refetch();
        setInitialized(false);
        return;
      }
      const problem: unknown = error;
      if (
        problem &&
        typeof problem === "object" &&
        "code" in problem &&
        problem.code === "M3_WATCHER_SETTINGS_STALE"
      ) {
        setFeedback("This watcher was just updated. Reload to see the latest.");
        return;
      }
      const result = mapProblemFields(error, settingsFields);
      if (result.kind === "validation") {
        setErrors(result.fields);
        setFeedback(result.summary.join(" ") || "Check the highlighted fields.");
      } else setFeedback("Settings could not be saved. Check your access and try again.");
    } catch {
      setFeedback("Settings could not be saved. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.screen}>
      <Breadcrumb orgSlug={orgSlug} projectId={projectId} />
      <h1>Watcher{row?.contractName ? ` · ${row.contractName}` : ""}</h1>
      <p className={styles.intro}>
        Connection health and event subscriptions for this registered contract.
      </p>
      {query.isPending ? (
        <Loading message="Loading watcher…" />
      ) : query.isError && !row ? (
        <WatcherError error={query.error} retry={() => void query.refetch()} />
      ) : (
        row && (
          <>
            {query.isError && (
              <WatcherError error={query.error} retry={() => void query.refetch()} />
            )}
            <Health items={[row]} />
            <section className={styles.contract} aria-label="Contract">
              <div className={styles.sectionHead}>
                <h2>Contract</h2>
                <div className={styles.actionsRow}>
                  <Badge row={row} />
                  <WatcherActions
                    orgSlug={orgSlug}
                    projectId={projectId}
                    row={row}
                    onChanged={() => void query.refetch()}
                  />
                </div>
              </div>
              <dl className={styles.facts}>
                <div>
                  <dt>Registry entry</dt>
                  <dd>
                    <Link
                      href={links.registryEntry(
                        orgSlug,
                        projectId as ProjectId,
                        row.registryEntryId as RegistryEntryId,
                      )}
                    >
                      …{row.registryEntryId.slice(-8)}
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
                  <dt>Network</dt>
                  <dd>{networkName(row.chainId)}</dd>
                </div>
              </dl>
              <nav className={styles.tabs} aria-label="Watcher settings">
                {tabs.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={value === tab ? styles.tabSelected : styles.tab}
                    aria-current={value === tab ? "true" : undefined}
                    onClick={() => setTab(value)}
                  >
                    {tabLabels[value]}
                  </button>
                ))}
              </nav>
              {feedback && (
                <p
                  role={feedback.includes("saved") ? "status" : "alert"}
                  className={styles.feedback}
                >
                  {feedback}
                </p>
              )}
              {tab === "events" && (
                <EventsTab
                  orgSlug={orgSlug}
                  projectId={projectId}
                  row={row}
                  onChanged={() => query.refetch()}
                />
              )}
              {tab === "abi" && <AbiSourceTab row={row} />}
              {tab === "confirmations" && (
                <div className={styles.settingsGrid}>
                  <label className={styles.settingField}>
                    Required confirmations
                    <input
                      type="number"
                      min={row.confirmations}
                      step={1}
                      value={confirmations}
                      onChange={(event) => setConfirmations(Number(event.target.value))}
                    />
                    {errors.get("confirmations")?.map((message) => (
                      <small key={message} role="alert">
                        {message}
                      </small>
                    ))}
                  </label>
                  <p className={styles.hint}>
                    An event becomes confirmed once the configured number of blocks has been
                    observed. Confirmations can only increase.
                  </p>
                </div>
              )}
              {tab === "advanced" && (
                <div className={styles.settingsGrid}>
                  <label className={styles.settingField}>
                    Polling interval (seconds)
                    <input
                      type="number"
                      min={2}
                      max={60}
                      step={1}
                      value={pollSeconds}
                      onChange={(event) => setPollSeconds(Number(event.target.value))}
                    />
                    {errors.get("pollIntervalMs")?.map((message) => (
                      <small key={message} role="alert">
                        {message}
                      </small>
                    ))}
                  </label>
                  <label className={styles.settingField}>
                    Starting block
                    <input type="text" value={row.startBlock} readOnly disabled />
                  </label>
                  <p className={styles.banner} role="status">
                    Retry policy: Not configured
                  </p>
                </div>
              )}
              {(tab === "confirmations" || tab === "advanced") && (
                <div className={styles.settingsActions}>
                  <Button onClick={() => void save()} disabled={busy || !initialized}>
                    {busy ? "Saving…" : "Save changes"}
                  </Button>
                </div>
              )}
              {row.lastErrorCode && <p role="status">Last connection error: {row.lastErrorCode}</p>}
              <p className={styles.intro}>
                Start block: {row.startBlock} · Checkpoint saved:{" "}
                {row.checkpointSavedAt ? (
                  <LocalTime value={row.checkpointSavedAt} />
                ) : (
                  "Not indexed yet"
                )}
              </p>
            </section>
            <Link className={styles.back} href={links.monitoring(orgSlug, projectId as ProjectId)}>
              ← All watchers
            </Link>
          </>
        )
      )}
    </section>
  );
}
