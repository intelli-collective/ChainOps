import { EventsScreen } from "../../../../../../../features/m3-monitoring";
export default async function EventsPage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <EventsScreen {...await params} />;
}
