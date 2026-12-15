"use client";

import { type ApprovalSource, type ApprovalStatus, type PolicyDecision } from "@chainops/contracts";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import Check from "lucide-react/icons/check";
import X from "lucide-react/icons/x";
import { Dialog } from "#ui/dialog";
import { Button } from "#ui/button";
import { DataTable } from "#ui/data-table";
import { StatusBadge } from "#ui/status-badge";
import styles from "./approval-review.module.css";

type DecisionInput =
  { decision: "approve"; note?: string } | { decision: "reject"; reason: string };

type Stage = {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly finishedAt: string | null;
  readonly duration: string;
  readonly details: string | null;
};

export type ApprovalReviewData = {
  readonly runNumber: number;
  readonly branch: string;
  readonly commitSha: string | null;
  readonly startedBy: string | null;
  readonly status: ApprovalStatus;
  readonly source: ApprovalSource | null;
  readonly policyDecision: PolicyDecision;
  readonly policyVersion: number;
  readonly policyReasons: readonly string[];
  readonly decidedBy: string | null;
  readonly decidedAt: string | null;
  readonly note: string | null;
  readonly canDecide: boolean;
  readonly isOwnRun: boolean;
  readonly restriction: string | null;
};

const policyLabels = {
  allowed: "Allowed",
  review_required: "Review required",
  blocked: "Blocked",
} satisfies Record<PolicyDecision, string>;

const utcDateTime = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "UTC",
});

export function ApprovalReview({
  data,
  stages,
  approvalsHref,
  runHref,
  submit,
}: {
  readonly data: ApprovalReviewData;
  readonly stages: readonly Stage[];
  readonly approvalsHref: string;
  readonly runHref: string;
  readonly submit: (input: DecisionInput, key: string) => Promise<string | undefined>;
}) {
  const [decision, setDecision] = useState<DecisionInput["decision"]>();
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const retry = useRef<{ text: string; decision: DecisionInput["decision"]; key: string }>(null);
  const fieldId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const rejected = data.status === "rejected";
  const decided = data.source === "human";
  const title = decided ? (rejected ? "Run rejected" : "Run approved") : "Review Pipeline Run";
  const rejecting = decision === "reject";

  const choose = (next: DecisionInput["decision"]) => {
    setText("");
    setError(undefined);
    setDecision(next);
  };

  async function confirm() {
    if (!decision || submitting.current || !data.canDecide) return;
    const value = text.trim();
    if (decision === "reject" && !/[^\p{White_Space}]/u.test(value)) {
      setError("Enter a reason for rejecting.");
      field.current?.focus();
      return;
    }
    const key =
      retry.current?.text === value && retry.current.decision === decision
        ? retry.current.key
        : globalThis.crypto.randomUUID();
    retry.current = { text: value, decision, key };
    submitting.current = true;
    setSaving(true);
    setError(undefined);
    try {
      const failure = await submit(
        decision === "reject"
          ? { decision, reason: value }
          : { decision, ...(value ? { note: value } : {}) },
        key,
      );
      if (failure) setError(failure);
      else setDecision(undefined);
    } catch {
      setError("Could not record the decision. Try again.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <section className={styles.screen} aria-labelledby="approval-heading">
      <nav aria-label="Approval breadcrumbs" className={styles.crumbs}>
        <Link href={approvalsHref}>Approvals</Link>
        <span>Run #{data.runNumber}</span>
      </nav>
      <header className={styles.header}>
        <h1 id="approval-heading">{title}</h1>
        {data.canDecide && (
          <div className={styles.actions}>
            <Button variant="caution" onClick={() => choose("reject")}>
              Reject
            </Button>
            <Button onClick={() => choose("approve")}>Approve</Button>
          </div>
        )}
      </header>
      <div className={styles.identity}>
        <div>
          <h2>Run #{data.runNumber}</h2>
          <p>
            {[data.branch, data.commitSha?.slice(0, 7), data.startedBy].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className={styles.policy}>
          <strong>
            Policy {policyLabels[data.policyDecision].toLowerCase()} (v{data.policyVersion})
          </strong>
          <StatusBadge domain="approvalStatus" value={data.status} approvalSource={data.source} />
        </div>
      </div>
      {data.policyReasons.length > 0 && (
        <ul className={styles.reasons}>
          {data.policyReasons.map((reason, index) => (
            <li key={index}>{reason}</li>
          ))}
        </ul>
      )}
      {decided ? (
        <section className={styles.outcome} aria-labelledby="approval-outcome">
          <span className={rejected ? styles.rejected : styles.approved}>
            {rejected ? <X aria-hidden="true" /> : <Check aria-hidden="true" />}
          </span>
          <h2 id="approval-outcome">{rejected ? "Run rejected" : "Approval complete"}</h2>
          <p>
            {rejected
              ? "This run’s artifacts cannot be deployed. Push a fix to start a new run."
              : "This run has the Human approval required for Local and Sepolia."}
          </p>
          <p>
            {data.decidedBy ?? "Reviewer"}
            {data.decidedAt ? ` · ${utcDateTime.format(new Date(data.decidedAt))} UTC` : ""}
          </p>
          {data.note && <p className={styles.note}>{data.note}</p>}
          <Link href={approvalsHref}>Back to Approvals</Link>
        </section>
      ) : (
        <>
          {data.restriction && <p role="status">{data.restriction}</p>}
          {data.canDecide && data.isOwnRun && (
            <p>
              You started this run. Your decision will be marked as self-approval in the audit
              trail.
            </p>
          )}
          {stages.length > 0 && (
            <DataTable
              caption="Run evidence"
              rows={stages}
              getRowId={(row) => row.id}
              columns={[
                {
                  id: "time",
                  header: "Time (UTC)",
                  cell: (row) =>
                    row.finishedAt ? utcDateTime.format(new Date(row.finishedAt)) : "—",
                },
                { id: "check", header: "Check", cell: (row) => row.name },
                { id: "result", header: "Result", cell: (row) => row.status },
                { id: "details", header: "Details", cell: (row) => row.details ?? "—" },
                { id: "duration", header: "Duration", cell: (row) => row.duration },
              ]}
            />
          )}
          <Link href={runHref}>View pipeline run and evidence</Link>
        </>
      )}
      <Dialog
        open={data.canDecide && decision !== undefined}
        onOpenChange={(open) => {
          if (!open && !submitting.current) setDecision(undefined);
        }}
        title={rejecting ? "Reject this run?" : "Approve this run?"}
        description={
          rejecting
            ? "Rejection prevents deployment of this run, including to Local."
            : "Record the Human approval for this run."
        }
        dismissible={!saving}
        initialFocus={field}
        footer={
          <div className={styles.actions}>
            <Button variant="secondary" disabled={saving} onClick={() => setDecision(undefined)}>
              Cancel
            </Button>
            <Button
              variant={rejecting ? "caution" : "primary"}
              disabled={saving}
              onClick={() => void confirm()}
            >
              {saving ? "Saving…" : rejecting ? "Confirm rejection" : "Confirm approval"}
            </Button>
          </div>
        }
      >
        <label htmlFor={fieldId}>
          {rejecting ? "Rejection reason (required)" : "Reviewer note (optional)"}
        </label>
        <textarea
          ref={field}
          id={fieldId}
          value={text}
          required={rejecting}
          disabled={saving}
          onChange={(event) => setText(event.currentTarget.value)}
          className={styles.textarea}
          rows={4}
        />
        {error && <p role="alert">{error}</p>}
      </Dialog>
    </section>
  );
}
