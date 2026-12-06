// Job re-checks (`forJob`, ADR-020 rule 6; catalogue §5; #143): each of the 20 system actions is
// allowed only for its listed component, and a repeated call gives the same answer (TST-08).
// Real PostgreSQL (TST-04); the shared fixtures are seeded in a rolled-back transaction.
import type { CorrelationId, JobEnvelope, m5, SystemComponent } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { realPermissions, seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { NonRetryableJobError } from "../../../platform/errors/platform.error.js";
import { SYSTEM_ACTION_RULES } from "../domain/permissions.matrix.js";

const org = fx.org.chainOpsTeam;
const project = fx.project.chainVault;
const correlationId = "019ae000-0000-7000-8000-000000000c41" as CorrelationId;

const envelope = (component: SystemComponent): JobEnvelope => ({
  v: 1,
  correlationId,
  actor: { kind: "system", component },
  orgId: org.id,
  projectId: project.id,
});

const rules = Object.entries(SYSTEM_ACTION_RULES) as Array<
  [m5.SystemAction, (typeof SYSTEM_ACTION_RULES)[m5.SystemAction]]
>;
const allComponents = [...new Set(rules.flatMap(([, rule]) => rule.components))];

describe("forJob system actions (real database)", () => {
  it("[AC-T-M5-008-02] the catalogue lists 20 system actions", () => {
    expect(rules).toHaveLength(20);
  });

  it("[AC-T-M5-008-02] every system action is allowed for its component and refused for every other", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const perms = realPermissions(tx);
      for (const [action, rule] of rules) {
        for (const component of allComponents) {
          const attempt = perms.forJob(envelope(component), action);
          if (rule.components.includes(component)) {
            await expect(attempt, `${action} for ${component}`).resolves.toMatchObject({
              organizationId: org.id,
              projectId: project.id,
            });
          } else {
            await expect(attempt, `${action} for ${component}`).rejects.toBeInstanceOf(
              NonRetryableJobError,
            );
          }
        }
      }
    }));

  it("[AC-T-M5-008-02] a user actor is refused every system action", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const perms = realPermissions(tx);
      const asOwner: JobEnvelope = {
        ...envelope("m1.run-executor"),
        actor: { kind: "user", userId: fx.user.owner.id },
      };
      for (const [action] of rules) {
        await expect(perms.forJob(asOwner, action), action).rejects.toBeInstanceOf(
          NonRetryableJobError,
        );
      }
    }));

  it("[AC-T-M5-008-03] delivered twice: the second call gives the same context", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const perms = realPermissions(tx);
      const first = await perms.forJob(envelope("m1.run-executor"), "system.run.execute");
      const second = await perms.forJob(envelope("m1.run-executor"), "system.run.execute");
      expect(second).toEqual(first);
    }));
});
