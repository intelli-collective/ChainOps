import type { Metadata } from "next";
import type { ProjectId } from "@chainops/contracts";
import { RegistryListScreen } from "#m2/registry";

export const metadata: Metadata = { title: "Contract registry" };

export default async function ContractRegistryPage({
  params,
}: {
  readonly params: Promise<{ orgSlug: string; projectId: ProjectId }>;
}) {
  const { orgSlug, projectId } = await params;
  return <RegistryListScreen orgSlug={orgSlug} projectId={projectId} />;
}
