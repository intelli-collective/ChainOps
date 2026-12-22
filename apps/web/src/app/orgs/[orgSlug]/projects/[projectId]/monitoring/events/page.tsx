import type { Metadata } from "next";
import { EventsScreen } from "../../../../../../../features/m3-monitoring";

export const metadata: Metadata = { title: "Events" };
export default async function EventsPage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <EventsScreen {...await params} />;
}
