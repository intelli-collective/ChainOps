import type { Metadata } from "next";
import { ScanDetailScreen } from "#m4/scan-detail";

export const metadata: Metadata = { title: "Scan" };

export default async function SecurityScanPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; scanId: string }>;
}) {
  const scope = await params;
  return (
    <ScanDetailScreen orgSlug={scope.orgSlug} projectId={scope.projectId} scanId={scope.scanId} />
  );
}
