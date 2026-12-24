import { DashboardScreen } from "#m5/dashboard";

export default async function DashboardPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <DashboardScreen orgSlug={orgSlug} projectId={projectId} />;
}
