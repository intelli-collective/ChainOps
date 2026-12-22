import Link from "next/link";
import { links } from "@chainops/contracts";
import { ArrowLeft, ArrowRight, CircleX, RefreshCw } from "lucide-react";
import { ErrorDisplay } from "#api/error-display";
import { Empty, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import { CopyAddressButton } from "./copy-address-button";
import styles from "./deploy-wizard.module.css";
import type { WizardState } from "./use-wizard-state";
import {
  SEPOLIA_FAUCET_URL,
  WIZARD_ERROR_MESSAGES,
  environmentRowState,
  formatEnvironmentBalance,
} from "./wizard";

/** Step 2: pick the environment; shows the deployment account. */
export function EnvironmentStep({ w }: { readonly w: WizardState }) {
  const {
    canContinueToParameters,
    clearEstimate,
    handleRefresh,
    optionsError,
    optionsQuery,
    preflight,
    refreshProblem,
    selectedEligibility,
    selectedEnvironment,
    selectedEnvironmentId,
    setSelectedEnvironmentId,
    setStep,
    orgSlug,
    projectId,
  } = w;
  return (
    <>
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>1. Select an environment</h2>
            <p className={styles.sectionHint}>
              Environments and their rules are set up in Manage &gt; Environments.
            </p>
          </div>
          <Link href={links.environments(orgSlug, projectId)} className={styles.link}>
            Manage environments -&gt;
          </Link>
        </div>

        {optionsError && !optionsQuery.data ? (
          <ErrorDisplay
            problem={optionsError.problem}
            tables={[WIZARD_ERROR_MESSAGES]}
            retryAfter={optionsError.retryAfter}
          />
        ) : optionsQuery.isLoading ? (
          <Loading message="Loading environments…" />
        ) : (optionsQuery.data?.environments.length ?? 0) === 0 ? (
          <Empty
            title="No environments configured"
            message="Create a Local Hardhat or Sepolia environment first."
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Environment</th>
                  <th>Network</th>
                  <th>Confirmations</th>
                  <th>Status</th>
                  <th>Deployer balance</th>
                </tr>
              </thead>
              <tbody>
                {optionsQuery.data?.environments.map((env) => {
                  const state = environmentRowState(env, selectedEligibility);
                  const checked = selectedEnvironmentId === env.id;
                  return (
                    <tr
                      key={env.id}
                      className={`${checked ? styles.rowSelected : ""} ${
                        !state.selectable ? styles.rowDisabled : ""
                      }`}
                    >
                      <td>
                        <label className={styles.radioLabel}>
                          <input
                            type="radio"
                            name="deploy-environment"
                            value={env.id}
                            checked={checked}
                            disabled={!state.selectable}
                            onChange={() => {
                              setSelectedEnvironmentId(env.id);
                              clearEstimate();
                            }}
                          />
                          <span>{env.name}</span>
                        </label>
                      </td>
                      <td>Chain ID {env.chainId}</td>
                      <td>{env.confirmations}</td>
                      <td>
                        <StatusBadge
                          domain="environmentConnectionStatus"
                          value={env.connectionStatus}
                        />
                        {!state.selectable && state.reason && (
                          <div className={styles.blockedReason}>
                            <CircleX size={13} aria-hidden="true" />
                            <span>{state.reason}</span>
                          </div>
                        )}
                      </td>
                      <td>{formatEnvironmentBalance(env.balanceWei, env.network)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={styles.section}>
        <h2>2. Deployment account</h2>
        <div className={styles.accountCard}>
          <p className={styles.accountNote}>Signed by the deployment worker · no wallet needed</p>
          <p className={styles.accountMeta}>
            Address {selectedEnvironment?.walletAddress ?? "Select an environment"}
          </p>
          <p className={styles.accountMeta}>
            Balance{" "}
            {selectedEnvironment
              ? formatEnvironmentBalance(
                  selectedEnvironment.balanceWei,
                  selectedEnvironment.network,
                )
              : "—"}
          </p>
          {selectedEnvironment && (
            <div className={styles.accountActions}>
              {selectedEnvironment.walletAddress && (
                <CopyAddressButton
                  key={selectedEnvironment.id}
                  value={selectedEnvironment.walletAddress}
                />
              )}
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={optionsQuery.isFetching || preflight.isPending}
                onClick={() => void handleRefresh()}
              >
                <RefreshCw size={14} aria-hidden="true" />
                {optionsQuery.isFetching ? "Refreshing…" : "Refresh"}
              </button>
              {selectedEnvironment.network === "sepolia" && (
                <a
                  href={SEPOLIA_FAUCET_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.link}
                >
                  Get Sepolia test ETH
                </a>
              )}
            </div>
          )}
          {refreshProblem && (
            <ErrorDisplay
              problem={refreshProblem.problem}
              tables={[WIZARD_ERROR_MESSAGES]}
              retryAfter={refreshProblem.retryAfter}
            />
          )}
        </div>
      </section>

      <footer className={styles.footer}>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => setStep("choose_artifact")}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back
        </button>
        <button
          type="button"
          className={styles.primaryButton}
          disabled={!canContinueToParameters}
          onClick={() => setStep("parameters")}
        >
          Continue to Parameters <ArrowRight size={14} aria-hidden="true" />
        </button>
      </footer>
    </>
  );
}
