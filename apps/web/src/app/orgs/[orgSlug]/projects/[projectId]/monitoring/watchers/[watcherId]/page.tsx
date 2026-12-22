import type { Metadata } from "next";
import { WatcherScreen } from "../../../../../../../../features/m3-monitoring";

export const metadata: Metadata = { title: "Watcher" };
export default async function WatcherPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; watcherId: string }>;
}) {
  return <WatcherScreen {...await params} />;
}
