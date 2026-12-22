// Test composition only: real M5 HTTP guards/idempotency, with explicit M1/M2 evidence stand-ins.
import { Module } from "@nestjs/common";
import { m1, m2 } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { CrossModuleWiringModule } from "../../../src/cross-module-wiring.module.js";
import { PipelineModule } from "../../../src/modules/m1-pipeline/pipeline.module.js";
import { GovernanceModule } from "../../../src/modules/m4-governance/governance.module.js";
import { PlatformAccessHttpModule } from "../../../src/modules/m5-platform/platform-access.http.module.js";
import { hashSessionToken } from "../../../src/modules/m5-platform/application/session.service.js";
import { MonitoringHttpModule } from "../../../src/modules/m3-monitoring/monitoring.http.module.js";
import { PlatformModule } from "../../../src/platform/platform.module.js";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { ArtifactReadServiceStandIn } from "../stand-ins/m1/artifact-read.stand-in.js";
import { EnvironmentReadServiceStandIn } from "../stand-ins/m1/environment-read.stand-in.js";
import { RegistryReadStandIn } from "../stand-ins/m2/registry-read.stand-in.js";
import { registrationEnvironments } from "./demo-watcher-registration.js";
import { fx } from "../fixtures/index.js";

let registry: m2.RegistryReadService = new RegistryReadStandIn();
export const httpRuleTokens = {
  pm: Buffer.alloc(32, 36).toString("base64url"),
  outsider: Buffer.alloc(32, 37).toString("base64url"),
};
export function useHttpRuleRegistry(provider: m2.RegistryReadService) {
  registry = provider;
}
@Module({
  providers: [
    { provide: m1.ARTIFACT_READ_SERVICE, useValue: new ArtifactReadServiceStandIn() },
    {
      provide: m1.ENVIRONMENT_READ_SERVICE,
      // Real-row IDs (0026 FK on monitor.watchers.environment_id), not the stand-in's own defaults.
      useValue: new EnvironmentReadServiceStandIn({ environments: registrationEnvironments() }),
    },
    {
      provide: m2.REGISTRY_READ_SERVICE,
      useValue: {
        getReleaseEvidence: (...args: Parameters<m2.RegistryReadService["getReleaseEvidence"]>) =>
          registry.getReleaseEvidence(...args),
        listLatestReleases: (...args: Parameters<m2.RegistryReadService["listLatestReleases"]>) =>
          registry.listLatestReleases(...args),
        listActiveReleases: (...args: Parameters<m2.RegistryReadService["listActiveReleases"]>) =>
          registry.listActiveReleases(...args),
        getLatestDeployments: (
          ...args: Parameters<m2.RegistryReadService["getLatestDeployments"]>
        ) => registry.getLatestDeployments(...args),
      } satisfies m2.RegistryReadService,
    },
  ],
  exports: [m1.ARTIFACT_READ_SERVICE, m1.ENVIRONMENT_READ_SERVICE, m2.REGISTRY_READ_SERVICE],
})
class RuleEvidenceModule {}
@Module({
  imports: [
    PlatformModule.forRuntime("api"),
    CrossModuleWiringModule,
    PlatformAccessHttpModule.withDependencies([PipelineModule, GovernanceModule]),
    MonitoringHttpModule.withDependencies([RuleEvidenceModule]),
  ],
})
export class RulesHttpTestModule {}

export async function seedRuleHttpSessions(tx: Tx) {
  await seedHttpSessions(tx, [
    [httpRuleTokens.pm, fx.user.pm.id],
    [httpRuleTokens.outsider, fx.user.member.id],
  ]);
}

/** Generic session seeding for HTTP integration tests built on `RulesHttpTestModule`. */
export async function seedHttpSessions(
  tx: Tx,
  entries: ReadonlyArray<
    readonly [token: string, userId: (typeof fx.user)[keyof typeof fx.user]["id"]]
  >,
) {
  for (const [token, userId] of entries)
    await tx.execute(sql`insert into platform.sessions (user_id,token_hash,idle_expires_at,absolute_expires_at)
      values (${userId},${hashSessionToken(token)},now()+interval '1 hour',now()+interval '2 hours')`);
}
