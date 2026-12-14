import { ApprovalsScreen } from "#m4/approvals";

export default async function ApprovalsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <ApprovalsScreen orgSlug={orgSlug} projectId={projectId} />;
}
