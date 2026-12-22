import { OverviewScreen } from "../../../../../../features/m3-monitoring";
export default async function MonitoringPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <OverviewScreen {...await params} />;
}
