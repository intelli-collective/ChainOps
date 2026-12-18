"use client";

// Parameters and Review steps of the Deploy Wizard (F-09, #212, #229).
import { ArrowLeft, ArrowRight, Check, RefreshCw } from "lucide-react";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { Loading } from "#ui/screen-states";
import styles from "./deploy-wizard.module.css";
import {
  type ConstructorInfo,
  type PreflightAnswer,
  type PreflightReasonView,
  costView,
  networkSymbol,
  reasonText,
  valueLabel,
} from "./parameters";
import { WIZARD_ERROR_MESSAGES, formatEnvironmentBalance, shortDigest } from "./wizard";
import type { WizardArtifact, WizardEnvironment } from "./wizard";

/** The estimate and funding check: four cards, plus the reasons when the check refuses. */
export function CostPanel({
  environment,
  answer,
  pending,
  reasons,
  problem,
  onRefresh,
  refreshing,
  refreshProblem,
  estimateStale,
  valueWei = "0",
}: {
  readonly valueWei?: string;
  readonly environment: WizardEnvironment;
  readonly answer: PreflightAnswer | null;
  readonly pending: boolean;
  readonly reasons: ReadonlyArray<PreflightReasonView>;
  readonly problem: ProblemDetails | null;
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly refreshProblem?: ProblemDetails | null;
  readonly estimateStale?: boolean;
}) {
  const symbol = networkSymbol(environment.network);
  const view = answer ? costView(answer, symbol) : null;
  const blocking = reasons.filter((r) => r.code !== "CONSTRUCTOR_ARGS_INVALID");
  return (
    <section className={styles.panel} aria-label="Deployment cost and funding">
      <div className={styles.costHeader}>
        <h2>Deployment cost and funding</h2>
        <div className={styles.accountActions}>
          {view && (
            <span className={view.enoughFunds ? styles.fundsOk : styles.fundsBad}>
              {view.enoughFunds ? "Enough funds · no top-up needed" : "Not enough funds"}
            </span>
          )}
          {onRefresh && (view || blocking.length > 0 || problem) && (
            <button
              type="button"
              className={styles.secondaryButton}
              disabled={refreshing}
              onClick={onRefresh}
            >
              <RefreshCw size={14} aria-hidden="true" />
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>
          )}
        </div>
      </div>
      {refreshProblem && (
        <ErrorDisplay problem={refreshProblem} tables={[WIZARD_ERROR_MESSAGES]} retryAfter={null} />
      )}
      {view && estimateStale && (
        <p className={styles.staleNotice} role="status">
          This estimate is old. Refresh it.
        </p>
      )}
      {pending ? (
        <Loading message="Estimating the cost…" />
      ) : view ? (
        <>
          <div className={styles.costGrid}>
            <div className={styles.costCard}>
              <span className={styles.costLabel}>Gas limit</span>
              <span className={styles.costValue}>{view.gasLimit} gas</span>
              <span className={styles.costSub}>The estimate plus 20%</span>
            </div>
            <div className={styles.costCard}>
              <span className={styles.costLabel}>Maximum cost</span>
              <span className={styles.costValue}>{view.maxCost}</span>
              <span className={styles.costSub}>At up to {view.maxFeeGwei} gwei per gas</span>
            </div>
            <div className={styles.costCard}>
              <span className={styles.costLabel}>Deployer balance</span>
              <span className={styles.costValue}>{view.balance}</span>
              <span className={styles.costSub}>{environment.name}</span>
            </div>
            <div className={styles.costCard}>
              <span className={styles.costLabel}>Balance after deploy</span>
              <span className={styles.costValue}>{view.balanceAfter}</span>
              <span className={styles.costSub}>
                {view.moreDeployments === null
                  ? "—"
                  : `Enough for about ${view.moreDeployments} more deployments`}
              </span>
            </div>
          </div>
          <p className={styles.costSub}>
            Value sent with the deployment: {valueLabel(valueWei, symbol)}. The estimate updates
            when the parameters change; the worker re-checks the balance right before signing.
          </p>
        </>
      ) : blocking.length > 0 ? (
        <>
          <ul className={styles.reasonList}>
            {blocking.map((reason, index) => (
              <li key={`${reason.code}-${index}`}>{reasonText(reason)}</li>
            ))}
          </ul>
          <p className={styles.costSub}>
            Deployer balance {formatEnvironmentBalance(environment.balanceWei, environment.network)}
          </p>
        </>
      ) : problem ? (
        <ErrorDisplay problem={problem} tables={[WIZARD_ERROR_MESSAGES]} retryAfter={null} />
      ) : (
        <p className={styles.costSub}>
          Validate the parameters to see the estimated gas and the maximum cost.
        </p>
      )}
    </section>
  );
}

export function SummaryBar({
  artifact,
  environment,
}: {
  readonly artifact: WizardArtifact;
  readonly environment: WizardEnvironment;
}) {
  return (
    <section className={styles.panel} aria-label="Deployment summary">
      <h2>Deployment summary (so far)</h2>
      <p className={styles.costSub}>
        {artifact.contractName} · {artifact.sourcePath} | Artifact digest{" "}
        {shortDigest(artifact.sha256)} | {environment.name}
      </p>
    </section>
  );
}

