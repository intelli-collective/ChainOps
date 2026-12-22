import type { Metadata } from "next";
import { DeploymentDetailScreen } from "#m2/deployments";

export const metadata: Metadata = { title: "Deployment" };

export default async function DeploymentPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; deploymentId: string }>;
}) {
  const { orgSlug, projectId, deploymentId } = await params;
  return (
    <DeploymentDetailScreen orgSlug={orgSlug} projectId={projectId} deploymentId={deploymentId} />
  );
}
