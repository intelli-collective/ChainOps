"use client";
import { useState } from "react";
import { LocalTime, LocalTimeZone, useDisplayTimeZone } from "#ui/local-time";
import { formatDateTime } from "#format/date-time";
import Link from "next/link";
import { links, type ProjectId, type WatcherId } from "@chainops/contracts";
import { Loading, Empty, ErrorPanel } from "#ui/screen-states";
import { DataTable, type TableColumn } from "#ui/data-table";
import { StatusBadge } from "#ui/status-badge";
import { Button } from "#ui/button";
import { Select } from "../../../components/forms/fields";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { useOverview } from "./use-overview";
import {
  networkName,
  shortAddress,
  throughputAxisTicks,
  throughputMax,
  throughputSeries,
  throughputTotal,
  watcherHealthSummary,
  type MonitoredContract,
} from "./overview";
import styles from "./overview.module.css";

type Scope = { readonly orgSlug: string; readonly projectId: string };

const SERIES_COLORS = [
  "var(--co-chart-events-deposited)",
  "var(--co-chart-events-released)",
  "var(--co-chart-events-refunded)",
  "var(--co-chart-technical-bright)",
];

function Breadcrumb({ orgSlug, projectId }: Scope) {
  return (
    <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
      <span>Operate</span>
      <span aria-hidden="true">›</span>
      <Link href={links.monitoring(orgSlug, projectId as ProjectId)}>Monitoring</Link>
    </nav>
  );
}

function OverviewError({ error, retry }: { readonly error: unknown; readonly retry: () => void }) {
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
    <ErrorPanel title="Overview could not be loaded" message="Try again shortly." action={action} />
  );
}

export function OverviewScreen({ orgSlug, projectId }: Scope) {
  const timeZone = useDisplayTimeZone();
  const [chainId, setChainId] = useState<string | null>(null);
  const result = useOverview(orgSlug, projectId, chainId, true);
  const data = result.data;

  if (result.isError)
    return <OverviewError error={result.error} retry={() => void result.refetch()} />;
  if (!data) return <Loading message="Loading monitoring overview…" />;

  const series = throughputSeries(data.throughput);
  const max = throughputMax(data.throughput);
  const total = throughputTotal(data.throughput);
  const axisTicks = throughputAxisTicks(max);

  const columns: [TableColumn<MonitoredContract>, ...TableColumn<MonitoredContract>[]] = [
    { id: "contract", header: "Contract", cell: (row) => row.contractName },
    {
      id: "events",
      header: "Events",
      cell: (row) => `${row.eventCount} event${row.eventCount === 1 ? "" : "s"}`,
    },
    {
      id: "address",
      header: "Address",
      cell: (row) => <span title={row.contractAddress}>{shortAddress(row.contractAddress)}</span>,
    },
    { id: "network", header: "Network", cell: (row) => networkName(row.chainId) },
    {
      id: "block",
      header: "Last indexed block",
      cell: (row) => row.lastIndexedBlock ?? "—",
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => <StatusBadge domain="watcherState" value={row.state} dot />,
    },
    {
      id: "action",
      header: "Action",
      cell: (row) => (
        <Link href={links.watcher(orgSlug, projectId as ProjectId, row.watcherId as WatcherId)}>
          Configure →
        </Link>
      ),
    },
  ];

  return (
    <section className={styles.screen}>
      <Breadcrumb orgSlug={orgSlug} projectId={projectId} />
      <header className={styles.header}>
        <div>
          <h1>Monitoring Overview</h1>
          <p>Visibility into contract activity, indexed events and watcher health.</p>
        </div>
        {data.networks.length > 1 && (
          <Select
            label="Network"
            value={data.chainId ?? ""}
            onChange={(e) => setChainId(e.target.value)}
          >
            {data.networks.map((network) => (
              <option key={network} value={network}>
                {networkName(network)}
              </option>
            ))}
          </Select>
        )}
      </header>
      {data.watchers.total === 0 ? (
        <Empty
          title="No watchers configured"
          message="Monitoring begins once a contract deployment is registered and a watcher starts."
        />
      ) : (
        <>
          <dl className={styles.metrics}>
            <div>
              <dt>Healthy watchers</dt>
              <dd>
                {data.watchers.healthy} / {data.watchers.total}
              </dd>
              <p>{watcherHealthSummary(data.watchers)}</p>
            </div>
            <div>
              <dt>Events indexed</dt>
              <dd>{data.eventsIndexed24h}</dd>
              <p>Past 24 hours</p>
            </div>
            <div>
              <dt>Latest indexed block</dt>
              <dd>{data.lastIndexedBlock ?? "—"}</dd>
              <p>{data.synced ? "Synced" : "Watchers lagging"}</p>
            </div>
          </dl>
          <section className={styles.chart}>
            <div className={styles.chartHeading}>
              <div>
                <h2>Event throughput</h2>
                <p>Indexed contract events · hourly buckets</p>
              </div>
              <div className={styles.chartSummary}>
                <span className={styles.chartTotal}>
                  {total} <small>events</small>
                </span>
                <span>
                  Last 24 hours · <LocalTimeZone />
                </span>
              </div>
            </div>
            {series.length > 0 && (
              <div className={styles.legend}>
                {series.map((name, index) => (
                  <span key={name} className={styles.legendItem}>
                    <i style={{ background: SERIES_COLORS[index % SERIES_COLORS.length] }} />
                    {name}
                  </span>
                ))}
              </div>
            )}
            <div className={styles.chartBody}>
              <div className={styles.axis} aria-hidden="true">
                {axisTicks.map((tick, index) => (
                  <span key={`${tick}-${index}`}>{tick}</span>
                ))}
              </div>
              <div className={styles.plotScroll}>
                <div
                  className={styles.plot}
                  role="img"
                  aria-label={`Event throughput over the past 24 hours, ${total} events total`}
                >
                  {data.throughput.map((bucket, index) => (
                    <div
                      key={bucket.hour}
                      className={styles.bucket}
                      title={formatDateTime(bucket.hour, timeZone)?.text ?? "—"}
                    >
                      <div className={styles.bars}>
                        {series.map((name, seriesIndex) => {
                          const count = bucket.series[name] ?? 0;
                          const height =
                            max > 0 ? Math.max((count / max) * 100, count > 0 ? 4 : 0) : 0;
                          return (
                            <div
                              key={name}
                              className={styles.bar}
                              style={{
                                height: `${height}%`,
                                background: SERIES_COLORS[seriesIndex % SERIES_COLORS.length],
                              }}
                            />
                          );
                        })}
                      </div>
                      <span className={styles.bucketLabel}>
                        {index % 4 === 0 && <LocalTime value={bucket.hour} display="hour" />}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <p className={styles.hint}>Indexed events; watcher delays may affect recent buckets.</p>
          </section>
          <section className={styles.tableSection}>
            <div className={styles.tableHeading}>
              <h2>Monitored Contracts ({data.monitoredContractsTotal})</h2>
              <Link href={`${links.monitoring(orgSlug, projectId as ProjectId)}/watchers`}>
                View all →
              </Link>
            </div>
            <DataTable
              caption="Monitored contracts"
              rows={data.monitoredContracts}
              getRowId={(row) => row.watcherId}
              columns={columns}
              empty={<Empty title="No monitored contracts on this network" />}
            />
          </section>
        </>
      )}
    </section>
  );
}
