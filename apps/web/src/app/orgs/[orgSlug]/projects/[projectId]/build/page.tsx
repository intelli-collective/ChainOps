import { RunsScreen } from "../../../../../../features/m1-pipeline";

export default async function BuildCiPipelinePage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <RunsScreen {...await params} />;
}
