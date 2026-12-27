import { LocalTime } from "#ui/local-time";
import Link from "next/link";
import { links } from "@chainops/contracts";
import { ArrowLeft, CircleX } from "lucide-react";
import { ErrorDisplay } from "#api/error-display";
import { Empty, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import styles from "./deploy-wizard.module.css";
import type { WizardState } from "./use-wizard-state";
import {
  WIZARD_ERROR_MESSAGES,
  artifactRowState,
  runRowState,
  shortDigest,
  shortSha,
} from "./wizard";

/** Step 1: pick an approved run and one of its contracts. */
export function ChooseArtifactStep({ w }: { readonly w: WizardState }) {
  const {
    allRuns,
    canContinueToNetwork,
    clearEstimate,
    eligibilityMap,
    optionsError,
    optionsQuery,
    pageLoadError,
    preflight,
    runsQuery,
    selectedArtifactId,
    selectedRunId,
    setRaws,
    setSelectedArtifactId,
    setSelectedEnvironmentId,
    setSelectedRunId,
    setShowLocalErrors,
    setStep,
    setValueText,
    orgSlug,
    projectId,
  } = w;
  return (
    <>
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>1. Select an approved run</h2>
            <p className={styles.sectionHint}>
              Only approved runs can be selected. Approval is recorded on the run in Approvals.
            </p>
          </div>
          <Link href={links.approvals(orgSlug, projectId)} className={styles.link}>
            View approvals -&gt;
          </Link>
        </div>

        {allRuns.length === 0 ? (
          <Empty
            title="No pipeline runs found"
            message="Run the pipeline on main and approve it before deploying."
          />
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Run</th>
                    <th>Commit</th>
                    <th>Approval</th>
                    <th>Policy</th>
                    <th>Approved (local)</th>
                  </tr>
                </thead>
                <tbody>
                  {allRuns.map((run) => {
                    const elig = eligibilityMap.get(run.runId);
                    const state = runRowState(run, elig);
                    const checked = selectedRunId === run.runId;
                    return (
                      <tr
                        key={run.runId}
                        className={`${checked ? styles.rowSelected : ""} ${
                          !state.selectable ? styles.rowDisabled : ""
                        }`}
                      >
                        <td>
                          <label className={styles.radioLabel}>
                            <input
                              type="radio"
                              name="deploy-run"
                              value={run.runId}
                              checked={checked}
                              disabled={!state.selectable}
                              onChange={() => {
                                setSelectedRunId(run.runId);
                                setSelectedArtifactId(null);
                                setSelectedEnvironmentId(null);
                                setRaws([]);
                                setValueText("");
                                setShowLocalErrors(false);
                                clearEstimate();
                              }}
                            />
                            <span>Run #{run.runNumber}</span>
                          </label>
                        </td>
                        <td>
                          {shortSha(run.commitSha)} · {run.branch}
                        </td>
                        <td>
                          {elig?.approvalStatus ? (
                            <StatusBadge domain="approvalStatus" value={elig.approvalStatus} />
                          ) : (
                            "—"
                          )}
                          {!state.selectable && state.reason && (
                            <div className={styles.blockedReason}>
                              <CircleX size={13} aria-hidden="true" />
                              <span>{state.reason}</span>
                            </div>
                          )}
                        </td>
                        <td>
                          {elig?.policyDecision ? (
                            <>
                              <StatusBadge domain="policyDecision" value={elig.policyDecision} />
                              {elig.policyVersion !== null ? ` (v${elig.policyVersion})` : ""}
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>{<LocalTime value={elig?.approvedAt ?? null} />}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {runsQuery.hasNextPage && (
              <div>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  disabled={runsQuery.isFetchingNextPage}
                  onClick={() => void runsQuery.fetchNextPage()}
                >
                  {runsQuery.isFetchingNextPage ? "Loading…" : "Load more"}
                </button>
              </div>
            )}
            {pageLoadError && (
              <ErrorDisplay
                problem={pageLoadError.problem}
                tables={[WIZARD_ERROR_MESSAGES]}
                retryAfter={pageLoadError.retryAfter}
              />
            )}
          </>
        )}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <div>
            <h2>2. Select the contract to deploy</h2>
            <p className={styles.sectionHint}>
              Artifacts come from the selected run. Test-only contracts cannot be deployed.
            </p>
          </div>
          <Link href={links.artifacts(orgSlug, projectId)} className={styles.link}>
            View build artifacts -&gt;
          </Link>
        </div>

        {!selectedRunId ? (
          <Empty
            title="Select a run first"
            message="Choose an approved run above to view its compiled contracts."
          />
        ) : optionsError && !optionsQuery.data ? (
          <ErrorDisplay
            problem={optionsError.problem}
            tables={[WIZARD_ERROR_MESSAGES]}
            retryAfter={optionsError.retryAfter}
          />
        ) : optionsQuery.isLoading ? (
          <Loading message="Loading artifacts…" />
        ) : (optionsQuery.data?.artifacts.length ?? 0) === 0 ? (
          <Empty
            title="No artifacts found"
            message="This run did not produce any contract artifacts."
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Contract</th>
                  <th>File</th>
                  <th>SHA-256</th>
                  <th>Validation</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {optionsQuery.data?.artifacts.map((artifact) => {
                  const state = artifactRowState(artifact);
                  const checked = selectedArtifactId === artifact.artifactId;
                  return (
                    <tr
                      key={artifact.artifactId}
                      className={`${checked ? styles.rowSelected : ""} ${
                        !state.selectable ? styles.rowDisabled : ""
                      }`}
                    >
                      <td>
                        <label className={styles.radioLabel}>
                          <input
                            type="radio"
                            name="deploy-artifact"
                            value={artifact.artifactId}
                            checked={checked}
                            disabled={!state.selectable}
                            onChange={() => {
                              setSelectedArtifactId(artifact.artifactId);
                              setRaws([]);
                              setValueText("");
                              setShowLocalErrors(false);
                              preflight.reset();
                            }}
                          />
                          <span>{artifact.contractName}</span>
                        </label>
                      </td>
                      <td>{artifact.sourcePath}</td>
                      <td>{shortDigest(artifact.sha256)}</td>
                      <td>
                        {state.selectable ? (
                          "Verified"
                        ) : (
                          <span className={styles.blockedReason}>{state.reason}</span>
                        )}
                      </td>
                      <td>
                        <Link
                          href={links.artifact(orgSlug, projectId, artifact.artifactId)}
                          className={styles.link}
                        >
                          View -&gt;
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <footer className={styles.footer}>
        <Link href={links.deployments(orgSlug, projectId)} className={styles.secondaryButton}>
          <ArrowLeft size={14} aria-hidden="true" />
          Back
        </Link>
        <button
          type="button"
          className={styles.primaryButton}
          disabled={!canContinueToNetwork}
          onClick={() => setStep("environment")}
        >
          Continue to Network -&gt;
        </button>
      </footer>
    </>
  );
}
