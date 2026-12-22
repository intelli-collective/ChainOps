import type { Metadata } from "next";
import { AlertScreen } from "../../../../../../../features/m3-monitoring";

export const metadata: Metadata = { title: "Alert" };
export default async function AlertPage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string; alertId: string }>;
}) {
  return <AlertScreen {...await params} />;
}
