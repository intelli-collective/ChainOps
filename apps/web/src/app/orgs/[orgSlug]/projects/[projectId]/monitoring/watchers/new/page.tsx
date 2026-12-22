import { CreateWatcherScreen } from "#m3/rules";
export default async function CreateWatcherPage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <CreateWatcherScreen orgSlug={orgSlug} projectId={projectId} />;
}
