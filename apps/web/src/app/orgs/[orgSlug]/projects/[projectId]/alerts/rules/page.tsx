import type { Metadata } from "next";
import type { ProjectId } from "@chainops/contracts";
import { AlertRulesScreen } from "#m3/rules";

export const metadata: Metadata = { title: "Alert rules" };
export default async function RulesPage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <AlertRulesScreen orgSlug={orgSlug} projectId={projectId as ProjectId} />;
}
