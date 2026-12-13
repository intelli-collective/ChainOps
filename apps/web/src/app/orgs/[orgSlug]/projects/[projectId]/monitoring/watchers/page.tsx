import { WatchersScreen } from "../../../../../../../features/m3-monitoring";

export default async function WatchersPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <WatchersScreen {...await params} />;
}
