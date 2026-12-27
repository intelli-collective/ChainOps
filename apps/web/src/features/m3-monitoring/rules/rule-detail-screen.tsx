"use client";
import { LocalTime } from "#ui/local-time";
import { useEffect, useState } from "react";
import Link from "next/link";
import { links } from "@chainops/contracts";
import { api } from "#api/client";
import { Button } from "../../../lib/ui/button";
import { editRuleHref, similarRuleHref, type RuleDetail } from "./rules";
import type { RuleScreenProps } from "./rules-screen";
import styles from "./rules.module.css";

const severityLabel = { critical: "Critical", warning: "Warning", info: "Info" } as const;

export function AlertRuleScreen({
  orgSlug,
  projectId,
  ruleId,
}: RuleScreenProps & { readonly ruleId: string }) {
  const [rule, setRule] = useState<RuleDetail | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setState("loading");
    void api
      .GET("/api/v1/projects/{projectId}/alert-rules/{ruleId}", {
        signal: abort.signal,
        params: { path: { projectId, ruleId } },
      })
      .then(({ data, response }) => {
        if (abort.signal.aborted) return;
        if (data) {
          setRule(data);
          setState("ready");
        } else setState(response.status === 404 ? "missing" : "error");
      })
      .catch(() => {
        if (!abort.signal.aborted) setState("error");
      });
    return () => abort.abort();
  }, [projectId, ruleId, refresh]);
  const back = links.alertRules(orgSlug, projectId);
  return (
    <section className={styles.screen} aria-labelledby="rule-title">
      <div className={styles.breadcrumb}>
        <Link href={back} aria-label="Back to alert rules">
          <img src="/figma/m3-rules/back.svg" width={30} height={30} alt="" />
        </Link>
        <span>Operate</span>
        <span aria-hidden="true">›</span>
        <span>Alert rules</span>
      </div>
      {state === "loading" && <p role="status">Loading rule…</p>}
      {state === "missing" && (
        <p role="alert" className={styles.feedback}>
          This rule does not exist, or you don&apos;t have access.
        </p>
      )}
      {state === "error" && (
        <div role="alert" className={styles.feedback}>
          <p>The rule could not be loaded.</p>
          <Button onClick={() => setRefresh((value) => value + 1)}>Retry</Button>
        </div>
      )}
      {state === "ready" && rule && (
        <>
          <header className={styles.heading}>
            <div>
              <h1 id="rule-title">{rule.name}</h1>
              <p>{rule.description || "No description."}</p>
            </div>
            {rule.canManage && (
              <div className={styles.actions}>
                <Link
                  className={styles.secondaryLink}
                  href={similarRuleHref(orgSlug, projectId, rule.id)}
                >
                  Create similar
                </Link>
                <Link
                  className={styles.primaryLink}
                  href={editRuleHref(orgSlug, projectId, rule.id)}
                >
                  Edit
                </Link>
              </div>
            )}
          </header>
          <div className={styles.grid}>
            <section className={styles.card} aria-label="Rule">
              <h2>Rule</h2>
              <dl>
                <dt>Status</dt>
                <dd>{rule.enabled ? "Enabled" : "Disabled"}</dd>
                <dt>Severity</dt>
                <dd>{severityLabel[rule.severity]}</dd>
                <dt>Version</dt>
                <dd>{rule.version}</dd>
                <dt>Created (local)</dt>
                <dd>
                  <LocalTime value={rule.createdAt} />
                </dd>
              </dl>
            </section>
            <section className={styles.card} aria-label="Condition">
              <h2>Condition</h2>
              <dl>
                <dt>Contract</dt>
                <dd>
                  {rule.contractName} · <code>{rule.contractAddress}</code>
                </dd>
                {rule.type === "event" && (
                  <>
                    <dt>Event</dt>
                    <dd>
                      <code>{rule.eventSignature}</code>
                    </dd>
                  </>
                )}
                <dt>Raises an alert when</dt>
                <dd>
                  more than {rule.threshold}{" "}
                  {rule.type === "transaction" ? "failed transactions" : "events"} in{" "}
                  {rule.windowMinutes} minute
                  {rule.windowMinutes === 1 ? "" : "s"} (UTC windows)
                </dd>
                {rule.type === "transaction" && (
                  <>
                    <dt>Coverage</dt>
                    <dd>Direct calls to this contract only. Internal calls are not covered.</dd>
                  </>
                )}
              </dl>
            </section>
            <section className={styles.card} aria-label="Notifications">
              <h2>Notifications</h2>
              <p>
                {rule.defaultRecipients
                  ? "Project PMs and Developers"
                  : rule.recipientEmails.join(", ")}
              </p>
            </section>
          </div>
        </>
      )}
    </section>
  );
}
