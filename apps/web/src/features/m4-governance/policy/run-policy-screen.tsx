"use client";
import { LocalTime } from "#ui/local-time";

import Link from "next/link";
import { links, type ProjectId } from "@chainops/contracts";
import { useQuery } from "@tanstack/react-query";
import { RunTabs } from "#m1/artifacts";
import { api } from "#api/client";
import { ErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { Denied, Empty, ErrorPanel, Loading } from "#ui/screen-states";
import { decisionLabels, nextStep, policyRows, type PolicyEvaluation } from "./policy";
import styles from "./policy.module.css";

type Run = { runId: string; branch: string; commitSha: string | null };

type ViewProps = {
  orgSlug: string;
  projectId: string;
  runNumber: number;
  run: Run | undefined;
  evaluation: PolicyEvaluation | null | undefined;
  error: unknown;
  retry: () => void;
};

const linkLabels = { run: "View run", findings: "View findings", approvals: "View approvals" };

function Decision({
  orgSlug,
  projectId,
  runNumber,
  run,
  evaluation,
}: Pick<ViewProps, "orgSlug" | "projectId" | "runNumber"> & {
  run: Run;
  evaluation: PolicyEvaluation;
}) {
  const project = projectId as ProjectId;
  const runHref = links.run(orgSlug, project, runNumber);
  const hrefs = {
    run: runHref,
    findings: `${runHref}/findings`,
    approvals: links.approvals(orgSlug, project),
  };
  const evaluated = <LocalTime value={evaluation.evaluatedAt} />;
  return (
    <>
      <div className={styles.summary}>
        <p className={styles.meta}>
          {run.branch} · Revision <code>{run.commitSha?.slice(0, 7) ?? "—"}</code>
        </p>
        <p className={styles.outcome} data-tone={evaluation.decision}>
          Outcome: {decisionLabels[evaluation.decision]}
        </p>
        <p className={styles.meta}>
          Policy v{evaluation.policyVersion} · Evaluated {evaluated}
        </p>
        <p className={styles.meta}>
          Approval under this policy: {nextStep(evaluation, run.branch)}
        </p>
      </div>
      {evaluation.reasons.length > 0 && (
        <ul className={styles.reasons} aria-label="Reasons for this decision">
          {evaluation.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              {["Rule", "Requirement", "Result", "Evidence", "Source", "Link"].map((heading) => (
                <th key={heading} scope="col">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {policyRows(evaluation, run.branch).map((row) => (
              <tr key={row.rule}>
                <th scope="row">{row.rule}</th>
                <td>{row.requirement}</td>
                <td data-tone={row.tone}>{row.result}</td>
                <td>{row.evidence}</td>
                <td>{row.source}</td>
                <td>
                  {row.link ? <Link href={hrefs[row.link]}>{linkLabels[row.link]} →</Link> : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function RunPolicyView(props: ViewProps) {
  const { orgSlug, projectId, runNumber, run, evaluation, error, retry } = props;
  const project = projectId as ProjectId;
  const response = error instanceof ApiResponseError ? error : undefined;
  const retryButton = (
    <Button variant="secondary" onClick={retry}>
      Try again
    </Button>
  );
  let body;
  if (response && [401, 403, 404].includes(response.response.status)) {
    body = (
      <Denied title="Policy decision is not available" message="This run could not be found." />
    );
  } else if (error) {
    body = response?.problem ? (
      <ErrorDisplay problem={response.problem as ProblemDetails} action={retryButton} />
    ) : (
      <ErrorPanel
        title="Policy decision could not be loaded"
        message="The policy decision could not be loaded. Try again."
        action={retryButton}
      />
    );
  } else if (run === undefined || evaluation === undefined) {
    body = <Loading message="Loading policy decision…" />;
  } else if (evaluation === null) {
    body = (
      <Empty
        title="No policy decision"
        message="This run has not completed the Policy stage, which is not the same as being allowed."
      />
    );
  } else {
    body = <Decision {...props} run={run} evaluation={evaluation} />;
  }
  return (
    <section className={styles.screen} aria-labelledby="policy-heading">
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <Link href={links.builds(orgSlug, project)}>Pipelines</Link>
        <span aria-hidden="true">›</span>
        <Link href={links.run(orgSlug, project, runNumber)}>Pipeline Run #{runNumber}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Policy decision</span>
      </nav>
      <h1 id="policy-heading">Policy Decision</h1>
      <p className={styles.intro}>
        How the release policy was applied to run #{runNumber}. Analyzer findings are stored
        separately from this decision.
      </p>
      <RunTabs orgSlug={orgSlug} projectId={projectId} runNumber={runNumber} current="policy" />
      {body}
    </section>
  );
}

async function readRun(projectId: string, runNumber: number, signal: AbortSignal): Promise<Run> {
  const result = await api.GET("/api/v1/projects/{projectId}/runs/{runNumber}", {
    params: { path: { projectId, runNumber } },
    signal,
  });
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  const body = result.data as Partial<Run> | undefined;
  if (typeof body?.runId !== "string" || typeof body.branch !== "string") {
    throw new Error("The run has no id.");
  }
  return { runId: body.runId, branch: body.branch, commitSha: body.commitSha ?? null };
}

export function RunPolicyScreen({
  orgSlug,
  projectId,
  runNumber,
}: Pick<ViewProps, "orgSlug" | "projectId" | "runNumber">) {
  const run = useQuery({
    queryKey: ["m4", projectId, "policy-run", runNumber],
    queryFn: ({ signal }) => readRun(projectId, runNumber, signal),
    enabled: Number.isSafeInteger(runNumber) && runNumber > 0,
  });
  const runId = run.data?.runId;
  const policy = useQuery({
    queryKey: ["m4", projectId, "policy", runId],
    enabled: runId !== undefined,
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/runs/{runId}/policy", {
        params: { path: { projectId, runId: runId as string } },
        signal,
      });
      if (!result.response.ok || !result.data)
        throw new ApiResponseError(result.error, result.response);
      return result.data.evaluation;
    },
  });
  return (
    <RunPolicyView
      orgSlug={orgSlug}
      projectId={projectId}
      runNumber={runNumber}
      run={run.data}
      evaluation={policy.data}
      error={run.error ?? policy.error}
      retry={() => {
        void run.refetch();
        void policy.refetch();
      }}
    />
  );
}
