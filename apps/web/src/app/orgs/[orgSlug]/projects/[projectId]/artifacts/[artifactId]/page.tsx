import { ArtifactScreen } from "#m1/artifacts";

export default async function ArtifactPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; artifactId: string }>;
}) {
  const { orgSlug, projectId, artifactId } = await params;
  return <ArtifactScreen orgSlug={orgSlug} projectId={projectId} artifactId={artifactId} />;
}
