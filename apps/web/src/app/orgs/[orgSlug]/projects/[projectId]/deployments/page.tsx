import type { Metadata } from "next";
import { DeploymentsListScreen } from "#m2/deployments";

export const metadata: Metadata = { title: "Deployments" };

export default async function DeploymentsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <DeploymentsListScreen orgSlug={orgSlug} projectId={projectId} />;
}
