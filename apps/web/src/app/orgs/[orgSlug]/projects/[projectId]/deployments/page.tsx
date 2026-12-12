import { DeploymentsListScreen } from "#m2/deployments";

export default async function DeploymentsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <DeploymentsListScreen orgSlug={orgSlug} projectId={projectId} />;
}
