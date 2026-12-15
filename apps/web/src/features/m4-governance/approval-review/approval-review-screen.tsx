"use client";

import { links, type ProjectId, type m1 } from "@chainops/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { Button } from "#ui/button";
import { Denied, ErrorPanel, Loading } from "#ui/screen-states";
import { ApprovalReview } from "./approval-review";

interface RunDetail extends m1.RunSummary {
  readonly stages: readonly {
    readonly name: string;
    readonly position: number;
    readonly status: string;
    readonly finishedAt: string | null;
    readonly durationMs: number | null;
    readonly summary: string | null;
  }[];
}

const restrictions = {
  archived: "This project is archived. Decisions are unavailable until it is restored.",
  closed: "This approval was closed by policy reevaluation.",
  self_approval_disabled: "You started this run and self-approval is disabled.",
  reviewer_required: "Only the project manager or a listed approver may decide this run.",
};

export function ApprovalReviewScreen({
  orgSlug,
  projectId,
  runNumber,
}: {
  readonly orgSlug: string;
  readonly projectId: ProjectId;
  readonly runNumber: number;
}) {
  const queryClient = useQueryClient();
  const approvalsHref = links.approvals(orgSlug, projectId);
  const runHref = links.run(orgSlug, projectId, runNumber);
  const review = useQuery({
    queryKey: ["m4", "approval-review", orgSlug, projectId, runNumber],
    retry: false,
    queryFn: async ({ signal }) => {
      const runResponse = await api.GET("/api/v1/projects/{projectId}/runs/{runNumber}", {
        params: { path: { projectId, runNumber } },
        signal,
      });
      if (!runResponse.response.ok) {
        throw new ApiResponseError(runResponse.error, runResponse.response);
      }
      // The M1 detail controller's response type is not described in its OpenAPI document.
      const run = runResponse.data as RunDetail | undefined;
      if (!run || run.projectId !== projectId || run.runNumber !== runNumber || !run.runId) {
        throw new Error("Run identity could not be verified.");
      }
      const response = await api.GET("/api/v1/projects/{projectId}/approvals/{runId}", {
        params: { path: { projectId, runId: run.runId } },
        signal,
      });
      if (!response.response.ok || !response.data) {
        throw new ApiResponseError(response.error, response.response);
      }
      if (response.data.runId !== run.runId || response.data.runNumber !== runNumber) {
        throw new Error("Approval identity could not be verified.");
      }
      return { run, approval: response.data };
    },
  });

  if (review.isError) {
    if (
      review.error instanceof ApiResponseError &&
      [401, 403, 404].includes(review.error.response.status)
    ) {
      return (
        <Denied
          title="Approval unavailable"
          message="This run could not be found or you do not have access."
        />
      );
    }
    return (
      <ErrorPanel
        title="Approval could not be loaded"
        action={
          <Button variant="secondary" onClick={() => void review.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }
  if (!review.data) return <Loading message="Loading approval…" />;
  const { run, approval } = review.data;

  return (
    <ApprovalReview
      data={{
        ...approval,
        restriction: approval.restriction === null ? null : restrictions[approval.restriction],
      }}
      stages={run.stages.map((stage) => ({
        id: String(stage.position),
        name: stage.name.replaceAll("_", " "),
        status: stage.status.replaceAll("_", " "),
        finishedAt: stage.finishedAt,
        duration: stage.durationMs === null ? "—" : `${Math.round(stage.durationMs / 1000)} s`,
        details: stage.summary,
      }))}
      approvalsHref={approvalsHref}
      runHref={runHref}
      submit={async (body, key) => {
        const response = await api.POST("/api/v1/projects/{projectId}/runs/{runId}/approvals", {
          params: { path: { projectId, runId: run.runId }, header: { "Idempotency-Key": key } },
          body,
        });
        if (response.response.ok) {
          await Promise.all([
            review.refetch(),
            queryClient.invalidateQueries({ queryKey: ["m4", "approvals", orgSlug, projectId] }),
          ]);
          return undefined;
        }
        const problem = response.error as { code?: string } | undefined;
        switch (problem?.code) {
          case "M4_ALREADY_DECIDED":
          case "M4_APPROVAL_NOT_ALLOWED":
          case "M5_PROJECT_ARCHIVED":
          case "M4_POLICY_BLOCKED":
            await review.refetch();
            return "This approval changed. Review its current status.";
          case "M4_REASON_REQUIRED":
            return "Enter a reason for rejecting.";
          case "PLATFORM_IDEMPOTENCY_IN_PROGRESS":
            return "The decision is still processing. Try again shortly.";
          default:
            return "Could not record the decision. Try again.";
        }
      }}
    />
  );
}

export function InvalidApprovalNumber({
  orgSlug,
  projectId,
}: {
  orgSlug: string;
  projectId: ProjectId;
}) {
  return (
    <>
      <Denied
        title="Approval unavailable"
        message="This run could not be found or you do not have access."
      />
      <Link href={links.approvals(orgSlug, projectId)}>Back to Approvals</Link>
    </>
  );
}
