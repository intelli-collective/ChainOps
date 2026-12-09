import { eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { expectPgError, missingId } from "../../../../../test/support/db/evidence-constraints.js";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import { fx } from "../../../../../test/support/fixtures/index.js";
import { seedGovernanceRuns } from "../../../../../test/support/m1/governance-runs.js";
import type { Tx } from "../../../../platform/db/database.service.js";
import { policyRulesSchema } from "../../domain/policy-rules.schema.js";
import { policyEvaluations } from "./policy-evaluations.table.js";
import { policyVersions } from "./policy-versions.table.js";
import { securityScans } from "./security-scans.table.js";

const rules = {
  schemaVersion: 1,
  blockOnSeverities: ["high"],
  reviewOnSeverities: ["medium"],
  extraRules: [],
};
const defaultVersion = {
  version: 1,
  rules: policyRulesSchema.parse(rules),
  reevaluatePendingRequested: false,
  createdByUserId: fx.user.pm.id,
};
const missing = sql`${missingId}`;
const nullValue = sql`NULL`;
const json = (value: unknown) => sql`${JSON.stringify(value)}::jsonb`;

it("[AC-M4.3.F01-01] enforces policy version scope, required fields and restrictive references", () =>
  withRollbackTx(async (tx) => {
    const { first, other } = await seedGovernanceRuns(tx);
    const values = { ...defaultVersion, projectId: first.projectId };
    const saved = await tx
      .insert(policyVersions)
      .values([values, { ...values, projectId: other.projectId }])
      .returning();
    expect(saved).toMatchObject([
      {
        projectId: first.projectId,
        version: 1,
        requireHumanApproval: true,
      },
      { projectId: other.projectId, version: 1 },
    ]);
    expect(saved[0]?.createdAt).toBeInstanceOf(Date);
    await expectPgError(
      tx,
      (sp) => sp.insert(policyVersions).values(values),
      "23505",
      "policy_versions_project_id_version_key",
    );
    await expectPgError(
      tx,
      (sp) => sp.insert(policyVersions).values({ ...values, version: 0 }),
      "23514",
      "policy_versions_version_check",
    );
    for (const field of [
      "projectId",
      "version",
      "rules",
      "requireHumanApproval",
      "reevaluatePendingRequested",
      "createdByUserId",
      "createdAt",
    ] as const) {
      await expectPgError(
        tx,
        (sp) => sp.insert(policyVersions).values({ ...values, version: 2, [field]: nullValue }),
        "23502",
      );
    }
    for (const [field, name] of [
      ["projectId", "policy_versions_project_id_fkey"],
      ["createdByUserId", "policy_versions_created_by_user_id_fkey"],
    ] as const) {
      await expectPgError(
        tx,
        (sp) => sp.insert(policyVersions).values({ ...values, version: 2, [field]: missing }),
        "23503",
        name,
      );
    }
  }));

it("[T-M4-005] applies the same v1 rule grammar in PostgreSQL and M4", () =>
  withRollbackTx(async (tx) => {
    const { first } = await seedGovernanceRuns(tx);
    const values = { ...defaultVersion, projectId: first.projectId };
    const allowed = {
      ...rules,
      blockOnSeverities: ["high", "medium"],
      reviewOnSeverities: ["medium"],
    };
    expect(policyRulesSchema.safeParse(allowed).success).toBe(true);
    await tx.insert(policyVersions).values({ ...values, rules: json(allowed) });
    for (const rejected of [
      null,
      [],
      { schemaVersion: 1 },
      { ...rules, schemaVersion: 2 },
      { ...rules, schemaVersion: "1" },
      { ...rules, requireHumanApproval: true },
      { ...rules, blockOnSeverities: "high" },
      { ...rules, blockOnSeverities: [["high"]] },
      { ...rules, blockOnSeverities: ["critical"] },
      { ...rules, blockOnSeverities: ["high", "high"] },
      { ...rules, reviewOnSeverities: ["Medium"] },
      { ...rules, reviewOnSeverities: ["medium", "medium"] },
      { ...rules, extraRules: [{}] },
    ]) {
      expect(policyRulesSchema.safeParse(rejected).success).toBe(false);
      await expectPgError(
        tx,
        (sp) => sp.insert(policyVersions).values({ ...values, version: 2, rules: json(rejected) }),
        "23514",
        "policy_versions_rules_check",
      );
    }
  }));

it("[AC-M4.3.F01-02] stores exact evaluations and defends stage uniqueness and predecessor scope", () =>
  withRollbackTx(async (tx) => {
    const { first, next, other } = await seedGovernanceRuns(tx);
    const [policy, otherPolicy] = await tx
      .insert(policyVersions)
      .values([
        { ...defaultVersion, projectId: first.projectId },
        { ...defaultVersion, projectId: other.projectId },
      ])
      .returning();
    const [scan] = await tx.insert(securityScans).values(first).returning();
    if (!policy || !otherPolicy || !scan) throw new Error("Expected evaluation fixtures");
    const values = {
      runId: first.runId,
      projectId: first.projectId,
      policyVersionId: policy.id,
      scanId: scan.id,
      decision: "allowed",
      reasons: [],
      trigger: "stage",
    } as const;
    const [stage] = await tx.insert(policyEvaluations).values(values).returning();
    if (!stage) throw new Error("Expected stage evaluation");
    expect(stage).toMatchObject({
      ...values,
      supersedesEvaluationId: null,
    });
    expect(stage.evaluatedAt).toBeInstanceOf(Date);
    const reevaluation = {
      ...values,
      scanId: null,
      decision: "review_required",
      reasons: ["medium finding"],
      trigger: "reevaluation",
      supersedesEvaluationId: stage.id,
    } as const;
    const [reviewed] = await tx.insert(policyEvaluations).values(reevaluation).returning();
    if (!reviewed) throw new Error("Expected reevaluation");
    expect(reviewed).toMatchObject(reevaluation);
    await tx
      .insert(policyEvaluations)
      .values({ ...reevaluation, decision: "blocked", supersedesEvaluationId: reviewed.id });
    expect(
      await tx.select().from(policyEvaluations).where(eq(policyEvaluations.runId, first.runId)),
    ).toHaveLength(3);
    await expectPgError(
      tx,
      (sp) => sp.insert(policyEvaluations).values(values),
      "23505",
      "policy_evaluations_stage_run_id_key",
    );

    for (const field of [
      "runId",
      "projectId",
      "policyVersionId",
      "decision",
      "reasons",
      "trigger",
      "evaluatedAt",
    ] as const) {
      await expectPgError(
        tx,
        (sp) =>
          sp.insert(policyEvaluations).values({ ...values, runId: next.runId, [field]: nullValue }),
        "23502",
      );
    }
    const invalid = [
      [{ decision: sql`'approve'` }, "23514", "policy_evaluations_decision_check"],
      [{ trigger: sql`'manual'` }, "23514", "policy_evaluations_trigger_check"],
      [{ reasons: json([1]) }, "23514", "policy_evaluations_reasons_check"],
      [{ reasons: json({}) }, "23514", "policy_evaluations_reasons_check"],
      [{ supersedesEvaluationId: stage.id }, "23514", "policy_evaluations_supersession_check"],
      [{ trigger: "reevaluation" }, "23514", "policy_evaluations_supersession_check"],
      [
        { trigger: "reevaluation", id: stage.id, supersedesEvaluationId: stage.id },
        "23514",
        "policy_evaluations_supersession_check",
      ],
      [{ runId: missing }, "23503", "policy_evaluations_run_id_fkey"],
      [
        { policyVersionId: missing },
        "23503",
        "policy_evaluations_project_id_policy_version_id_fkey",
      ],
      [
        { policyVersionId: otherPolicy.id },
        "23503",
        "policy_evaluations_project_id_policy_version_id_fkey",
      ],
      [{ scanId: missing }, "23503", "policy_evaluations_scan_id_security_scans_id_fk"],
      [
        { trigger: "reevaluation", supersedesEvaluationId: missing },
        "23503",
        "policy_evaluations_project_run_supersedes_fkey",
      ],
      [
        { ...reevaluation, runId: next.runId },
        "23503",
        "policy_evaluations_project_run_supersedes_fkey",
      ],
      [
        {
          ...reevaluation,
          runId: other.runId,
          projectId: other.projectId,
          policyVersionId: otherPolicy.id,
        },
        "23503",
        "policy_evaluations_project_run_supersedes_fkey",
      ],
    ] as const;
    for (const [overrides, code, name] of invalid) {
      await expectPgError(
        tx,
        (sp) =>
          sp.insert(policyEvaluations).values({
            ...values,
            runId: next.runId,
            ...overrides,
          }),
        code,
        name,
      );
    }
    // The project-scoped policy FK also rejects a missing project. Check the redundant
    // provider FK directly in the catalogue, where neither FK can mask the other.
    const projectFk = await tx.execute<{ provider: string; action: string }>(sql`
      SELECT confrelid::regclass::text AS provider, confdeltype AS action FROM pg_constraint
      WHERE conrelid = 'governance.policy_evaluations'::regclass
        AND conname = 'policy_evaluations_project_id_fkey'
    `);
    expect(projectFk.rows).toEqual([{ provider: "platform.projects", action: "r" }]);
  }));

async function expectInsertOnly(tx: Tx, table: "policy_versions" | "policy_evaluations") {
  const relation = sql.identifier(table);
  const privileges = await tx.execute(sql`
    SELECT current_user AS role, pg_get_userbyid(c.relowner) AS owner,
      pg_has_role(current_user, c.relowner, 'MEMBER') AS owner_member,
      has_table_privilege(c.oid, 'SELECT') AS can_select,
      has_table_privilege(c.oid, 'INSERT') AS can_insert,
      has_table_privilege(c.oid, 'UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') AS other_grants
    FROM pg_class c WHERE c.oid = ${`governance.${table}`}::regclass
  `);
  expect(privileges.rows).toEqual([
    {
      role: "chainops_app",
      owner: "chainops_migrator",
      owner_member: false,
      can_select: true,
      can_insert: true,
      other_grants: false,
    },
  ]);
  for (const statement of [
    sql`UPDATE governance.${relation} SET id = id`,
    sql`DELETE FROM governance.${relation}`,
    sql`TRUNCATE governance.${relation}`,
    sql`ALTER TABLE governance.${relation} ADD COLUMN unexpected text`,
  ]) {
    await expectPgError(tx, (sp) => sp.execute(statement), "42501");
  }
}

it("[T-M4-005] restricts the app role to SELECT and INSERT on both evidence tables", () =>
  withRollbackTx(async (tx) => {
    await expectInsertOnly(tx, "policy_versions");
    await expectInsertOnly(tx, "policy_evaluations");
  }));
