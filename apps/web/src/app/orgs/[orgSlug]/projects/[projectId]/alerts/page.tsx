import type { Metadata } from "next";
import { AlertsScreen } from "../../../../../../features/m3-monitoring";

export const metadata: Metadata = { title: "Alerts" };
export default async function AlertsPage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <AlertsScreen {...await params} />;
}
