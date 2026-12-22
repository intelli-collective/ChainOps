import type { Metadata } from "next";
import type { ProjectId } from "@chainops/contracts";
import { AlertRuleScreen } from "#m3/rules";

export const metadata: Metadata = { title: "Alert rule" };
export default async function RulePage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string; ruleId: string }>;
}) {
  const { orgSlug, projectId, ruleId } = await params;
  return <AlertRuleScreen orgSlug={orgSlug} projectId={projectId as ProjectId} ruleId={ruleId} />;
}
