import type { Metadata } from "next";
import { RunsScreen } from "../../../../../../features/m1-pipeline";

export const metadata: Metadata = { title: "Build" };

export default async function BuildCiPipelinePage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <RunsScreen {...await params} />;
}
