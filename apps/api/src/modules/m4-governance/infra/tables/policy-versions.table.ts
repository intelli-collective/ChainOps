// Shared-Tables T-24. Provider foreign keys and app grants are declared in the custom migration.
import {
  FINDING_SEVERITY_VALUES,
  type PolicyVersionId,
  type ProjectId,
  type UserId,
} from "@chainops/contracts";
import { sql, type SQL } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  jsonb,
  pgSchema,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { PolicyRules } from "../../domain/policy-rules.schema.js";
import { codeList } from "./code-list.js";

const governance = pgSchema("governance");
const ruleKeys = sql`ARRAY[${codeList(["schemaVersion", "blockOnSeverities", "reviewOnSeverities", "extraRules"])}]`;

function validSeverityList(list: SQL): SQL {
  // In a JSON array, ? only matches string elements. Its sum counts each allowed value once,
  // so equality with the length rejects both unknown elements and duplicate entries.
  const distinctAllowed = sql.join(
    FINDING_SEVERITY_VALUES.map(
      (severity) => sql`CASE WHEN ${list} ? ${sql`${severity}`.inlineParams()} THEN 1 ELSE 0 END`,
    ),
    sql` + `,
  );
  return sql`CASE WHEN jsonb_typeof(${list}) = 'array'
    THEN jsonb_array_length(${list}) = ${distinctAllowed}
    ELSE false END`;
}

export const policyVersions = governance.table(
  "policy_versions",
  {
    id: uuid()
      .$type<PolicyVersionId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    projectId: uuid().$type<ProjectId>().notNull(),
    version: integer().notNull(),
    rules: jsonb().$type<PolicyRules>().notNull(),
    requireHumanApproval: boolean().notNull().default(true),
    reevaluatePendingRequested: boolean().notNull(),
    createdByUserId: uuid().$type<UserId>().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("policy_versions_project_id_version_key").on(table.projectId, table.version),
    unique("policy_versions_project_id_id_key").on(table.projectId, table.id),
    check("policy_versions_version_check", sql`${table.version} > 0`),
    check(
      "policy_versions_rules_check",
      sql`CASE WHEN jsonb_typeof(${table.rules}) = 'object' THEN
        ${table.rules} ?& ${ruleKeys}
        AND ${table.rules} - ${ruleKeys} = '{}'::jsonb
        AND ${table.rules} -> 'schemaVersion' = '1'::jsonb
        AND ${validSeverityList(sql`(${table.rules} -> 'blockOnSeverities')`)}
        AND ${validSeverityList(sql`(${table.rules} -> 'reviewOnSeverities')`)}
        AND ${table.rules} -> 'extraRules' = '[]'::jsonb
        ELSE false END`,
    ),
  ],
);
