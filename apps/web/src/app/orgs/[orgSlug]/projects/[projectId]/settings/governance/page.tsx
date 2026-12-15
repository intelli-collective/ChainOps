import { GovernanceScreen } from "#m5/governance";

export default async function SettingsGovernancePage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <GovernanceScreen orgSlug={orgSlug} projectId={projectId} />;
}
