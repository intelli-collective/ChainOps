"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ArtifactId,
  type EnvironmentId,
  type ProjectId,
  type RunId,
  links,
} from "@chainops/contracts";
import { ArrowLeft, ArrowRight, Check, CircleX, Minus, RefreshCw } from "lucide-react";
import { ErrorDisplay, type ProblemDetails, retryAfterSeconds } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Empty, Loading } from "#ui/screen-states";
import { StatusBadge } from "#ui/status-badge";
import { ToastProvider } from "#ui/toast";
import { CopyAddressButton } from "./copy-address-button";
import styles from "./deploy-wizard.module.css";
import { ParametersStep, ReviewStep } from "./parameters-step";
import {
  ESTIMATE_STALE_MS,
  type ParsedValue,
  type PreflightAnswer,
  parseArguments,
  parseValueText,
  serverFieldErrors,
} from "./parameters";
import { preflightReasons } from "./wizard-api";
import {
  useConstructorInfo,
  useDeploymentOptions,
  usePreflight,
  useProjectRuns,
  useRequestDeployment,
  useRunEligibilityByPage,
} from "./use-deploy-wizard";
import {
  SEPOLIA_FAUCET_URL,
  WIZARD_ERROR_MESSAGES,
  WIZARD_STEP_ORDER,
  type WizardStep,
  artifactRowState,
  environmentRowState,
  formatEnvironmentBalance,
  formatUtcTimestamp,
  runRowState,
  shortDigest,
  shortSha,
} from "./wizard";

export interface DeployWizardProps {
  readonly orgSlug: string;
  readonly projectId: ProjectId;
}

function asProblemError(
  error: unknown,
): { readonly problem: ProblemDetails; readonly retryAfter: number | null } | null {
  if (!(error instanceof ApiResponseError)) return null;
  const raw = error.problem;
  const problem: ProblemDetails =
    raw && typeof raw === "object" && "code" in raw && "status" in raw
      ? (raw as ProblemDetails)
      : {
          status: error.response.status,
          code: "PLATFORM_INTERNAL_ERROR",
          detail: error.message,
          correlationId: "",
        };
  return {
    problem,
    retryAfter: retryAfterSeconds(error.response.headers.get("retry-after")),
  };
}

export function DeployWizard(props: DeployWizardProps) {
  return (
    <ToastProvider>
      <DeployWizardInner {...props} />
    </ToastProvider>
  );
}

