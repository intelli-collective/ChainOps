import type { Metadata } from "next";
import { IntegrationsScreen } from "#m1/github";

export const metadata: Metadata = { title: "Integrations" };

export default async function IntegrationsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return <IntegrationsScreen orgSlug={orgSlug} />;
}
