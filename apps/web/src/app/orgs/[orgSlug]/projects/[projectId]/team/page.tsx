import type { Metadata } from "next";
import { TeamScreen } from "#m5/team";

export const metadata: Metadata = { title: "Team" };

export default async function TeamInfoPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <TeamScreen orgSlug={orgSlug} projectId={projectId} />;
}
