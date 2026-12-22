import type { Metadata } from "next";
import { RunFindingsScreen } from "#m4/findings";

export const metadata: Metadata = { title: "Findings" };

export default async function RunFindingsPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; runNumber: string }>;
}) {
  const scope = await params;
  return (
    <RunFindingsScreen
      orgSlug={scope.orgSlug}
      projectId={scope.projectId}
      runNumber={Number(scope.runNumber)}
    />
  );
}
