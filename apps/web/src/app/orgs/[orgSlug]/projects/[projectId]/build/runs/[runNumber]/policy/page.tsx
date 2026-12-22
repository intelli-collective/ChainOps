import type { Metadata } from "next";
import { RunPolicyScreen } from "#m4/policy";

export const metadata: Metadata = { title: "Policy result" };

export default async function RunPolicyPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; runNumber: string }>;
}) {
  const scope = await params;
  return (
    <RunPolicyScreen
      orgSlug={scope.orgSlug}
      projectId={scope.projectId}
      runNumber={Number(scope.runNumber)}
    />
  );
}
