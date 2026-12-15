import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { withRollbackTx } from "./support/db/test-database.js";
import { seedRuleTarget } from "./support/m3/alert-rules.js";
import { demoAlertRuleId, demoAlertRulesStep } from "./support/m3/demo-alert-rules.js";

it("[AC-M3.6.F01-01] demo seed adds a disabled rule without any audit or queued effect", async () =>
  withRollbackTx(async (tx) => {
    await seedRuleTarget(tx);
    expect(await demoAlertRulesStep.inspect(tx)).toBe("empty");
    await demoAlertRulesStep.insert(tx);
    expect(await demoAlertRulesStep.inspect(tx)).toBe("complete");
    const rows = await tx.execute(
      sql`select enabled,threshold::text,default_recipients from monitor.alert_rules where id=${demoAlertRuleId}`,
    );
    expect(rows.rows).toEqual([{ enabled: false, threshold: "500", default_recipients: true }]);
    expect(
      (
        await tx.execute(
          sql`select id from platform.audit_events where action='m3.alert_rule.changed'`,
        )
      ).rows,
    ).toHaveLength(0);
  }));
it("[AC-M3.6.F01-01] repeated demo inspection preserves user edits", async () =>
  withRollbackTx(async (tx) => {
    await seedRuleTarget(tx);
    await demoAlertRulesStep.insert(tx);
    await tx.execute(
      sql`update monitor.alert_rules set name='User-edited rule',threshold=600 where id=${demoAlertRuleId}`,
    );
    expect(await demoAlertRulesStep.inspect(tx)).toBe("complete");
    const rows = await tx.execute(
      sql`select name,threshold::text from monitor.alert_rules where id=${demoAlertRuleId}`,
    );
    expect(rows.rows).toEqual([{ name: "User-edited rule", threshold: "600" }]);
  }));
