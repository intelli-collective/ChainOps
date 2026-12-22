import type { Metadata } from "next";
import { RunScreen } from "../../../../../../../../features/m1-pipeline";

export const metadata: Metadata = { title: "Run" };

export default async function RunPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; runNumber: string }>;
}) {
  const scope = await params;
  return (
    <RunScreen
      orgSlug={scope.orgSlug}
      projectId={scope.projectId}
      runNumber={Number(scope.runNumber)}
    />
  );
}