export interface ParametersStepProps {
  readonly info: ConstructorInfo | undefined;
  readonly loading: boolean;
  readonly loadProblem: ProblemDetails | null;
  readonly raws: ReadonlyArray<string>;
  readonly onChange: (index: number, value: string) => void;
  readonly fieldErrors: Readonly<Record<number, string>>;
  /** What was typed in the value field (coin units); the field shows only for payable constructors. */
  readonly valueText: string;
  readonly onValueChange: (text: string) => void;
  readonly valueError: string | null;
  readonly validated: boolean;
  readonly validating: boolean;
  readonly onValidate: () => void;
  readonly onBack: () => void;
  readonly onContinue: () => void;
  readonly canContinue: boolean;
  readonly artifact: WizardArtifact;
  readonly environment: WizardEnvironment;
  readonly answer: PreflightAnswer | null;
  /** The value the shown estimate was made for (whole wei). */
  readonly answerValueWei?: string;
  readonly reasons: ReadonlyArray<PreflightReasonView>;
  readonly problem: ProblemDetails | null;
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly refreshProblem?: ProblemDetails | null;
  readonly estimateStale?: boolean;
}

export function ParametersStep(props: ParametersStepProps) {
  const { info } = props;
  if (props.loadProblem) {
    return (
      <ErrorDisplay
        problem={props.loadProblem}
        tables={[WIZARD_ERROR_MESSAGES]}
        retryAfter={null}
      />
    );
  }
  if (props.loading || !info) return <Loading message="Loading constructor…" />;

  const hasInputs = info.inputs.length > 0;
  return (
    <>
      <div className={styles.twoColumns}>
        <section className={styles.panel} aria-label="Constructor parameters">
          <h2>Constructor parameters</h2>
          {!hasInputs && (
            <p className={styles.costSub}>
              {info.contractName} has no constructor parameters. Validate to see the cost.
            </p>
          )}
          {info.inputs.map((input, index) => {
            const id = `ctor-arg-${index}`;
            const error = props.fieldErrors[index];
            const value = props.raws[index] ?? "";
            return (
              <div key={id} className={styles.field}>
                <label htmlFor={id} className={styles.fieldLabel}>
                  {input.name || `argument ${index + 1}`} ({input.type}) · Required
                </label>
                <input
                  id={id}
                  className={`${styles.fieldInput} ${error ? styles.fieldInputInvalid : ""}`}
                  value={value}
                  spellCheck={false}
                  autoComplete="off"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={`${id}-note`}
                  onChange={(event) => props.onChange(index, event.target.value)}
                />
                <p
                  id={`${id}-note`}
                  className={error ? styles.fieldError : styles.fieldOk}
                  role={error ? "alert" : undefined}
                >
                  {error ?? (props.validated ? "Valid." : "")}
                </p>
              </div>
            );
          })}
          {info.payable && (
            <div className={styles.field}>
              <label htmlFor="ctor-value" className={styles.fieldLabel}>
                Value to send ({networkSymbol(props.environment.network)}) · Optional
              </label>
              <input
                id="ctor-value"
                className={`${styles.fieldInput} ${props.valueError ? styles.fieldInputInvalid : ""}`}
                value={props.valueText}
                placeholder="0"
                inputMode="decimal"
                spellCheck={false}
                autoComplete="off"
                aria-invalid={props.valueError ? true : undefined}
                aria-describedby="ctor-value-note"
                onChange={(event) => props.onValueChange(event.target.value)}
              />
              <p
                id="ctor-value-note"
                className={props.valueError ? styles.fieldError : styles.fieldOk}
                role={props.valueError ? "alert" : undefined}
              >
                {props.valueError ??
                  "This constructor is payable. The amount is sent with the deployment, on top of the gas."}
              </p>
            </div>
          )}
          <div>
            <button
              type="button"
              className={styles.secondaryButton}
              disabled={props.validating}
              onClick={props.onValidate}
            >
              {props.validating ? "Validating…" : "Validate parameters"}
            </button>
          </div>
        </section>
        <section className={styles.panel} aria-label="Contract ABI">
          <h2>Contract ABI (constructor)</h2>
          <pre className={styles.abiBox}>
            {JSON.stringify(
              {
                type: "constructor",
                inputs: info.inputs,
                stateMutability: info.payable ? "payable" : "nonpayable",
              },
              null,
              2,
            )}
          </pre>
        </section>
      </div>

      <CostPanel
        environment={props.environment}
        answer={props.answer}
        pending={props.validating}
        reasons={props.reasons}
        problem={props.problem}
        onRefresh={props.onRefresh}
        refreshing={props.refreshing}
        refreshProblem={props.refreshProblem}
        estimateStale={props.estimateStale}
        valueWei={props.answerValueWei}
      />
      <SummaryBar artifact={props.artifact} environment={props.environment} />

      <footer className={styles.footer}>
        <button type="button" className={styles.secondaryButton} onClick={props.onBack}>
          <ArrowLeft size={14} aria-hidden="true" />
          Back
        </button>
        <button
          type="button"
          className={styles.primaryButton}
          disabled={!props.canContinue}
          onClick={props.onContinue}
        >
          Continue to Review <ArrowRight size={14} aria-hidden="true" />
        </button>
      </footer>
    </>
  );
}

