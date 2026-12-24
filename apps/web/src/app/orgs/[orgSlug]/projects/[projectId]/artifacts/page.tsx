import type { Metadata } from "next";
import { ProjectArtifactsScreen } from "#m1/artifacts";

export const metadata: Metadata = { title: "Artifacts" };

export default async function BuildArtifactsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <ProjectArtifactsScreen orgSlug={orgSlug} projectId={projectId} />;
}
