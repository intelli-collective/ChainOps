import { AddEventScreen } from "#m3/rules";
export default async function AddWatcherEventPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; watcherId: string }>;
}) {
  return <AddEventScreen {...await params} />;
}
