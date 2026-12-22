import type { Metadata } from "next";
import { ApprovalsScreen } from "#m4/approvals";

export const metadata: Metadata = { title: "Approvals" };

export default async function ApprovalsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <ApprovalsScreen orgSlug={orgSlug} projectId={projectId} />;
}
