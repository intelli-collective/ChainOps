import type { paths } from "@chainops/api-client";
import { links, type ProjectId } from "@chainops/contracts";
import { mapProblemFields } from "../../../components/forms/problem-fields";

export type Rule =
  paths["/api/v1/projects/{projectId}/alert-rules"]["get"]["responses"][200]["content"]["application/json"]["items"][number];
export type Target =
  paths["/api/v1/projects/{projectId}/alert-rules/targets"]["get"]["responses"][200]["content"]["application/json"]["items"][number];
export type RuleDetail =
  paths["/api/v1/projects/{projectId}/alert-rules/{ruleId}"]["get"]["responses"][200]["content"]["application/json"];
/** Feature-local hrefs under the shared rules link; no shared link contract change. */
export const ruleHref = (orgSlug: string, projectId: ProjectId, ruleId: string) =>
  `${links.alertRules(orgSlug, projectId)}/${encodeURIComponent(ruleId)}`;
export const editRuleHref = (orgSlug: string, projectId: ProjectId, ruleId: string) =>
  `${ruleHref(orgSlug, projectId, ruleId)}/edit`;
export const similarRuleHref = (orgSlug: string, projectId: ProjectId, ruleId: string) =>
  `${links.createAlertRule(orgSlug, projectId)}?from=${encodeURIComponent(ruleId)}`;
export const ruleFields = [
  "name",
  "description",
  "type",
  "severity",
  "registryEntryId",
  "eventSignature",
  "threshold",
  "windowMinutes",
  "enabled",
  "recipientEmails",
  "expectedVersion",
] as const;
export type RuleField = (typeof ruleFields)[number];
export function ruleErrors(problem: unknown) {
  if (typeof problem !== "object" || !problem) return mapProblemFields(problem, ruleFields);
  const input = problem as Record<string, unknown>;
  const errors = Array.isArray(input["errors"])
    ? input["errors"].map((error: unknown) => {
        if (typeof error !== "object" || !error) return error;
        const field = error as Record<string, unknown>;
        return {
          ...field,
          path:
            typeof field["path"] === "string" && field["path"].startsWith("recipientEmails.")
              ? "recipientEmails"
              : field["path"],
        };
      })
    : input["errors"];
  return mapProblemFields(
    {
      ...input,
      errors,
      code:
        input["code"] === "M3_RULE_INVALID" || input["code"] === "M3_RULE_RECIPIENT_NOT_MEMBER"
          ? "PLATFORM_VALIDATION_FAILED"
          : input["code"],
    },
    ruleFields,
  );
}
export function filterRules(rows: readonly Rule[], search: string, status: string) {
  const query = search.trim().toLowerCase();
  return rows.filter(
    (row) =>
      (status === "all" || row.enabled === (status === "enabled")) &&
      [row.name, row.contractName, row.eventSignature ?? ""].some((value) =>
        value.toLowerCase().includes(query),
      ),
  );
}
