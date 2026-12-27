"use client";
import { LocalTime } from "#ui/local-time";
import { localDateTimeToUtcInput } from "#format/date-time";
import { useState } from "react";
import Link from "next/link";
import { links, type ProjectId, type RegistryEntryId } from "@chainops/contracts";
import { DataTable, type TableColumn } from "#ui/data-table";
import { Pagination } from "#ui/pagination";
import { Loading, Empty, ErrorPanel } from "#ui/screen-states";
import { Button } from "#ui/button";
import { CopyButton } from "#ui/copy-button";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Select, TextInput } from "../../../components/forms/fields";
import { useEvents, useEvent } from "./use-events";
import { eventsToCsv, filterEvents, shortHash, type EventRow } from "./events";
import styles from "./events.module.css";

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Scope = { orgSlug: string; projectId: string };
function Breadcrumb({ orgSlug, projectId }: Scope) {
  return (
    <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
      <Link
        href={links.events(orgSlug, projectId as ProjectId)}
        aria-label="Back to contract events"
      >
        <img src="/figma/m3-events/back.svg" width={30} height={30} alt="" />
      </Link>
      <span>Operate</span>
      <span aria-hidden="true">›</span>
      <Link href={links.monitoring(orgSlug, projectId as ProjectId)}>Monitoring</Link>
    </nav>
  );
}
function EventsError({ error, retry }: { error: unknown; retry: () => void }) {
  const action = (
    <Button onClick={retry} variant="secondary">
      Retry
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
    <ErrorPanel title="Events could not be loaded" message="Try again shortly." action={action} />
  );
}
export function EventsScreen({ orgSlug, projectId }: Scope) {
  const [cursor, setCursor] = useState<string | null>(null);
  const [history, setHistory] = useState<(string | null)[]>([]);
  const [limit, setLimit] = useState(10);
  const [live, setLive] = useState(true);
  const [search, setSearch] = useState("");
  const [contract, setContract] = useState("");
  const [event, setEvent] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const result = useEvents(orgSlug, projectId, cursor, limit, live);
  const rows = result.data?.items ?? [];
  const visible = filterEvents(
    rows,
    search,
    contract,
    event,
    localDateTimeToUtcInput(from),
    localDateTimeToUtcInput(to),
  );
  const detailHref = (id: string) =>
    `${links.events(orgSlug, projectId as ProjectId)}/${encodeURIComponent(id)}`;
  const columns: [TableColumn<EventRow>, ...TableColumn<EventRow>[]] = [
    { id: "time", header: "Time (local)", cell: (row) => <LocalTime value={row.blockTime} /> },
    {
      id: "event",
      header: "Event",
      cell: (row) => (
        <span className={row.isInvalidated ? styles.invalidated : styles.pill}>
          {row.eventName ?? "Undecoded"}
          {row.isInvalidated && " · Invalidated"}
        </span>
      ),
    },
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
          {row.contractName}
        </Link>
      ),
    },
    {
      id: "tx",
      header: "Transaction Hash",
      cell: (row) => <span title={row.txHash}>{shortHash(row.txHash)}</span>,
    },
    { id: "block", header: "Block", cell: (row) => row.blockNumber },
    {
      id: "details",
      header: "Details",
      cell: (row) => (
        <Link
          href={detailHref(row.id)}
          aria-label={`View ${row.eventName ?? "undecoded"} event ${row.id}`}
        >
          View →
        </Link>
      ),
    },
  ];
  return (
    <section className={styles.screen}>
      <Breadcrumb orgSlug={orgSlug} projectId={projectId} />
      <header className={styles.header}>
        <div>
          <h1>Contract Events</h1>
          <p>Browse decoded events from monitored contracts.</p>
        </div>
        <div className={styles.actions}>
          <Button
            variant="secondary"
            disabled={visible.length === 0}
            onClick={() => downloadCsv(`events-${projectId}.csv`, eventsToCsv(visible))}
          >
            Export CSV
          </Button>
          <Button variant="secondary" aria-pressed={live} onClick={() => setLive(!live)}>
            {live ? "● Live" : "Live off"}
          </Button>
        </div>
      </header>
      <div className={styles.filters}>
        <div className={styles.search}>
          <img src="/figma/m3-events/search.svg" width={18} height={18} alt="" />
          <TextInput
            label="Search this page"
            placeholder="Search events or transactions…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          label="Contract on this page"
          value={contract}
          onChange={(e) => setContract(e.target.value)}
        >
          <option value="">All contracts</option>
          {contract && !rows.some((row) => row.watcherId === contract) && (
            <option value={contract}>Selected contract (absent from this page)</option>
          )}
          {[...new Map(rows.map((row) => [row.watcherId, row])).values()].map((row) => (
            <option key={row.watcherId} value={row.watcherId}>
              {row.contractName} · {shortHash(row.contractAddress)}
            </option>
          ))}
        </Select>
        <Select label="Event on this page" value={event} onChange={(e) => setEvent(e.target.value)}>
          <option value="">All events</option>
          {event && !rows.some((row) => row.eventSignature === event) && (
            <option value={event}>{event} (absent from this page)</option>
          )}
          {[
            ...new Set(rows.flatMap((row) => (row.eventSignature ? [row.eventSignature] : []))),
          ].map((signature) => (
            <option key={signature}>{signature}</option>
          ))}
        </Select>
        <TextInput
          label="From (local time)"
          type="datetime-local"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <TextInput
          label="To (local time)"
          type="datetime-local"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      <p className={styles.hint}>
        Filters apply to this page. Live controls this browser view; monitoring continues in the
        worker.
      </p>
      {result.isError ? (
        <EventsError error={result.error} retry={() => void result.refetch()} />
      ) : (
        <>
          <DataTable
            caption="Contract events"
            rows={visible}
            getRowId={(row) => row.id}
            columns={columns}
            busy={result.isPending}
            loading={<Loading message="Loading events…" />}
            empty={
              <Empty
                title={rows.length ? "No events match these filters" : "No events yet"}
                message="Confirmed events appear here after the watcher indexes them."
              />
            }
          />
          <div className={styles.footer}>
            <Select
              label="Results per page"
              value={String(limit)}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setCursor(null);
                setHistory([]);
              }}
            >
              {[10, 25, 50].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </Select>
            <Pagination
              label="Event pages"
              busy={result.isFetching}
              positionLabel={`Page ${history.length + 1}`}
              rangeLabel={`${visible.length} events shown`}
              {...(history.length
                ? {
                    previous: () => {
                      setCursor(history.at(-1) ?? null);
                      setHistory(history.slice(0, -1));
                    },
                  }
                : {})}
              {...(result.data?.nextCursor
                ? {
                    next: () => {
                      setHistory([...history, cursor]);
                      setCursor(result.data.nextCursor);
                    },
                  }
                : {})}
            />
          </div>
        </>
      )}
    </section>
  );
}
export function EventScreen({ orgSlug, projectId, eventId }: Scope & { eventId: string }) {
  const result = useEvent(orgSlug, projectId, eventId);
  const [tab, setTab] = useState<"raw" | "abi">("raw");
  const row = result.data;
  const eventHref = (id: string) =>
    `${links.events(orgSlug, projectId as ProjectId)}/${encodeURIComponent(id)}`;
  return (
    <section className={styles.screen}>
      <Breadcrumb orgSlug={orgSlug} projectId={projectId} />
      {result.isError ? (
        <EventsError error={result.error} retry={() => void result.refetch()} />
      ) : !row ? (
        <Loading message="Loading event…" />
      ) : (
        <>
          <header className={styles.header}>
            <div>
              <h1>
                {row.eventName ?? "Undecoded"} · {row.decodedParameters ? "Decoded" : "Raw log"}
              </h1>
              <p>Indexed event emitted by {row.contractName}.</p>
            </div>
            <nav className={styles.neighbors} aria-label="Adjacent events">
              {row.previousId && <Link href={eventHref(row.previousId)}>← Previous</Link>}
              {row.nextId && <Link href={eventHref(row.nextId)}>Next →</Link>}
            </nav>
          </header>
          {row.isInvalidated && (
            <p role="status" className={styles.invalidated}>
              Invalidated by a chain reorganization. This evidence is retained and is not a
              canonical event.
            </p>
          )}
          <div className={styles.release}>
            <div>
              <small>RELEASE CONTEXT</small>
              <h2>{row.contractName}</h2>
              <span>Revision {row.commitSha.slice(0, 7)}</span>
            </div>
            <Link href={links.run(orgSlug, projectId as ProjectId, row.runNumber)}>
              Run #{row.runNumber}
            </Link>
          </div>
          <div className={styles.detailGrid}>
            <section className={styles.card}>
              <h2>Overview</h2>
              <dl>
                {(
                  [
                    ["Contract", row.contractName],
                    ["Address", row.contractAddress],
                    ["Event", row.eventSignature ?? "Unable to decode"],
                    ["Transaction Hash", row.txHash],
                    ["Block Number", row.blockNumber],
                    ["Block Timestamp", <LocalTime key="block-time" value={row.blockTime} />],
                    ["Log Index", row.logIndex],
                    ["Transaction Index", row.transactionIndex],
                    ["Chain ID", row.chainId],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      {value}
                      {(label === "Address" || label === "Transaction Hash") && (
                        <CopyButton value={value} label={`Copy ${label.toLowerCase()}`} />
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
            <div className={styles.evidence}>
              <section className={styles.card}>
                <h2>Decoded Event Data</h2>
                {row.decodedParameters ? (
                  Object.entries(row.decodedParameters).map(([name, value]) => (
                    <div className={styles.parameter} key={name}>
                      <small>{name}</small>
                      <code>{typeof value === "string" ? value : JSON.stringify(value)}</code>
                    </div>
                  ))
                ) : (
                  <p>This log could not be decoded. Raw evidence is available below.</p>
                )}
              </section>
              <div className={styles.tabs} role="tablist" aria-label="Event evidence">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "raw"}
                  onClick={() => setTab("raw")}
                >
                  Raw Log
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "abi"}
                  onClick={() => setTab("abi")}
                >
                  ABI
                </button>
              </div>
              <pre role="tabpanel" aria-label={tab === "raw" ? "Raw Log" : "ABI"}>
                {JSON.stringify(tab === "raw" ? row.rawLog : row.abi, null, 2)}
              </pre>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
