import { FINDING_CONFIDENCE_VALUES, FINDING_SEVERITY_VALUES } from "@chainops/contracts";
import { eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import { fx } from "../../../../../test/support/fixtures/index.js";
import { seedGovernanceRuns } from "../../../../../test/support/m1/governance-runs.js";
import {
  expectEvidencePrivileges,
  expectPgError,
  missingId,
} from "../../../../../test/support/db/evidence-constraints.js";
import { findings } from "./findings.table.js";

function findingFor(run: Awaited<ReturnType<typeof seedGovernanceRuns>>["first"]) {
  return {
    projectId: run.projectId,
    firstSeenRunId: run.runId,
    lastSeenRunId: run.runId,
    identityHash: "escrow-reentrancy-fixture",
    detector: "reentrancy-eth",
    severity: "high",
    confidence: "medium",
    title: "Escrow reentrancy",
    file: "contracts/Escrow.sol",
    line: 42,
    contract: "Escrow",
    presence: "new",
  } as const;
}

it("[AC-M4.1.F02-01] stores normalized fields and scopes the identity key to the project", () =>
  withRollbackTx(async (tx) => {
    const { first, other } = await seedGovernanceRuns(tx);
    const finding = findingFor(first);
    const [saved] = await tx.insert(findings).values(finding).returning();
    expect(saved).toMatchObject({
      ...finding,
      fixedInRunId: null,
      acknowledgedAt: null,
      acknowledgedByUserId: null,
      acknowledgementNote: null,
    });
    await expectPgError(
      tx,
      (sp) => sp.insert(findings).values(finding),
      "23505",
      "findings_project_id_identity_hash_key",
    );
    const [otherFinding] = await tx.insert(findings).values(findingFor(other)).returning();
    expect(otherFinding).toMatchObject({
      projectId: other.projectId,
      identityHash: finding.identityHash,
    });

    const accepted = await tx
      .insert(findings)
      .values(
        FINDING_SEVERITY_VALUES.map((severity, i) => ({
          ...finding,
          severity,
          identityHash: severity,
          confidence: FINDING_CONFIDENCE_VALUES[i % FINDING_CONFIDENCE_VALUES.length]!,
        })),
      )
      .returning({ severity: findings.severity, confidence: findings.confidence });
    expect(new Set(accepted.map(({ severity }) => severity))).toEqual(
      new Set(FINDING_SEVERITY_VALUES),
    );
    expect(new Set(accepted.map(({ confidence }) => confidence))).toEqual(
      new Set(FINDING_CONFIDENCE_VALUES),
    );
  }));

it("[R161-02] requires nonblank finding identity and evidence text", () =>
  withRollbackTx(async (tx) => {
    const { first } = await seedGovernanceRuns(tx);
    const input = findingFor(first);
    for (const [field, constraint] of [
      ["identityHash", "findings_identity_hash_check"],
      ["detector", "findings_detector_check"],
      ["title", "findings_title_check"],
      ["file", "findings_file_check"],
      ["contract", "findings_contract_check"],
    ] as const) {
      for (const blank of ["", " ", "\t\r\n\v\f", "\u0085\u00a0\u2003\u3000"]) {
        await expectPgError(
          tx,
          (sp) => sp.insert(findings).values({ ...input, [field]: blank }),
          "23514",
          constraint,
        );
      }
    }
    const evidence = { ...input, title: "\u00a0Escrow reentrancy\t" };
    const [saved] = await tx.insert(findings).values(evidence).returning();
    expect(saved).toMatchObject(evidence);
  }));

it("[SM-5] preserves first-seen identity through valid updates, fix, and reappearance", () =>
  withRollbackTx(async (tx) => {
    const { first, next, other, fix, reappearance } = await seedGovernanceRuns(tx);
    const finding = findingFor(first);
    const [saved] = await tx.insert(findings).values(finding).returning();
    if (!saved) throw new Error("Expected a finding");
    const where = eq(findings.id, saved.id);
    for (const change of [
      { id: sql`uuidv7()` },
      { projectId: other.projectId },
      { identityHash: "another" },
      { firstSeenRunId: next.runId },
      { createdAt: sql`now() - interval '1 second'` },
    ]) {
      await expectPgError(
        tx,
        (sp) => sp.update(findings).set(change).where(where),
        "23514",
        "findings_binding_immutable",
      );
    }
    const reconciledMetadata = {
      detector: "reentrancy-observed",
      contract: "EscrowV2",
      file: "contracts/EscrowV2.sol",
      line: 43,
    };
    const [acknowledged] = await tx
      .update(findings)
      .set({
        presence: "still_present",
        lastSeenRunId: next.runId,
        ...reconciledMetadata,
        acknowledgedAt: sql`now()`,
        acknowledgedByUserId: fx.user.pm.id,
        updatedAt: sql`now()`,
      })
      .where(where)
      .returning();
    expect(acknowledged).toMatchObject({
      presence: "still_present",
      lastSeenRunId: next.runId,
      ...reconciledMetadata,
      identityHash: finding.identityHash,
      acknowledgedByUserId: fx.user.pm.id,
      acknowledgementNote: null,
    });
    await tx.update(findings).set({ acknowledgementNote: "Accepted for the fixture" }).where(where);
    const [fixed] = await tx
      .update(findings)
      .set({
        presence: "fixed",
        fixedInRunId: fix.runId,
        acknowledgedAt: null,
        acknowledgedByUserId: null,
        acknowledgementNote: null,
      })
      .where(where)
      .returning();
    expect(fixed).toMatchObject({
      presence: "fixed",
      fixedInRunId: fix.runId,
      acknowledgedAt: null,
      acknowledgedByUserId: null,
      acknowledgementNote: null,
    });
    const [reappeared] = await tx
      .update(findings)
      .set({
        presence: "new",
        fixedInRunId: null,
        lastSeenRunId: reappearance.runId,
      })
      .where(where)
      .returning();
    expect(reappeared).toMatchObject({
      id: saved.id,
      identityHash: finding.identityHash,
      firstSeenRunId: first.runId,
      lastSeenRunId: reappearance.runId,
      presence: "new",
      fixedInRunId: null,
    });
  }));

it("[T-23] checks row shape and every finding reference independently", () =>
  withRollbackTx(async (tx) => {
    const { first, next } = await seedGovernanceRuns(tx);
    const finding = findingFor(first);
    const missing = sql`${missingId}`;
    for (const [constraint, values] of [
      ["project_id_fkey", { projectId: missing }],
      ["first_seen_run_id_fkey", { firstSeenRunId: missing }],
      ["last_seen_run_id_fkey", { lastSeenRunId: missing }],
      ["fixed_in_run_id_fkey", { presence: "fixed", fixedInRunId: missing }],
      [
        "acknowledged_by_user_id_fkey",
        { acknowledgedAt: sql`now()`, acknowledgedByUserId: missing },
      ],
      ["severity_check", { severity: sql`'critical'` }],
      ["confidence_check", { confidence: sql`'certain'` }],
      ["presence_check", { presence: sql`'acknowledged'` }],
      ["line_check", { line: 0 }],
      ["presence_fixed_in_run_id_check", { presence: "fixed" }],
      ["presence_fixed_in_run_id_check", { fixedInRunId: next.runId }],
      ["acknowledgement_check", { acknowledgementNote: "Note alone" }],
      ["acknowledgement_check", { acknowledgedAt: sql`now()` }],
      ["acknowledgement_check", { acknowledgedByUserId: fx.user.pm.id }],
      [
        "acknowledgement_check",
        {
          presence: "fixed",
          fixedInRunId: next.runId,
          acknowledgedAt: sql`now()`,
          acknowledgedByUserId: fx.user.pm.id,
        },
      ],
    ] as const) {
      await expectPgError(
        tx,
        (sp) => sp.insert(findings).values({ ...finding, ...values }),
        constraint.endsWith("_fkey") ? "23503" : "23514",
        `findings_${constraint}`,
      );
    }
  }));

it("[DB-14] installs all seven restrictive foreign keys to provider primary keys", () =>
  withRollbackTx(async (tx) => {
    const { rows } = await tx.execute<{ name: string; definition: string }>(sql`
      SELECT conname AS name, pg_get_constraintdef(oid) AS definition
      FROM pg_constraint
      WHERE contype = 'f' AND convalidated
        AND conrelid IN ('governance.findings'::regclass, 'governance.security_scans'::regclass)
    `);
    const expected = [
      ["findings", "acknowledged_by_user_id", "platform.users"],
      ["findings", "first_seen_run_id", "pipeline.pipeline_runs"],
      ["findings", "fixed_in_run_id", "pipeline.pipeline_runs"],
      ["findings", "last_seen_run_id", "pipeline.pipeline_runs"],
      ["findings", "project_id", "platform.projects"],
      ["security_scans", "project_id", "platform.projects"],
      ["security_scans", "run_id", "pipeline.pipeline_runs"],
    ];
    expect(Object.fromEntries(rows.map(({ name, definition }) => [name, definition]))).toEqual(
      Object.fromEntries(
        expected.map(([table, column, provider]) => [
          `${table}_${column}_fkey`,
          `FOREIGN KEY (${column}) REFERENCES ${provider}(id) ON DELETE RESTRICT`,
        ]),
      ),
    );
  }));

it("[DB-37] permits finding writes and bars app-role deletion and DDL", () =>
  withRollbackTx((tx) => expectEvidencePrivileges(tx, "findings")));
