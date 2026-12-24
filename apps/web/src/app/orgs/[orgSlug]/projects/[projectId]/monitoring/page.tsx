import type { Metadata } from "next";
import { OverviewScreen } from "../../../../../../features/m3-monitoring";

export const metadata: Metadata = { title: "Monitoring" };

export default async function MonitoringPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <OverviewScreen {...await params} />;
}
