import type { Metadata } from "next";
import { EventScreen } from "../../../../../../../../features/m3-monitoring";

export const metadata: Metadata = { title: "Event" };
export default async function EventPage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string; eventId: string }>;
}) {
  return <EventScreen {...await params} />;
}
