import type { Metadata } from "next";
import type { ProjectId, RegistryEntryId } from "@chainops/contracts";
import { RegistryEntryScreen } from "#m2/registry";

export const metadata: Metadata = { title: "Registry entry" };

export default async function RegistryEntryPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: ProjectId; entryId: RegistryEntryId }>;
}) {
  const { orgSlug, projectId, entryId } = await params;
  return <RegistryEntryScreen orgSlug={orgSlug} projectId={projectId} entryId={entryId} />;
}
