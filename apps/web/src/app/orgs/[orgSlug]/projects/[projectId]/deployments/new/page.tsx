import type { Metadata } from "next";
import type { ProjectId } from "@chainops/contracts";
import { DeployWizard } from "#m2/wizard";

export const metadata: Metadata = { title: "New deployment" };

export default async function NewDeploymentPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <DeployWizard orgSlug={orgSlug} projectId={projectId as ProjectId} />;
}
