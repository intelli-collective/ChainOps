import type { Metadata } from "next";
import { EditEnvironmentScreen } from "#m1/environments";

export const metadata: Metadata = { title: "Edit environment" };

export default async function EditEnvironmentPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: string; environmentId: string }>;
}) {
  const { orgSlug, projectId, environmentId } = await params;
  return (
    <EditEnvironmentScreen orgSlug={orgSlug} projectId={projectId} environmentId={environmentId} />
  );
}
