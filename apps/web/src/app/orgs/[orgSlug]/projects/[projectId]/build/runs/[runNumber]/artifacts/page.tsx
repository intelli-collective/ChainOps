import { RunArtifactsScreen } from "#m1/artifacts";

export default async function RunArtifactsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; runNumber: string }>;
}) {
  const scope = await params;
  return (
    <RunArtifactsScreen
      orgSlug={scope.orgSlug}
      projectId={scope.projectId}
      runNumber={Number(scope.runNumber)}
    />
  );
}
