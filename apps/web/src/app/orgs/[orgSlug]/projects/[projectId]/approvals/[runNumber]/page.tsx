import type { Metadata } from "next";
import type { ProjectId } from "@chainops/contracts";
import { ApprovalReviewScreen, InvalidApprovalNumber } from "#m4/approval-review";

export const metadata: Metadata = { title: "Approval" };

export default async function ApprovalPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: ProjectId; runNumber: string }>;
}) {
  const { orgSlug, projectId, runNumber } = await params;
  const number = Number(runNumber);
  if (!/^[1-9][0-9]*$/.test(runNumber) || !Number.isSafeInteger(number)) {
    return <InvalidApprovalNumber orgSlug={orgSlug} projectId={projectId} />;
  }
  return <ApprovalReviewScreen orgSlug={orgSlug} projectId={projectId} runNumber={number} />;
}
