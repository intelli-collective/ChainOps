import type { Metadata } from "next";
import { AddEventScreen } from "#m3/rules";

export const metadata: Metadata = { title: "Add events" };
export default async function AddWatcherEventPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; watcherId: string }>;
}) {
  return <AddEventScreen {...await params} />;
}