export interface ReviewStepProps {
  readonly runNumber: number;
  readonly commitShort: string;
  readonly artifact: WizardArtifact;
  readonly environment: WizardEnvironment;
  readonly info: ConstructorInfo;
  readonly raws: ReadonlyArray<string>;
  readonly answer: PreflightAnswer;
  /** Whole wei sent with the deployment; "0" for a non-payable constructor. */
  readonly valueWei: string;
  readonly onBack: () => void;
  readonly onDeploy: () => void;
  /** True from the click until the page leaves, so one click sends one request. */
  readonly deploying: boolean;
  /** Why "Deploy now" was refused, if it was. */
  readonly reasons: ReadonlyArray<PreflightReasonView>;
  readonly problem: ProblemDetails | null;
  readonly onRefresh?: () => void;
  readonly refreshing?: boolean;
  readonly refreshProblem?: ProblemDetails | null;
  readonly estimateStale?: boolean;
}

function shorten(value: string): string {
  return value.length > 18 ? `${value.slice(0, 6)}…${value.slice(-4)}` : value;
}

export function ReviewStep(props: ReviewStepProps) {
  const { artifact, environment, answer } = props;
  const view = costView(answer, networkSymbol(environment.network));
  const checks = [
    `Build run passed (run #${props.runNumber})`,
    "Artifact verified against the run",
    "Run approved for this environment",
    view.enoughFunds ? "Deployer balance covers the maximum cost" : null,
    environment.connectionStatus === "reachable" ? "Environment is reachable" : null,
  ].filter((c): c is string => c !== null);
  return (
    <>
      <div className={styles.twoColumns}>
        <section className={styles.panel} aria-label="Deployment details">
          <h2>Deployment details</h2>
          <dl className={styles.detailList}>
            <div>
              <dt>Commit &amp; build</dt>
              <dd>
                {props.commitShort} · Run #{props.runNumber} · Passed
              </dd>
            </div>
            <div>
              <dt>Contract artifact</dt>
              <dd>
                {artifact.contractName} ({artifact.sourcePath}) · Digest{" "}
                {shortDigest(artifact.sha256)}
              </dd>
            </div>
            <div>
              <dt>Target network</dt>
              <dd>
                {environment.name} · Chain ID {environment.chainId}
              </dd>
            </div>
            <div>
              <dt>Deployer account</dt>
              <dd>{environment.walletAddress ?? "—"} · deployment worker</dd>
            </div>
            <div>
              <dt>Constructor parameters</dt>
              <dd>
                {props.info.inputs.length === 0
                  ? "None"
                  : props.info.inputs.map((input, index) => (
                      <div key={`${input.name}-${index}`}>
                        {input.name || `argument ${index + 1}`}: {shorten(props.raws[index] ?? "")}
                      </div>
                    ))}
              </dd>
            </div>
            {props.valueWei !== "0" && (
              <div>
                <dt>Value sent</dt>
                <dd>{valueLabel(props.valueWei, networkSymbol(environment.network))}</dd>
              </div>
            )}
            <div>
              <dt>Gas limit</dt>
              <dd>{view.gasLimit} gas</dd>
            </div>
          </dl>
        </section>
        <section className={styles.panel} aria-label="Checks">
          <h2>Checks</h2>
          <ul className={styles.checkList}>
            {checks.map((check) => (
              <li key={check}>
                <Check size={14} className={styles.fundsOk} aria-hidden="true" />
                {check}
              </li>
            ))}
          </ul>
          <p className={styles.costSub}>Final gas cost may vary with network conditions.</p>
        </section>
      </div>

      <CostPanel
        environment={environment}
        answer={answer}
        pending={false}
        reasons={[]}
        problem={null}
        onRefresh={props.onRefresh}
        refreshing={props.refreshing}
        refreshProblem={props.refreshProblem}
        estimateStale={props.estimateStale}
        valueWei={props.valueWei}
      />

      {props.reasons.length > 0 && (
        <ul className={styles.reasonList} role="alert">
          {props.reasons.map((reason, index) => (
            <li key={`${reason.code}-${index}`}>{reasonText(reason)}</li>
          ))}
        </ul>
      )}
      {props.problem && (
        <ErrorDisplay problem={props.problem} tables={[WIZARD_ERROR_MESSAGES]} retryAfter={null} />
      )}

      <footer className={styles.footer}>
        <button
          type="button"
          className={styles.secondaryButton}
          disabled={props.deploying}
          onClick={props.onBack}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back
        </button>
        <button
          type="button"
          className={styles.primaryButton}
          disabled={props.deploying}
          onClick={props.onDeploy}
        >
          Deploy now <ArrowRight size={14} aria-hidden="true" />
        </button>
      </footer>
    </>
  );
}
