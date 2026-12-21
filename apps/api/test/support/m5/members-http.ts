// Test support for the organization member routes (#150): the composed module (M5 membership
// plus M3's member hook, as in app.module.ts) and the fixture rows the routes act on. M5's specs
// may not import M3 (ADR-001 rule 9), so the composition and the M3 rows live here.
import { Module } from "@nestjs/common";
import type { AlertRuleId, UserId } from "@chainops/contracts";
import { eq, sql } from "drizzle-orm";
import { MonitoringMemberHooksModule } from "../../../src/modules/m3-monitoring/monitoring-member-hooks.module.js";
import {
  alertRuleRecipients,
  alertRules,
} from "../../../src/modules/m3-monitoring/infra/tables/alert-rules.table.js";
import { PlatformAccessHttpModule } from "../../../src/modules/m5-platform/platform-access.http.module.js";
import { PlatformMembershipHttpModule } from "../../../src/modules/m5-platform/platform-membership.http.module.js";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { PlatformModule } from "../../../src/platform/platform.module.js";
import { fx } from "../fixtures/index.js";
import { seedRuleTarget } from "../m3/alert-rules.js";

@Module({
  imports: [
    PlatformModule.forRuntime("api"),
    PlatformAccessHttpModule,
    PlatformMembershipHttpModule.withDependencies([MonitoringMemberHooksModule]),
  ],
})
export class MembersTestModule {}

export const memberRuleId = "019ae000-0000-7000-8000-000000000d11" as AlertRuleId;

/** The shared tenancy, one release and one alert rule of ChainVault naming `recipients`. */
export async function seedMembersAndRule(tx: Tx, recipients: ReadonlyArray<UserId>) {
  const registryEntryId = await seedRuleTarget(tx);
  const target = await tx.execute<{ artifactId: string }>(
    sql`select artifact_id as "artifactId" from deploy.registry_entries where id=${registryEntryId}`,
  );
  await tx.insert(alertRules).values({
    id: memberRuleId,
    projectId: fx.project.chainVault.id,
    registryEntryId,
    artifactId: target.rows[0]!.artifactId as (typeof alertRules.$inferInsert)["artifactId"],
    name: "Released volume",
    severity: "warning",
    contractName: "Escrow",
    contractAddress: "0x0000000000000000000000000000000000000001",
    eventSignature: "Released(uint256)",
    threshold: 1n,
    windowMinutes: 60,
    enabled: true,
    defaultRecipients: false,
    createdByUserId: fx.user.owner.id,
  });
  await tx
    .insert(alertRuleRecipients)
    .values(recipients.map((userId) => ({ ruleId: memberRuleId, userId })));
}

/** The named recipients of the seeded rule. */
export async function ruleRecipients(tx: Tx): Promise<UserId[]> {
  const rows = await tx
    .select({ userId: alertRuleRecipients.userId })
    .from(alertRuleRecipients)
    .where(eq(alertRuleRecipients.ruleId, memberRuleId));
  return rows.map((row) => row.userId);
}
