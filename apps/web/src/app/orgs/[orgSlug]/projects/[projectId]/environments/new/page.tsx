import { AddEnvironmentScreen } from "#m1/environments";

export default async function AddEnvironmentPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <AddEnvironmentScreen orgSlug={orgSlug} projectId={projectId} />;
}
