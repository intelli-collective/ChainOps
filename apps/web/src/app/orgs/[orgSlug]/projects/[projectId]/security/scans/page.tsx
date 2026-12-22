import { ScansScreen } from "#m4/scans";

export default async function SecurityScansPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const scope = await params;
  return <ScansScreen orgSlug={scope.orgSlug} projectId={scope.projectId} />;
}
