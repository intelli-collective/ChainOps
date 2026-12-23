import Link from "next/link";
import { DataTable } from "#ui/data-table";
import { Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import {
  caveatLabels,
  dateFormat,
  findingHref,
  findingId,
  locationLabel,
  notComparableLabels,
  ruleLabel,
  triggerLabels,
  type ScanComparison,
  type ScanPolicy,
} from "./scans";
import styles from "./scans.module.css";

const when = (value: string) => `${dateFormat.format(new Date(value))} UTC`;

type Evaluation = ScanPolicy["current"] | ScanPolicy["earlier"][number];

function Reasons({ evaluation }: { evaluation: Evaluation }) {
  // The reasons are stored with the decision and shown as written, never re-derived.
  if (evaluation.reasons.length === 0) return <p className={styles.note}>No reasons recorded.</p>;
  return (
    <ul className={styles.reasons} aria-label="Recorded reasons">
      {evaluation.reasons.map((reason, index) => (
        <li key={index}>{reason}</li>
      ))}
    </ul>
  );
}

/** The release policy decision for the scan's run, kept apart from the findings and the scan status. */
export function PolicyPanel({ policy }: { policy: ScanPolicy | null | undefined }) {
  if (policy === undefined) return <Loading message="Loading release policy…" />;
  if (policy === null) {
    return (
      <div className={styles.panel}>
        <h2>Release policy</h2>
        <p className={styles.intro}>
          Not evaluated. This run has no policy decision yet, which is not the same as allowed.
        </p>
      </div>
    );
  }
  const { current, earlier, evidence } = policy;
  return (
    <div className={styles.panel}>
      <h2>Release policy</h2>
      <div className={styles.badges}>
        <StatusBadge domain="policyDecision" value={current.decision} />
        <span>
          Policy version {current.policyVersion} · {triggerLabels[current.trigger]} ·{" "}
          <time dateTime={current.evaluatedAt}>{when(current.evaluatedAt)}</time>
        </span>
      </div>
      <Reasons evaluation={current} />
      {current.rules === null ? (
        <p className={styles.note}>
          Rule outcomes are not shown: this scan did not complete, so there are no finding counts to
          apply the rules to.
        </p>
      ) : (
        <DataTable
          caption="Policy rules"
          rows={current.rules}
          getRowId={(row) => `${row.kind}-${row.severity}`}
          columns={[
            { id: "rule", header: "Rule", cell: ruleLabel },
            { id: "count", header: "Findings", cell: (row) => row.count },
            {
              id: "result",
              header: "Result",
              cell: (row) => (row.triggered ? "Triggered" : "Not triggered"),
            },
          ]}
        />
      )}
      <p className={styles.note}>
        Evidence: commit {evidence.commitSha.slice(0, 7)} on {evidence.branch}
        {evidence.slitherVersion ? ` · Slither ${evidence.slitherVersion}` : ""}. The decision is
        the one recorded by the policy stage; it is not recalculated from the findings shown here.
      </p>
      {earlier.length > 0 && (
        <details className={styles.history}>
          <summary>
            {earlier.length} earlier {earlier.length === 1 ? "evaluation" : "evaluations"}
          </summary>
          <ul>
            {earlier.map((evaluation) => (
              <li key={evaluation.policyEvaluationId}>
                <StatusBadge domain="policyDecision" value={evaluation.decision} /> Policy version{" "}
                {evaluation.policyVersion} · {triggerLabels[evaluation.trigger]} ·{" "}
                <time dateTime={evaluation.evaluatedAt}>{when(evaluation.evaluatedAt)}</time>
                <Reasons evaluation={evaluation} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

type Compared = Extract<ScanComparison, { comparable: true }>["added"][number];

function ChangeTable({
  caption,
  rows,
  orgSlug,
  projectId,
}: {
  caption: string;
  rows: readonly Compared[];
  orgSlug: string;
  projectId: string;
}) {
  if (rows.length === 0) return <p className={styles.note}>None.</p>;
  return (
    <DataTable
      caption={caption}
      rows={rows}
      getRowId={(row) => row.fingerprint}
      columns={[
        {
          id: "title",
          header: "Finding",
          cell: (row) => (
            // Scanner text is untrusted: rendered as text by React, never as markup.
            <Link
              className={styles.link}
              href={findingHref(orgSlug, projectId, row.scanId, row.ordinal)}
            >
              {row.title}
            </Link>
          ),
        },
        { id: "id", header: "Identifier", cell: findingId },
        {
          id: "severity",
          header: "Severity",
          cell: (row) => <StatusBadge domain="findingSeverity" value={row.severity} />,
        },
        { id: "location", header: "Location", cell: (row) => locationLabel(row) ?? "—" },
        { id: "occurrences", header: "Occurrences", cell: (row) => row.occurrences },
      ]}
    />
  );
}

/** New, still present and fixed findings against the previous succeeded scan, matched by fingerprint. */
export function ChangesPanel({
  comparison,
  orgSlug,
  projectId,
}: {
  comparison: ScanComparison | undefined;
  orgSlug: string;
  projectId: string;
}) {
  if (comparison === undefined) return <Loading message="Loading changes…" />;
  if (!comparison.comparable) {
    return (
      <div className={styles.panel}>
        <h2>Changes since the previous scan</h2>
        <p className={styles.intro}>{notComparableLabels[comparison.reason]}</p>
      </div>
    );
  }
  const { baseline } = comparison;
  const base = baseline.runNumber === null ? "the previous scan" : `Run #${baseline.runNumber}`;
  return (
    <div className={styles.panel}>
      <h2>Changes since the previous scan</h2>
      <p className={styles.intro}>
        Compared with {base} · {baseline.commitSha.slice(0, 7)} · {baseline.branch} ·{" "}
        {when(baseline.startedAt)}
      </p>
      {comparison.caveats.map((caveat) => (
        <p key={caveat} className={styles.note} role="note">
          {caveatLabels[caveat]}
        </p>
      ))}
      <h3 className={styles.groupTitle}>New ({comparison.added.length})</h3>
      <ChangeTable
        caption="New findings"
        rows={comparison.added}
        orgSlug={orgSlug}
        projectId={projectId}
      />
      <h3 className={styles.groupTitle}>Fixed ({comparison.fixed.length})</h3>
      <ChangeTable
        caption="Fixed findings"
        rows={comparison.fixed}
        orgSlug={orgSlug}
        projectId={projectId}
      />
      <details className={styles.history}>
        <summary>Still present ({comparison.persistent.length})</summary>
        <ChangeTable
          caption="Still present findings"
          rows={comparison.persistent}
          orgSlug={orgSlug}
          projectId={projectId}
        />
      </details>
    </div>
  );
}
