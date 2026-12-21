"use client";
import { useState } from "react";
import Link from "next/link";
import { links, type AlertId, type ProjectId, type RegistryEntryId } from "@chainops/contracts";
import { DataTable, type TableColumn } from "#ui/data-table";
import { Pagination } from "#ui/pagination";
import { Button } from "#ui/button";
import { CopyButton } from "#ui/copy-button";
import { Loading, Empty, ErrorPanel } from "#ui/screen-states";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Select, TextInput } from "../../../components/forms/fields";
import { useAlert, useAlerts } from "./use-alerts";
import { stateLabels, utc, type AlertRow, type AlertState } from "./alerts";
import styles from "./alerts.module.css";
type Scope = { orgSlug: string; projectId: string };
function Breadcrumb({ orgSlug, projectId }: Scope) {
  return (
    <nav className={styles.breadcrumb} aria-label="Breadcrumb">
      <Link href={links.alerts(orgSlug, projectId as ProjectId)} aria-label="Back to alert inbox">
        <img src="/figma/m3-alerts/back.svg" width={30} height={30} alt="" />
      </Link>
      <span>Operate</span>
      <span aria-hidden="true">›</span>
      <Link href={links.alerts(orgSlug, projectId as ProjectId)}>Alerts</Link>
    </nav>
  );
}
function AlertError({ error, retry }: { error: unknown; retry: () => void }) {
  const action = (
    <Button variant="secondary" onClick={retry}>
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
        action={[403, 404].includes(error.response.status) ? undefined : action}
      />
    );
  return (
    <ErrorPanel title="Alerts could not be loaded" message="Try again shortly." action={action} />
  );
}
function Severity({ value }: { value: AlertRow["severity"] }) {
  return (
    <span className={styles.badge} data-severity={value}>
      {value[0]!.toUpperCase() + value.slice(1)}
    </span>
  );
}
function State({ value }: { value: AlertState }) {
  return (
    <span className={styles.badge} data-state={value}>
      {stateLabels[value]}
    </span>
  );
}
export function AlertsScreen({ orgSlug, projectId }: Scope) {
  const [cursor, setCursor] = useState<string | null>(null),
    [history, setHistory] = useState<(string | null)[]>([]);
  const [limit, setLimit] = useState(10),
    [state, setState] = useState<AlertState | "">("");
  const [search, setSearch] = useState(""),
    [severity, setSeverity] = useState("");
  const result = useAlerts(orgSlug, projectId, cursor, limit, state);
  const rows = (result.data?.items ?? []).filter(
    (row) =>
      (!severity || row.severity === severity) &&
      `${row.ruleName} ${row.contractName} ${row.contractAddress} ${row.eventSignature}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const columns: [TableColumn<AlertRow>, ...TableColumn<AlertRow>[]] = [
    { id: "severity", header: "Severity", cell: (row) => <Severity value={row.severity} /> },
    {
      id: "alert",
      header: "Alert",
      cell: (row) => (
        <Link href={links.alert(orgSlug, projectId as ProjectId, row.id as AlertId)}>
          {row.ruleName}
        </Link>
      ),
    },
    { id: "source", header: "Source", cell: () => "Events" },
    {
      id: "target",
      header: "Contract / target",
      cell: (row) => (
        <div>
          <Link
            href={links.registryEntry(
              orgSlug,
              projectId as ProjectId,
              row.registryEntryId as RegistryEntryId,
            )}
          >
            {row.contractName}
          </Link>
          <small className={styles.muted}>
            {row.contractAddress.slice(0, 8)}…{row.contractAddress.slice(-4)}
          </small>
        </div>
      ),
    },
    { id: "last", header: "Last triggered", cell: (row) => utc(row.lastTriggeredAt) },
    { id: "status", header: "Status", cell: (row) => <State value={row.state} /> },
  ];
  return (
    <section className={styles.screen}>
      <Breadcrumb orgSlug={orgSlug} projectId={projectId} />
      <h1>Alert Inbox</h1>
      <p className={styles.muted}>
        Monitor and respond to contract activity and transaction alerts.
      </p>
      <div className={styles.tabs} role="group" aria-label="Filter alerts by status">
        {(["", "open", "acknowledged", "resolved"] as const).map((value) => (
          <Button
            key={value}
            variant="secondary"
            aria-pressed={state === value}
            onClick={() => {
              setState(value);
              setCursor(null);
              setHistory([]);
            }}
          >
            {value ? stateLabels[value] : "All alerts"}
          </Button>
        ))}
      </div>
      <div className={styles.filters}>
        <div className={styles.search}>
          <img src="/figma/m3-alerts/search.svg" width={18} height={18} alt="" />
          <TextInput
            label="Search this page"
            placeholder="Search alerts…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          label="Severity on this page"
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
        >
          <option value="">All severities</option>
          <option value="critical">Critical</option>
          <option value="warning">Warning</option>
          <option value="info">Info</option>
        </Select>
      </div>
      <p className={styles.hint}>
        Search and severity filter this page. Newest alerts first; status filters the project.
      </p>
      {result.isError ? (
        <AlertError error={result.error} retry={() => void result.refetch()} />
      ) : (
        <>
          <DataTable
            caption="Alert inbox"
            rows={rows}
            getRowId={(row) => row.id}
            columns={columns}
            busy={!result.data}
            loading={<Loading message="Loading alerts" />}
            empty={
              <Empty
                title="No alerts"
                message="Matching enabled rules raise alerts here. Clear filters to see other results."
              />
            }
          />
          <footer className={styles.footer}>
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
              label="Alert pages"
              positionLabel={`Page ${history.length + 1}`}
              rangeLabel={`${rows.length} alerts shown`}
              previous={
                history.length
                  ? () => {
                      setCursor(history.at(-1) ?? null);
                      setHistory(history.slice(0, -1));
                    }
                  : undefined
              }
              next={
                result.data?.nextCursor
                  ? () => {
                      setHistory([...history, cursor]);
                      setCursor(result.data.nextCursor);
                    }
                  : undefined
              }
              busy={result.isFetching}
            />
          </footer>
        </>
      )}
    </section>
  );
}
export function AlertScreen({ orgSlug, projectId, alertId }: Scope & { alertId: string }) {
  const result = useAlert(orgSlug, projectId, alertId),
    row = result.data;
  if (result.isError)
    return <AlertError error={result.error} retry={() => void result.refetch()} />;
  if (!row) return <Loading message="Loading alert" />;
  return (
    <section className={styles.screen}>
      <Breadcrumb orgSlug={orgSlug} projectId={projectId} />
      <h1>{row.ruleName}</h1>
      <p className={styles.muted}>Confirmed event volume on {row.contractName}.</p>
      <div className={styles.banner}>
        <div>
          <strong>{row.id}</strong>
          <p>
            Rule version {row.ruleVersion} · {row.contractName}
          </p>
          <span>
            First triggered {utc(row.firstTriggeredAt)} · Last triggered {utc(row.lastTriggeredAt)}
          </span>
        </div>
        <div className={styles.tabs}>
          <Severity value={row.severity} />
          <State value={row.state} />
        </div>
      </div>
      <div className={styles.grid}>
        <article className={styles.panel}>
          <h2>Alert summary</h2>
          <strong className={styles.total}>{row.occurrences}</strong>
          <p>Matching windows</p>
          <p>
            <Link
              href={links.registryEntry(
                orgSlug,
                projectId as ProjectId,
                row.registryEntryId as RegistryEntryId,
              )}
            >
              {row.contractName}
            </Link>
          </p>
          <p className={styles.address}>
            {row.contractAddress}{" "}
            <CopyButton value={row.contractAddress} label="Copy contract address" />
          </p>
          <p>Event: {row.eventSignature}</p>
          <p>
            Rule: {row.ruleName} · version {row.ruleVersion}
          </p>
        </article>
        <article className={styles.panel}>
          <h2>Matched UTC windows</h2>
          {row.windows.some((window) => window.invalidatedAt) && (
            <p role="status" className={styles.invalidated}>
              Some evidence was invalidated by a chain reorganization. Those windows no longer
              count; the alert state and sent notifications are unchanged.
            </p>
          )}
          {row.windows.length === 0 ? (
            <p>No window evidence available.</p>
          ) : (
            <ol className={styles.timeline}>
              {row.windows.map((window) => (
                <li key={window.start}>
                  <img src="/figma/m3-alerts/timeline.svg" width={12} height={12} alt="" />
                  <div>
                    <strong className={window.invalidatedAt ? styles.invalidated : undefined}>
                      {window.observedCount} events
                      {window.invalidatedAt && " · Invalidated"}
                    </strong>
                    <p>
                      {utc(window.start)} → {utc(window.end)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {row.windowsLimited && (
            <p className={styles.muted}>Showing the latest 50 matching windows.</p>
          )}
        </article>
      </div>
    </section>
  );
}
