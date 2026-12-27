"use client";
import { LocalTime } from "#ui/local-time";

import Link from "next/link";
import { Button } from "#ui/button";
import {
  checkErrorMessage,
  formatEth,
  type CheckLine,
  type ConnectionTestView,
  type EnvironmentView,
} from "./environments";
import { useBalance, useTestConnection } from "./use-environments";
import styles from "./environments.module.css";

const CHECK_LABELS = {
  chainId: "Chain ID",
  latestBlock: "Latest block",
  walletBalance: "Deployer balance",
} as const;

function checkText(name: keyof typeof CHECK_LABELS, check: CheckLine): string {
  if (!check.ran) return "not checked";
  if (!check.ok) return checkErrorMessage(check.errorCode);
  if (name === "walletBalance") return `${formatEth(check.value ?? "0")} ETH`;
  return check.value ?? "ok";
}

/** One line per check, so a person sees which part failed (LATER-M1-013). Draws no RPC URL. */
export function ConnectionTestResult({ result }: { readonly result: ConnectionTestView }) {
  return (
    <ul className={styles.testResult} aria-label="Connection test result">
      {(Object.keys(CHECK_LABELS) as Array<keyof typeof CHECK_LABELS>).map((name) => {
        const check = result.checks[name];
        const tone = !check.ran
          ? styles.checkSkipped
          : check.ok
            ? styles.checkOk
            : styles.checkFail;
        return (
          <li key={name} className={tone}>
            {check.ok ? "✓" : check.ran ? "✕" : "–"} {CHECK_LABELS[name]}: {checkText(name, check)}
          </li>
        );
      })}
      <li className={styles.checkSkipped}>Checked {<LocalTime value={result.checkedAt} />}</li>
    </ul>
  );
}

/** Edit link, Test connection button and the deployer balance for one card (Figma 6290:40353, 6290:46591). */
export function EnvironmentActions({
  orgId,
  projectId,
  environment,
  editHref,
}: {
  readonly orgId: string | undefined;
  readonly projectId: string;
  readonly environment: EnvironmentView;
  /** Undefined hides Edit and Test connection (ADR-027 r5). The API still refuses a caller without `environment.edit`. */
  readonly editHref: string | undefined;
}) {
  const balance = useBalance(orgId, projectId, environment.id);
  const test = useTestConnection(orgId, projectId, environment.id);
  const reading = balance.data;
  return (
    <>
      <div className={styles.cardActions}>
        {editHref ? (
          <>
            <Link className={styles.link} href={editHref}>
              Edit
            </Link>
            <Button variant="secondary" disabled={test.isPending} onClick={() => test.mutate()}>
              {test.isPending ? "Testing…" : "Test connection"}
            </Button>
          </>
        ) : null}
        <span
          className={`${styles.balance} ${reading?.lowBalanceFlagged ? styles.balanceLow : ""}`}
        >
          {reading
            ? `Balance ${formatEth(reading.balanceWei)} ${environment.network === "sepolia" ? "SepoliaETH" : "ETH"}${reading.lowBalanceFlagged ? " · below 0.02 ETH" : ""}`
            : balance.isError
              ? "Balance unavailable"
              : "Reading balance…"}{" "}
          <Button
            variant="secondary"
            disabled={balance.isFetching || !environment.walletAddress}
            onClick={() => void balance.refetch()}
          >
            Refresh balance
          </Button>
        </span>
      </div>
      <div role="status" aria-live="polite">
        {test.data ? <ConnectionTestResult result={test.data} /> : null}
        {test.isError ? (
          <p className={styles.formError}>Could not run the test. Try again.</p>
        ) : null}
      </div>
    </>
  );
}
