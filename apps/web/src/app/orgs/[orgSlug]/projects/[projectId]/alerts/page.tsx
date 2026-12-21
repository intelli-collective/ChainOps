import { AlertsScreen } from "../../../../../../features/m3-monitoring";
export default async function AlertsPage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <AlertsScreen {...await params} />;
}
