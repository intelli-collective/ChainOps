"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { links, type AlertRuleType, type AlertSeverity } from "@chainops/contracts";
import { api } from "#api/client";
import { Button } from "../../../lib/ui/button";
import { TextInput, Textarea, Select, Checkbox } from "../../../components/forms/fields";
import { ruleErrors, ruleHref, type RuleDetail, type RuleField, type Target } from "./rules";
import type { RuleScreenProps } from "./rules-screen";
import styles from "./rules.module.css";
import { RuleSwitch } from "./rule-switch";

function Card({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  return (
    <section className={styles.card} aria-label={title}>
      <h2>
        <img src={`/figma/m3-rules/${icon}.svg`} width={20} height={20} alt="" />
        {title}
      </h2>
      {children}
    </section>
  );
}
/** `edit` saves a new version of `ruleId`; `similar` prefills a new, disabled copy (LATER-M3-016). */
export function CreateAlertRuleScreen({
  orgSlug,
  projectId,
  ruleId,
  mode = "create",
}: RuleScreenProps & { readonly ruleId?: string; readonly mode?: "create" | "edit" | "similar" }) {
  const router = useRouter();
  const [targets, setTargets] = useState<readonly Target[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<AlertRuleType>("event");
  const [severity, setSeverity] = useState<AlertSeverity>("warning");
  const [targetId, setTargetId] = useState("");
  const [signature, setSignature] = useState("");
  const [threshold, setThreshold] = useState("500");
  const [windowMinutes, setWindowMinutes] = useState("60");
  const [recipients, setRecipients] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [feedback, setFeedback] = useState("");
  const [errors, setErrors] = useState<ReadonlyMap<RuleField, readonly string[]>>(new Map());
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const [source, setSource] = useState<RuleDetail | null>(null);
  const [sourceError, setSourceError] = useState(false);
  const target = targets.find((item) => item.registryEntryId === targetId);
  const editing = mode === "edit" && Boolean(ruleId);
  useEffect(() => {
    if (!ruleId || mode === "create") return;
    const abort = new AbortController();
    setSourceError(false);
    void api
      .GET("/api/v1/projects/{projectId}/alert-rules/{ruleId}", {
        signal: abort.signal,
        params: { path: { projectId, ruleId } },
      })
      .then(({ data }) => {
        if (abort.signal.aborted) return;
        if (!data) return setSourceError(true);
        setSource(data);
        setName(mode === "similar" ? `Copy of ${data.name}`.slice(0, 100) : data.name);
        setDescription(data.description);
        setType(data.type);
        setSeverity(data.severity);
        setTargetId(data.registryEntryId);
        setSignature(data.eventSignature ?? "");
        setThreshold(data.threshold);
        setWindowMinutes(String(data.windowMinutes));
        setRecipients(data.recipientEmails.join(", "));
        setEnabled(mode === "similar" ? false : data.enabled);
      })
      .catch(() => {
        if (!abort.signal.aborted) setSourceError(true);
      });
    return () => abort.abort();
  }, [projectId, ruleId, mode, refresh]);
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setLoadError(false);
    void api
      .GET("/api/v1/projects/{projectId}/alert-rules/targets", {
        signal: abort.signal,
        params: { path: { projectId } },
      })
      .then(({ data }) => {
        if (!abort.signal.aborted) {
          if (data) setTargets(data.items);
          else setLoadError(true);
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) setLoadError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [projectId, refresh]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setFeedback("");
    setErrors(new Map());
    const recipientEmails = recipients
      .split(/[,;\n]/)
      .map((email) => email.trim())
      .filter(Boolean);
    const base = {
      name,
      description,
      severity,
      registryEntryId: targetId,
      threshold,
      windowMinutes: Number(windowMinutes),
      enabled,
      recipientEmails,
    };
    const body =
      type === "transaction"
        ? { ...base, type: "transaction" as const }
        : { ...base, type: "event" as const, eventSignature: signature };
    const fingerprint = JSON.stringify(body);
    if (attempt.current?.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    try {
      const { data, error } =
        editing && ruleId && source
          ? await api.PUT("/api/v1/projects/{projectId}/alert-rules/{ruleId}", {
              params: {
                path: { projectId, ruleId },
                header: { "Idempotency-Key": attempt.current.key },
              },
              body: { ...body, expectedVersion: source.version },
            })
          : await api.POST("/api/v1/projects/{projectId}/alert-rules", {
              params: { path: { projectId }, header: { "Idempotency-Key": attempt.current.key } },
              body,
            });
      if (data) {
        router.push(
          editing && ruleId
            ? ruleHref(orgSlug, projectId, ruleId)
            : links.alertRules(orgSlug, projectId),
        );
        router.refresh();
        return;
      }
      const result = ruleErrors(error);
      if (result.kind === "validation") {
        setErrors(result.fields);
        setFeedback(result.summary.join(" ") || "Check the highlighted fields.");
      } else setFeedback("The rule could not be saved. Check your access and try again.");
    } catch {
      setFeedback("The rule could not be saved. Check your connection and retry.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  const field = (key: RuleField) => ({ errors: errors.get(key) ?? [] });
  return (
    <section className={styles.screen} aria-labelledby="create-rule-title">
      <div className={styles.breadcrumb}>
        <Link href={links.alertRules(orgSlug, projectId)} aria-label="Back to alert rules">
          <img src="/figma/m3-rules/back.svg" width={30} height={30} alt="" />
        </Link>
        <span>Operate</span>
        <span aria-hidden="true">›</span>
        <span>Alerts</span>
      </div>
      <form
        onSubmit={(event) => {
          void submit(event);
        }}
        noValidate
      >
        <header className={styles.heading}>
          <div>
            <h1 id="create-rule-title">
              {editing
                ? "Edit Alert Rule"
                : mode === "similar"
                  ? "Create Similar Rule"
                  : "Create Alert Rule"}
            </h1>
            <p>
              {editing
                ? "Saving creates a new rule version. Existing alerts keep their details."
                : "Set up a rule to be notified when a condition is met."}
            </p>
          </div>
          <div className={styles.actions}>
            <Link
              className={styles.secondaryLink}
              href={
                editing && ruleId
                  ? ruleHref(orgSlug, projectId, ruleId)
                  : links.alertRules(orgSlug, projectId)
              }
            >
              Cancel
            </Link>
            <Button
              type="submit"
              disabled={
                busy ||
                loading ||
                loadError ||
                !target ||
                (type === "event" && !signature) ||
                (mode !== "create" && !source)
              }
            >
              {busy ? "Saving…" : "Save rule"}
            </Button>
          </div>
        </header>
        {feedback && (
          <p role="alert" className={styles.feedback}>
            {feedback}
          </p>
        )}
        {loading && <p role="status">Loading contracts…</p>}
        {sourceError && (
          <div role="alert" className={styles.feedback}>
            <p>The rule could not be loaded.</p>
            <Button onClick={() => setRefresh((value) => value + 1)}>Retry</Button>
          </div>
        )}
        {loadError && (
          <div role="alert" className={styles.feedback}>
            <p>Contracts could not be loaded.</p>
            <Button onClick={() => setRefresh((value) => value + 1)}>Retry</Button>
          </div>
        )}
        {!loading && !loadError && !targets.length && (
          <p role="status">No active Registry contracts are available for a new rule.</p>
        )}
        <fieldset className={styles.fieldset} disabled={busy}>
          <div className={styles.grid}>
            <div className={styles.column}>
              <Card title="Basic information" icon="basic">
                <div className={styles.pair}>
                  <Select
                    label="Rule type"
                    required
                    value={type}
                    onChange={(event) => {
                      setType(event.target.value as AlertRuleType);
                      setSignature("");
                    }}
                  >
                    <option value="event">Event</option>
                    <option value="transaction">Transaction</option>
                  </Select>
                  <Select
                    label="Severity"
                    required
                    value={severity}
                    onChange={(event) => setSeverity(event.target.value as AlertSeverity)}
                    {...field("severity")}
                  >
                    <option value="critical">Critical</option>
                    <option value="warning">Warning</option>
                    <option value="info">Info</option>
                  </Select>
                </div>
                <TextInput
                  label="Name"
                  required
                  value={name}
                  maxLength={100}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="High event volume for Escrow"
                  {...field("name")}
                />
                <Textarea
                  label="Description"
                  value={description}
                  maxLength={500}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Notify when Deposited events exceed expected volume."
                  {...field("description")}
                />
              </Card>
              <Card title="Scope" icon="scope">
                <Select
                  label="Contract"
                  required
                  value={targetId}
                  disabled={loading || loadError}
                  onChange={(event) => {
                    setTargetId(event.target.value);
                    setSignature("");
                  }}
                  {...field("registryEntryId")}
                >
                  <option value="">Choose a contract</option>
                  {targets.map((item) => (
                    <option key={item.registryEntryId} value={item.registryEntryId}>
                      {item.contractName} · {item.contractAddress}
                    </option>
                  ))}
                </Select>
              </Card>
            </div>
            <div className={styles.column}>
              <Card title="Condition" icon="condition">
                <div className={styles.pair}>
                  <Select
                    label="Condition type"
                    required
                    value={type === "transaction" ? "failed-count" : "volume"}
                    disabled
                  >
                    {type === "transaction" ? (
                      <option value="failed-count">Failed transaction count</option>
                    ) : (
                      <option value="volume">Event volume</option>
                    )}
                  </Select>
                  {type === "event" && (
                    <Select
                      label="Event"
                      required
                      value={signature}
                      disabled={!target}
                      onChange={(event) => setSignature(event.target.value)}
                      {...field("eventSignature")}
                    >
                      <option value="">Choose an event</option>
                      {target?.events.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </Select>
                  )}
                </div>
                <div className={styles.pair}>
                  <TextInput
                    label="Threshold"
                    required
                    value={threshold}
                    inputMode="numeric"
                    description={
                      type === "transaction"
                        ? "Alert when the failed transaction count is greater than this value."
                        : "Alert when the count is greater than this value."
                    }
                    onChange={(event) => setThreshold(event.target.value)}
                    {...field("threshold")}
                  />
                  <TextInput
                    label="Time window (minutes)"
                    required
                    type="number"
                    min={1}
                    step={1}
                    value={windowMinutes}
                    onChange={(event) => setWindowMinutes(event.target.value)}
                    description="Separate windows aligned to UTC."
                    {...field("windowMinutes")}
                  />
                </div>
                {type === "transaction" && (
                  <p className={styles.hint}>
                    Counts failed direct calls to this contract. Internal calls are not covered.
                  </p>
                )}
              </Card>
              <Card title="Notifications" icon="notifications">
                <Checkbox label="In-app notification" checked disabled />
                <TextInput
                  label="Recipients"
                  value={recipients}
                  onChange={(event) => setRecipients(event.target.value)}
                  description="Project-member emails, separated by commas. Leave empty for project PMs and Developers."
                  {...field("recipientEmails")}
                />
              </Card>
              <Card title="Status" icon="status">
                <div className={styles.enabled}>
                  <span>Enabled</span>
                  <RuleSwitch
                    label="Rule enabled"
                    checked={enabled}
                    onChange={() => setEnabled((value) => !value)}
                  />
                  <span>{enabled ? "On" : "Off"}</span>
                </div>
                <p className={styles.hint}>
                  {enabled
                    ? "The rule is enabled after it is saved."
                    : "Disabled rules do not raise alerts."}
                </p>
              </Card>
            </div>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
