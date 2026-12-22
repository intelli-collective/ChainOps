import { FindingScreen } from "#m4/finding";

export default async function ScanFindingPage({
  params,
}: {
  readonly params: Promise<{
    orgSlug: string;
    projectId: string;
    scanId: string;
    ordinal: string;
  }>;
}) {
  const scope = await params;
  return (
    <FindingScreen
      orgSlug={scope.orgSlug}
      projectId={scope.projectId}
      scanId={scope.scanId}
      ordinal={Number(scope.ordinal)}
    />
  );
}