function DeployWizardInner({ orgSlug, projectId }: DeployWizardProps) {
  const [step, setStep] = useState<WizardStep>("choose_artifact");
  const [selectedRunId, setSelectedRunId] = useState<RunId | null>(null);
  const [selectedArtifactId, setSelectedArtifactId] = useState<ArtifactId | null>(null);
  const [selectedEnvironmentId, setSelectedEnvironmentId] = useState<EnvironmentId | null>(null);

  const [raws, setRaws] = useState<ReadonlyArray<string>>([]);
  const [valueText, setValueText] = useState("");
  const [showLocalErrors, setShowLocalErrors] = useState(false);
  const [refreshError, setRefreshError] = useState<unknown>(null);
  // The last good answer is kept here: the mutation drops its own while it runs again.
  const [estimate, setEstimate] = useState<{ readonly answer: PreflightAnswer } | null>(null);
  const [staleEstimate, setStaleEstimate] = useState<typeof estimate>(null);
  const inputsVersion = useRef(0);
  const preflight = usePreflight(projectId);
  const deploy = useRequestDeployment(projectId);
  const [deployKey, setDeployKey] = useState("");
  const router = useRouter();
  const constructorQuery = useConstructorInfo(
    projectId,
    step === "parameters" || step === "review" ? selectedArtifactId : null,
  );

  const runsQuery = useProjectRuns(projectId);
  const pages = runsQuery.data?.pages ?? [];
  const allRuns = pages.flatMap((p) => p.items);
  const eligibility = useRunEligibilityByPage(projectId, pages);
  const optionsQuery = useDeploymentOptions(projectId, selectedRunId);

  const eligibilityMap = eligibility.eligibilityMap;
  const selectedRun = allRuns.find((r) => r.runId === selectedRunId) ?? null;
  const selectedEligibility = selectedRunId ? eligibilityMap.get(selectedRunId) : undefined;
  const selectedArtifact =
    optionsQuery.data?.artifacts.find((a) => a.artifactId === selectedArtifactId) ?? null;
  const selectedEnvironment =
    optionsQuery.data?.environments.find((e) => e.id === selectedEnvironmentId) ?? null;

  const runsError = asProblemError(runsQuery.error) ?? asProblemError(eligibility.error);
  const initialLoadError = allRuns.length === 0 ? runsError : null;
  const pageLoadError = allRuns.length > 0 ? runsError : null;
  const optionsError = asProblemError(optionsQuery.error);
  const refreshProblem = asProblemError(refreshError);

  useEffect(() => {
    if (estimate === null) return;
    const timer = setTimeout(() => setStaleEstimate(estimate), ESTIMATE_STALE_MS);
    return () => clearTimeout(timer);
  }, [estimate]);
  const estimateStale = estimate !== null && staleEstimate === estimate;

  function clearEstimate() {
    inputsVersion.current += 1;
    preflight.reset();
    setEstimate(null);
    setRefreshError(null);
  }

  function runEstimate(
    runId: RunId,
    artifactId: ArtifactId,
    environmentId: EnvironmentId,
    constructorArgs: ReadonlyArray<unknown>,
    valueWei: string,
  ) {
    preflight.mutate(
      { runId, artifactId, environmentId, constructorArgs, valueWei },
      {
        onSuccess: (answer) => setEstimate({ answer }),
        // Review has nothing to show without an answer; Parameters shows why it failed.
        onError: () => {
          setEstimate(null);
          setStep((current) => (current === "review" ? "parameters" : current));
        },
      },
    );
  }

  async function handleRefresh() {
    setRefreshError(null);
    const version = inputsVersion.current;
    const refreshed = await optionsQuery.refetch();
    // The inputs changed while we waited, so this refresh no longer applies to them.
    if (version !== inputsVersion.current) return;
    if (refreshed.error) {
      setRefreshError(refreshed.error);
      return;
    }
    if (
      !preflight.isIdle &&
      selectedRunId &&
      selectedArtifactId &&
      selectedEnvironmentId &&
      parsedArguments?.valid
    ) {
      runEstimate(
        selectedRunId,
        selectedArtifactId,
        selectedEnvironmentId,
        parsedArguments.values,
        parsedValue.ok ? parsedValue.wei : "0",
      );
    }
  }

  const canContinueToNetwork = selectedRun !== null && selectedArtifact !== null;
  const canContinueToParameters =
    selectedEnvironment !== null &&
    environmentRowState(selectedEnvironment, selectedEligibility).selectable;

  const info = constructorQuery.data;
  const parsedArguments = info ? parseArguments(info.inputs, raws) : null;
  const refusedReasons = preflightReasons(preflight.error);
  const serverErrors = serverFieldErrors(refusedReasons);
  // A non-payable constructor never sends value, whatever was typed before.
  const payable = info?.payable === true;
  const parsedValue: ParsedValue = payable ? parseValueText(valueText) : { ok: true, wei: "0" };
  const valueError = showLocalErrors && !parsedValue.ok ? parsedValue.message : null;
  const fieldErrors = { ...(showLocalErrors ? parsedArguments?.errors : {}), ...serverErrors };
  const preflightProblem =
    refusedReasons.length === 0 ? (asProblemError(preflight.error)?.problem ?? null) : null;

  function changeArgument(index: number, value: string) {
    setRaws((current) => {
      const next = [...current];
      next[index] = value;
      return next;
    });
    clearEstimate();
  }

  function changeValue(text: string) {
    setValueText(text);
    clearEstimate();
  }

  function validateParameters() {
    setShowLocalErrors(true);
    if (
      !parsedArguments?.valid ||
      !parsedValue.ok ||
      !selectedRunId ||
      !selectedArtifactId ||
      !selectedEnvironmentId
    ) {
      clearEstimate();
      return;
    }
    runEstimate(
      selectedRunId,
      selectedArtifactId,
      selectedEnvironmentId,
      parsedArguments.values,
      parsedValue.ok ? parsedValue.wei : "0",
    );
  }

  function openReview() {
    setDeployKey(globalThis.crypto.randomUUID());
    deploy.reset();
    setStep("review");
  }

  function deployNow() {
    if (!preflight.variables) return;
    deploy.mutate(
      { input: preflight.variables, key: deployKey },
      { onSuccess: (id) => router.push(links.deployment(orgSlug, projectId, id)) },
    );
  }

  const deployReasons = preflightReasons(deploy.error);
  const deployProblem =
    deployReasons.length === 0 ? (asProblemError(deploy.error)?.problem ?? null) : null;

  const stepIndex = WIZARD_STEP_ORDER.indexOf(step);
  const parametersInvalid =
    step === "parameters" &&
    (preflight.isError || (showLocalErrors && (!parsedArguments?.valid || !parsedValue.ok)));
  const stepClass = (target: WizardStep) =>
    WIZARD_STEP_ORDER.indexOf(target) < stepIndex
      ? styles.stepDone
      : target === step
        ? parametersInvalid
          ? styles.stepError
          : styles.stepActive
        : "";
  const stepIcon = (target: WizardStep) =>
    WIZARD_STEP_ORDER.indexOf(target) < stepIndex ? (
      <Check size={14} />
    ) : target === step && parametersInvalid ? (
      <CircleX size={14} />
    ) : (
      <Minus size={14} />
    );

  return (
    <div className={styles.root}>
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <Link
          href={links.deployments(orgSlug, projectId)}
          className={styles.backChip}
          aria-label="Back to deployments"
        >
          <ArrowLeft size={14} aria-hidden="true" />
        </Link>
        <Link href={links.deployments(orgSlug, projectId)} className={styles.link}>
          Deployments
        </Link>
        <span aria-hidden="true">&gt;</span>
        <span>New deployment</span>
      </nav>

      <header className={styles.header}>
        <h1>Deploy Contract</h1>
        <p className={styles.subtitle}>
          {step === "choose_artifact"
            ? "Deploy a contract from a run that passed policy and was approved."
            : step === "environment"
              ? "Choose where to deploy. The environment decides the network, the signing account and the rules."
              : step === "parameters"
                ? `Configure constructor parameters for ${selectedArtifact?.contractName ?? "the contract"}.`
                : "Review all details before deploying to the selected network."}
        </p>
      </header>

      <ol className={styles.stepper} aria-label="Deployment steps">
        <li className={`${styles.stepItem} ${stepClass("choose_artifact")}`}>
          <span className={styles.stepCircle} aria-hidden="true">
            {stepIcon("choose_artifact")}
          </span>
          <span>{stepIndex > 0 ? "Artifact selected" : "Choose artifact"}</span>
        </li>
        <li className={`${styles.stepItem} ${stepClass("environment")}`}>
          <span className={styles.stepCircle} aria-hidden="true">
            {stepIcon("environment")}
          </span>
          <span>{stepIndex > 1 ? "Environment set" : "Environment"}</span>
        </li>
        <li className={`${styles.stepItem} ${stepClass("parameters")}`}>
          <span className={styles.stepCircle} aria-hidden="true">
            {stepIcon("parameters")}
          </span>
          <span>
            {stepIndex > 2
              ? "Parameters valid"
              : parametersInvalid
                ? "Parameters invalid"
                : "Parameters"}
          </span>
        </li>
        <li className={`${styles.stepItem} ${stepClass("review")}`}>
          <span className={styles.stepCircle} aria-hidden="true">
            {stepIcon("review")}
          </span>
          <span>Review</span>
        </li>
      </ol>

      {selectedRun && (
        <div className={styles.pinnedBar}>
          <div>
            <div className={styles.pinnedLabel}>Pinned release</div>
            <div className={styles.pinnedTitle}>
              {selectedArtifact ? selectedArtifact.contractName : `Run #${selectedRun.runNumber}`}{" "}
              <span className={styles.pinnedMeta}>Revision {shortSha(selectedRun.commitSha)}</span>
            </div>
          </div>
          <div className={styles.pinnedMeta}>
            Run #{selectedRun.runNumber}
            {selectedEnvironment ? ` · ${selectedEnvironment.name}` : ""}
          </div>
        </div>
      )}

      {initialLoadError ? (
        <ErrorDisplay
          problem={initialLoadError.problem}
          tables={[WIZARD_ERROR_MESSAGES]}
          retryAfter={initialLoadError.retryAfter}
        />
      ) : runsQuery.isLoading ? (
        <Loading message="Loading approved runs…" />
      ) : step === "choose_artifact" ? (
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
                        <th>Approved (UTC)</th>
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
                                  <StatusBadge
                                    domain="policyDecision"
                                    value={elig.policyDecision}
                                  />
                                  {elig.policyVersion !== null ? ` (v${elig.policyVersion})` : ""}
                                </>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td>{formatUtcTimestamp(elig?.approvedAt ?? null)}</td>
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
      ) : step === "parameters" && selectedArtifact && selectedEnvironment ? (
        <ParametersStep
          info={info}
          loading={constructorQuery.isLoading}
          loadProblem={asProblemError(constructorQuery.error)?.problem ?? null}
          raws={raws}
          onChange={changeArgument}
          valueText={valueText}
          onValueChange={changeValue}
          valueError={valueError}
          fieldErrors={fieldErrors}
          validated={preflight.isSuccess}
          validating={preflight.isPending}
          onValidate={validateParameters}
          onBack={() => setStep("environment")}
          onContinue={openReview}
          canContinue={preflight.isSuccess}
          artifact={selectedArtifact}
          environment={selectedEnvironment}
          answer={preflight.data ?? null}
          answerValueWei={preflight.variables?.valueWei ?? "0"}
          reasons={refusedReasons}
          problem={preflightProblem}
          onRefresh={() => void handleRefresh()}
          refreshing={optionsQuery.isFetching || preflight.isPending}
          refreshProblem={refreshProblem?.problem ?? null}
          estimateStale={estimateStale}
        />
      ) : step === "review" && selectedArtifact && selectedEnvironment && info && estimate ? (
        <ReviewStep
          runNumber={selectedRun?.runNumber ?? 0}
          commitShort={shortSha(selectedRun?.commitSha ?? null)}
          artifact={selectedArtifact}
          environment={selectedEnvironment}
          info={info}
          raws={raws}
          answer={estimate.answer}
          valueWei={preflight.variables?.valueWei ?? "0"}
          onBack={() => setStep("parameters")}
          onDeploy={deployNow}
          deploying={deploy.isPending || deploy.isSuccess}
          reasons={deployReasons}
          problem={deployProblem}
          onRefresh={() => void handleRefresh()}
          refreshing={optionsQuery.isFetching || preflight.isPending}
          refreshProblem={refreshProblem?.problem ?? null}
          estimateStale={estimateStale}
        />
      ) : (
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
              <p className={styles.accountNote}>
                Signed by the deployment worker · no wallet needed
              </p>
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
      )}
    </div>
  );
}
