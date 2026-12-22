"use client";

import { ErrorDisplay } from "#api/error-display";
import { Loading } from "#ui/screen-states";
import { ToastProvider } from "#ui/toast";
import { ChooseArtifactStep } from "./choose-artifact-step";
import { EnvironmentStep } from "./environment-step";
import { ParametersStep, ReviewStep } from "./parameters-step";
import styles from "./deploy-wizard.module.css";
import { type WizardStateProps, asProblemError, useWizardState } from "./use-wizard-state";
import { WizardHeader } from "./wizard-header";
import { WIZARD_ERROR_MESSAGES, shortSha } from "./wizard";

export type DeployWizardProps = WizardStateProps;

export function DeployWizard(props: DeployWizardProps) {
  return (
    <ToastProvider>
      <DeployWizardInner {...props} />
    </ToastProvider>
  );
}

function DeployWizardInner(props: DeployWizardProps) {
  const w = useWizardState(props);
  const {
    changeArgument,
    changeValue,
    constructorQuery,
    deploy,
    deployNow,
    deployProblem,
    deployReasons,
    estimate,
    estimateStale,
    fieldErrors,
    handleRefresh,
    info,
    initialLoadError,
    openReview,
    optionsQuery,
    preflight,
    preflightProblem,
    raws,
    refreshProblem,
    refusedReasons,
    runsQuery,
    selectedArtifact,
    selectedEnvironment,
    selectedRun,
    setStep,
    step,
    validateParameters,
    valueError,
    valueText,
  } = w;
  return (
    <div className={styles.root}>
      <WizardHeader w={w} />

      {initialLoadError ? (
        <ErrorDisplay
          problem={initialLoadError.problem}
          tables={[WIZARD_ERROR_MESSAGES]}
          retryAfter={initialLoadError.retryAfter}
        />
      ) : runsQuery.isLoading ? (
        <Loading message="Loading approved runs…" />
      ) : step === "choose_artifact" ? (
        <ChooseArtifactStep w={w} />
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
        <EnvironmentStep w={w} />
      )}
    </div>
  );
}
