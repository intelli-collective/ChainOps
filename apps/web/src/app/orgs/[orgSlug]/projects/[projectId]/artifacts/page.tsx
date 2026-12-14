import { ProjectArtifactsScreen } from "#m1/artifacts";

export default async function BuildArtifactsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <ProjectArtifactsScreen orgSlug={orgSlug} projectId={projectId} />;
}
