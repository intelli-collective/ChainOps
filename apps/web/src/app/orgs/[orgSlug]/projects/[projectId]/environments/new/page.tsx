import type { Metadata } from "next";
import { AddEnvironmentScreen } from "#m1/environments";

export const metadata: Metadata = { title: "New environment" };

export default async function AddEnvironmentPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <AddEnvironmentScreen orgSlug={orgSlug} projectId={projectId} />;
}
