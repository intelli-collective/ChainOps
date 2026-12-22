import type { Metadata } from "next";
import { WatchersScreen } from "../../../../../../../features/m3-monitoring";

export const metadata: Metadata = { title: "Watchers" };

export default async function WatchersPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  return <WatchersScreen {...await params} />;
}
