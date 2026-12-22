import type { Metadata } from "next";
import { ScansScreen } from "#m4/scans";

export const metadata: Metadata = { title: "Security scans" };

export default async function SecurityScansPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const scope = await params;
  return <ScansScreen orgSlug={scope.orgSlug} projectId={scope.projectId} />;
}
