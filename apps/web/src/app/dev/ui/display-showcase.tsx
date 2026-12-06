import { formatEth, formatWei } from "#format/eth-wei";
import { formatRelativeTime } from "#format/relative-time";
import { KeyValuePanel } from "#ui/key-value-panel";
import { Denied, Empty, ErrorPanel, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import { statusBadges, type BadgeStatus } from "#ui/status-badge-map";
import { DisplayTableExample } from "./display-table-example";
import styles from "./ui-showcase.module.css";

const transactionHash = `0x${"a3f9c2e1".repeat(8)}`;
const amount = "12311000000000000";
const timestamp = formatRelativeTime("2026-12-07T11:58:00.000Z", {
  now: Date.UTC(2026, 11, 7, 12),
});

export function DisplayShowcase() {
  return (
    <>
      <DisplayTableExample />
      <section className={styles.displayStack} aria-labelledby="display-states-heading">
        <h2 id="display-states-heading">Screen states</h2>
        <Loading message="Loading deployments…" />
        <Empty title="No projects yet" message="Create a project to run your first build." />
        <div className={styles.grid}>
          <ErrorPanel
            title="Could not load deployments"
            message="Try again in a moment."
            correlationId="EXAMPLE-104"
          />
          <Denied title="Access denied" message="You do not have access to this project." />
        </div>
      </section>
      <section className={styles.displayStack} aria-label="Detail and formatting examples">
        <KeyValuePanel
          title="Transaction overview"
          items={[
            {
              id: "hash",
              label: "Transaction hash",
              value: <code>{transactionHash}</code>,
              copyValue: transactionHash,
            },
            {
              id: "recorded",
              label: "Recorded",
              value: timestamp && (
                <time dateTime={timestamp.dateTime} title={timestamp.dateTime}>
                  {timestamp.text}
                </time>
              ),
            },
            { id: "fee", label: "Fee", value: formatEth(amount, 6), copyValue: amount },
            { id: "exact-fee", label: "Exact fee", value: formatWei(amount) },
            { id: "tiny", label: "Small fee", value: formatEth(1n, 6) },
            { id: "unknown", label: "Block", value: null },
          ]}
        />
      </section>
      <section className={styles.displayStack} aria-labelledby="display-badges-heading">
        <h2 id="display-badges-heading">Status badges</h2>
        <div className={styles.row}>
          <StatusBadge domain="findingSeverity" value="high" />
          <StatusBadge domain="findingSeverity" value="high" variant="pill" />
          <StatusBadge domain="findingSeverity" value="high" variant="outlined" />
          <StatusBadge
            domain="approvalStatus"
            value="approved"
            approvalSource="system"
            variant="pill"
          />
          <StatusBadge domain="watcherState" value={null} />
        </div>
        <div className={styles.grid}>
          {Object.entries(statusBadges).map(([domain, values]) => (
            <article className={styles.surface} key={domain}>
              <h3>{domain}</h3>
              <div className={styles.badgeExamples}>
                {Object.keys(values).map((value) => (
                  <StatusBadge key={value} {...({ domain, value } as BadgeStatus)} variant="pill" />
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
