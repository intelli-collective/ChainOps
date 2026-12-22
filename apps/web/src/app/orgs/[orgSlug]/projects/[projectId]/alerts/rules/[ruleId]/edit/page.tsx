import type { Metadata } from "next";
import type { ProjectId } from "@chainops/contracts";
import { CreateAlertRuleScreen } from "#m3/rules";

export const metadata: Metadata = { title: "Edit alert rule" };
export default async function EditRulePage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string; ruleId: string }>;
}) {
  const { orgSlug, projectId, ruleId } = await params;
  return (
    <CreateAlertRuleScreen
      orgSlug={orgSlug}
      projectId={projectId as ProjectId}
      ruleId={ruleId}
      mode="edit"
    />
  );
}
