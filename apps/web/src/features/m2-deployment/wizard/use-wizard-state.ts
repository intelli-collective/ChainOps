"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  type ArtifactId,
  type EnvironmentId,
  type ProjectId,
  type RunId,
  links,
} from "@chainops/contracts";
import { type ProblemDetails, retryAfterSeconds } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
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
import { WIZARD_STEP_ORDER, type WizardStep, environmentRowState } from "./wizard";

export function asProblemError(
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

export interface WizardStateProps {
  readonly orgSlug: string;
  readonly projectId: ProjectId;
}

/** All state, queries and handlers of the Deploy Wizard; the step components only render it. */
export function useWizardState({ orgSlug, projectId }: WizardStateProps) {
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
  return {
    orgSlug,
    projectId,
    allRuns,
    canContinueToNetwork,
    canContinueToParameters,
    changeArgument,
    changeValue,
    clearEstimate,
    constructorQuery,
    deploy,
    deployNow,
    deployProblem,
    deployReasons,
    eligibilityMap,
    estimate,
    estimateStale,
    fieldErrors,
    handleRefresh,
    info,
    initialLoadError,
    openReview,
    optionsError,
    optionsQuery,
    pageLoadError,
    parametersInvalid,
    preflight,
    preflightProblem,
    raws,
    refreshProblem,
    refusedReasons,
    runsQuery,
    selectedArtifact,
    selectedArtifactId,
    selectedEligibility,
    selectedEnvironment,
    selectedEnvironmentId,
    selectedRun,
    selectedRunId,
    setRaws,
    setSelectedArtifactId,
    setSelectedEnvironmentId,
    setSelectedRunId,
    setShowLocalErrors,
    setStep,
    setValueText,
    step,
    stepIndex,
    validateParameters,
    valueError,
    valueText,
  };
}

export type WizardState = ReturnType<typeof useWizardState>;
