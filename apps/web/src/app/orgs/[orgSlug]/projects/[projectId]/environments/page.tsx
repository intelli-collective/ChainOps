import { EnvironmentsListScreen } from "#m1/environments";

export default async function EnvironmentsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <EnvironmentsListScreen orgSlug={orgSlug} projectId={projectId} />;
}
