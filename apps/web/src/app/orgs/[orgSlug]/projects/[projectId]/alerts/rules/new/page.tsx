import type { ProjectId } from "@chainops/contracts";
import { CreateAlertRuleScreen } from "#m3/rules";
export default async function CreateRulePage({
  params,
}: {
  params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  return <CreateAlertRuleScreen orgSlug={orgSlug} projectId={projectId as ProjectId} />;
}
