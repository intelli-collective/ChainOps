import type { Metadata } from "next";
import { DashboardScreen } from "#m5/dashboard";

export const metadata: Metadata = { title: "Overview" };

export default async function DashboardPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <DashboardScreen orgSlug={orgSlug} projectId={projectId} />;
}
