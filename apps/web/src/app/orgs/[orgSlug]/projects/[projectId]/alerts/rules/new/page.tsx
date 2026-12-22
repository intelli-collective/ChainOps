import type { Metadata } from "next";
import type { ProjectId } from "@chainops/contracts";
import { CreateAlertRuleScreen } from "#m3/rules";

export const metadata: Metadata = { title: "New alert rule" };
export default async function CreateRulePage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string; projectId: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { orgSlug, projectId } = await params;
  const { from } = await searchParams;
  // "Create similar" opens this form prefilled from an existing rule.
  const ruleId = typeof from === "string" && from ? from : undefined;
  return (
    <CreateAlertRuleScreen
      orgSlug={orgSlug}
      projectId={projectId as ProjectId}
      {...(ruleId ? { ruleId, mode: "similar" as const } : {})}
    />
  );
}
