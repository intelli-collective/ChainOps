import type { Metadata } from "next";
import { ArtifactScreen } from "#m1/artifacts";

export const metadata: Metadata = { title: "Artifact" };

export default async function ArtifactPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; artifactId: string }>;
}) {
  const { orgSlug, projectId, artifactId } = await params;
  return <ArtifactScreen orgSlug={orgSlug} projectId={projectId} artifactId={artifactId} />;
}
