import { IntegrationsScreen } from "#m1/github";

export default async function IntegrationsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return <IntegrationsScreen orgSlug={orgSlug} />;
}
