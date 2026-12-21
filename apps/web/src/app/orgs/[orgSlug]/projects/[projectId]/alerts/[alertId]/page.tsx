import { AlertScreen } from "../../../../../../../features/m3-monitoring";
export default async function AlertPage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string; alertId: string }>;
}) {
  return <AlertScreen {...await params} />;
}
