"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { links, type ProjectId } from "@chainops/contracts";
import { api } from "#api/client";
import { Button } from "../../../lib/ui/button";
import { DataTable } from "../../../components/data-table";
import { Pagination } from "../../../components/pagination";
import { TextInput, Select } from "../../../components/forms/fields";
import { filterRules, ruleErrors, type Rule, ruleHref } from "./rules";
import styles from "./rules.module.css";
import { RuleSwitch } from "./rule-switch";

export type RuleScreenProps = { readonly orgSlug: string; readonly projectId: ProjectId };
export function AlertRulesScreen({ orgSlug, projectId }: RuleScreenProps) {
  const [rows, setRows] = useState<readonly Rule[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [cursor, setCursor] = useState<string | undefined>();
  const [next, setNext] = useState<string | null>(null);
  const [history, setHistory] = useState<(string | undefined)[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [actionError, setActionError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const changing = useRef(false);
  const attempt = useRef<{ id: string; enabled: boolean; key: string } | null>(null);
  async function toggle(row: Rule) {
    if (changing.current) return;
    changing.current = true;
    setActionBusy(true);
    setActionError("");
    const enabled = !row.enabled;
    if (attempt.current?.id !== row.id || attempt.current.enabled !== enabled)
      attempt.current = { id: row.id, enabled, key: crypto.randomUUID() };
    try {
      const { data, error } = await api.POST(
        "/api/v1/projects/{projectId}/alert-rules/{ruleId}/status",
        {
          params: {
            path: { projectId, ruleId: row.id },
            header: { "Idempotency-Key": attempt.current.key },
          },
          body: { enabled },
        },
      );
      if (data) {
        setRows((items) => items.map((item) => (item.id === data.id ? data : item)));
        attempt.current = null;
      } else {
        const result = ruleErrors(error);
        setActionError(
          result.kind === "validation"
            ? [...result.fields.values()].flat().join(" ") || "Check this rule before enabling it."
            : "The rule status could not be changed. Refresh and retry.",
        );
      }
    } catch {
      setActionError("The rule status could not be changed. Check your connection and retry.");
    } finally {
      changing.current = false;
      setActionBusy(false);
    }
  }
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError(false);
    void api
      .GET("/api/v1/projects/{projectId}/alert-rules", {
        signal: abort.signal,
        params: { path: { projectId }, query: { limit: 25, ...(cursor ? { cursor } : {}) } },
      })
      .then(({ data }) => {
        if (abort.signal.aborted) return;
        if (!data) {
          setError(true);
          return;
        }
        setRows(data.items);
        setNext(data.nextCursor);
        setCanManage(data.canManage);
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [projectId, cursor, refresh]);
  const visible = filterRules(rows, search, status);
  return (
    <section className={styles.screen} aria-labelledby="rules-title">
      <div className={styles.breadcrumb}>
        <Link href={links.projectOverview(orgSlug, projectId)} aria-label="Back to project">
          <img src="/figma/m3-rules/back.svg" width={30} height={30} alt="" />
        </Link>
        <span>Operate</span>
        <span aria-hidden="true">›</span>
        <span>Alerts</span>
      </div>
      <header className={styles.heading}>
        <div>
          <h1 id="rules-title">Alert Rules</h1>
          <p>Define rules on contract events and transactions.</p>
        </div>
        {canManage && (
          <Link className={styles.primaryLink} href={links.createAlertRule(orgSlug, projectId)}>
            + New rule
          </Link>
        )}
      </header>
      {error ? (
        <div role="alert" className={styles.feedback}>
          <p>Alert rules could not be loaded.</p>
          <Button onClick={() => setRefresh((value) => value + 1)}>Retry</Button>
        </div>
      ) : (
        <>
          {actionError && (
            <p role="alert" className={styles.feedback}>
              {actionError}
            </p>
          )}
          <div className={styles.tabs}>
            <span className={styles.selected}>All rules · {rows.length}</span>
            <span>Event · {rows.length}</span>
          </div>
          <div className={styles.filters}>
            <div className={styles.search}>
              <img src="/figma/m3-rules/search.svg" width={19.6} height={19.6} alt="" />
              <TextInput
                label="Search rules on this page"
                placeholder="Search rules, conditions or targets…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <Select
              label="Status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </Select>
            <Select label="Channel" disabled value="in-app">
              <option value="in-app">In-app</option>
            </Select>
          </div>
          <DataTable
            caption="Alert rules"
            rows={visible}
            getRowId={(row) => row.id}
            busy={loading}
            loading="Loading alert rules…"
            empty={
              search || status !== "all"
                ? "No rules match these filters on this page."
                : "No alert rules yet."
            }
            columns={[
              {
                id: "type",
                header: "Type",
                cell: (row) => (
                  <span className={styles.linkText}>
                    {row.type === "transaction" ? "Transaction" : "Event"}
                  </span>
                ),
              },
              {
                id: "name",
                header: "Name",
                cell: (row) => (
                  <Link className={styles.linkText} href={ruleHref(orgSlug, projectId, row.id)}>
                    {row.name}
                  </Link>
                ),
              },
              {
                id: "condition",
                header: "Condition",
                cell: (row) =>
                  row.type === "transaction" ? (
                    <span>
                      &gt; {row.threshold} failed transactions in {row.windowMinutes} minutes
                    </span>
                  ) : (
                    <>
                      <span>{row.eventSignature}</span>
                      <br />
                      <span>
                        &gt; {row.threshold} events in {row.windowMinutes} minutes
                      </span>
                    </>
                  ),
              },
              {
                id: "target",
                header: "Target",
                cell: (row) => <span title={row.contractAddress}>{row.contractName}</span>,
              },
              { id: "channel", header: "Channel", cell: () => "In-app" },
              {
                id: "status",
                header: "Status",
                cell: (row) => (
                  <div className={styles.rowStatus}>
                    {canManage && (
                      <RuleSwitch
                        checked={row.enabled}
                        disabled={actionBusy || loading}
                        label={`${row.enabled ? "Disable" : "Enable"} ${row.name}`}
                        onChange={() => {
                          void toggle(row);
                        }}
                      />
                    )}
                    <span className={styles.status} data-enabled={row.enabled}>
                      {row.enabled ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                ),
              },
            ]}
          />
          <Pagination
            label="Rule pages"
            busy={loading}
            positionLabel={`Page ${history.length + 1}`}
            rangeLabel={`${visible.length} shown · filters apply to this page`}
            {...(history.length
              ? {
                  previous: () => {
                    setCursor(history.at(-1));
                    setHistory((items) => items.slice(0, -1));
                  },
                }
              : {})}
            {...(next
              ? {
                  next: () => {
                    setHistory((items) => [...items, cursor]);
                    setCursor(next);
                  },
                }
              : {})}
          />
        </>
      )}
    </section>
  );
}
