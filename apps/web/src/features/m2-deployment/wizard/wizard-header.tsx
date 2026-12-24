import Link from "next/link";
import { links } from "@chainops/contracts";
import { ArrowLeft, Check, CircleX, Minus } from "lucide-react";
import styles from "./deploy-wizard.module.css";
import type { WizardState } from "./use-wizard-state";
import { WIZARD_STEP_ORDER, type WizardStep, shortSha } from "./wizard";

/** Breadcrumbs, title, stepper and the pinned release bar. */
export function WizardHeader({ w }: { readonly w: WizardState }) {
  const {
    parametersInvalid,
    selectedArtifact,
    selectedEnvironment,
    selectedRun,
    step,
    stepIndex,
    orgSlug,
    projectId,
  } = w;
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
    <>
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
    </>
  );
}
