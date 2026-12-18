// C-026 contract suite: Registry and deployment reads (ADR-027 rules 3.5-3.6, TST-11).
// Runs against the stand-in now; the real facade ticket adds the real side.
import { randomUUID } from "node:crypto";
import type {
  Address,
  ArtifactId,
  BlockHash,
  CallContext,
  CorrelationId,
  DeploymentAttemptId,
  EnvironmentId,
  IsoUtcString,
  m2,
  ProjectId,
  RegistryEntryId,
  RunId,
  TxHash,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { demoAccounts, fx } from "../../../../test/support/fixtures/index.js";
import { realLifecycle } from "../../../../test/support/m5/lifecycle-real.js";
import {
  openRollbackTx,
  realPermissions,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { RegistryReadStandIn } from "../../../../test/support/stand-ins/m2/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { deployments } from "../infra/tables/deployments.table.js";
import { registryEntries } from "../infra/tables/registry-entries.table.js";
import { RegistryRepository } from "../infra/registry.repository.js";
import { RegistryReadFacade } from "./registry-read.facade.js";

type DeploymentSummary = m2.DeploymentSummary;
type RegistryReadService = m2.RegistryReadService;
type ReleaseEvidence = m2.ReleaseEvidence;

// ASSUMPTION: registry entry, deployment attempt, run, artifact, and environment IDs are local to
// this suite until M1/M2 add them to shared fixtures. Same UUIDv7 layout as fixtures/index.ts.
const projectId = fx.project.chainVault.id;
const emptyProjectId = "019ae000-0000-7000-8000-000000000303" as ProjectId;
const envLocal = "019ae000-0000-7000-8000-000000000f01" as EnvironmentId;
const envSepolia = "019ae000-0000-7000-8000-000000000f02" as EnvironmentId;
const unknownEntryId = "019ae000-0000-7000-8000-000000000a99" as RegistryEntryId;

const supersededV1: ReleaseEvidence = {
  registryEntryId: "019ae000-0000-7000-8000-000000000a01" as RegistryEntryId,
  deploymentAttemptId: "019ae000-0000-7000-8000-000000000e21" as DeploymentAttemptId,
  runId: "019ae000-0000-7000-8000-000000000701" as RunId,
  artifactId: "019ae000-0000-7000-8000-000000000801" as ArtifactId,
  environmentId: envLocal,
  network: "local_hardhat",
  contractName: "Vault",
  txHash: "0x0000000000000000000000000000000000000000000000000000000000000001" as TxHash,
  contractAddress: "0x1111111111111111111111111111111111111111" as Address,
  deployBlockNumber: 10n,
  confirmedAt: "2026-12-05T10:00:00.000Z" as IsoUtcString,
  version: 1,
  lifecycle: "superseded",
  requestedByUserId: fx.user.developer.id,
};

const activeV2: ReleaseEvidence = {
  ...supersededV1,
  registryEntryId: "019ae000-0000-7000-8000-000000000a02" as RegistryEntryId,
  deploymentAttemptId: "019ae000-0000-7000-8000-000000000e22" as DeploymentAttemptId,
  txHash: "0x0000000000000000000000000000000000000000000000000000000000000002" as TxHash,
  contractAddress: "0x2222222222222222222222222222222222222222" as Address,
  deployBlockNumber: 14n,
  confirmedAt: "2026-12-05T11:00:00.000Z" as IsoUtcString,
  version: 2,
  lifecycle: "active",
};

const activeTokenV3: ReleaseEvidence = {
  ...supersededV1,
  registryEntryId: "019ae000-0000-7000-8000-000000000a04" as RegistryEntryId,
  deploymentAttemptId: "019ae000-0000-7000-8000-000000000e24" as DeploymentAttemptId,
  contractName: "Token",
  txHash: "0x0000000000000000000000000000000000000000000000000000000000000004" as TxHash,
  contractAddress: "0x4444444444444444444444444444444444444444" as Address,
  deployBlockNumber: 12n,
  confirmedAt: "2026-12-05T10:30:00.000Z" as IsoUtcString,
  version: 3,
  lifecycle: "active",
};

const resetSepolia: ReleaseEvidence = {
  ...supersededV1,
  registryEntryId: "019ae000-0000-7000-8000-000000000a03" as RegistryEntryId,
  deploymentAttemptId: "019ae000-0000-7000-8000-000000000e23" as DeploymentAttemptId,
  environmentId: envSepolia,
  network: "sepolia",
  version: 1,
  lifecycle: "local_network_reset",
};

const latestDeployment: DeploymentSummary = {
  deploymentAttemptId: activeV2.deploymentAttemptId,
  environmentId: envLocal,
  runId: activeV2.runId,
  contractName: "Vault",
  status: "confirmed",
  stage: null,
  failureReason: null,
  registrySyncStatus: "registered",
  requestedAt: "2026-12-05T10:59:00.000Z" as IsoUtcString,
};

const sepoliaDeployment: DeploymentSummary = {
  deploymentAttemptId: resetSepolia.deploymentAttemptId,
  environmentId: envSepolia,
  runId: resetSepolia.runId,
  contractName: "Vault",
  status: "confirmed",
  stage: null,
  failureReason: null,
  registrySyncStatus: "registered",
  requestedAt: "2026-12-05T09:00:00.000Z" as IsoUtcString,
};

const ctx: CallContext = {
  actor: { kind: "user", userId: fx.user.developer.id },
  organizationId: fx.org.chainOpsTeam.id,
  projectId,
  correlationId: "019ae000-0000-7000-8000-000000000c13" as CorrelationId,
};

const registryReadContract = defineContractSuite<RegistryReadService>(
  "RegistryReadService",
  (service) => {
    it("[AC-T-M2-001] returns release evidence for a known registry entry", async () => {
      expect(await service().getReleaseEvidence(ctx, activeV2.registryEntryId)).toEqual({
        ok: true,
        value: activeV2,
      });
    });

    it("[AC-T-M2-001] returns PLATFORM_NOT_FOUND for an unknown registry entry", async () => {
      const result = await service().getReleaseEvidence(ctx, unknownEntryId);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.category).toBe("notFound");
        expect(result.error.code).toBe("PLATFORM_NOT_FOUND");
      }
    });

    it("[AC-M3.6.F01-01] lists all active contract families in one environment without superseded/reset entries", async () => {
      expect(await service().listActiveReleases(ctx, projectId)).toEqual([activeV2, activeTokenV3]);
      expect(await service().listActiveReleases(ctx, emptyProjectId)).toEqual([]);
    });

    it("[AC-T-M2-001] lists newest active release by confirmedAt across contract families (excludes superseded/reset)", async () => {
      const releases = await service().listLatestReleases(ctx, projectId);
      // ASSUMPTION: empty-state (omit vs release: null) is open under M5.6.F01; the real side decides.
      expect(releases.find((r) => r.environmentId === envLocal)).toEqual({
        environmentId: envLocal,
        release: activeV2,
      });
      // Local-reset is never "latest" (ADR-027 rule 3.5), whichever empty state is chosen.
      expect(releases.find((r) => r.environmentId === envSepolia)?.release ?? null).toBeNull();
    });

    it("[AC-T-M2-001] returns latest deployments for a project and empty for projects without deployments", async () => {
      const latest = await service().getLatestDeployments(ctx, projectId);
      expect(latest).toEqual([latestDeployment, sepoliaDeployment]);
      expect(await service().getLatestDeployments(ctx, emptyProjectId)).toEqual([]);
    });
  },
);

registryReadContract(
  "stand-in",
  () =>
    new RegistryReadStandIn({
      entries: [
        { projectId, evidence: supersededV1 },
        { projectId, evidence: activeTokenV3 },
        { projectId, evidence: activeV2 },
        { projectId, evidence: resetSepolia },
      ],
      deployments: [
        { projectId, summary: latestDeployment },
        { projectId, summary: sepoliaDeployment },
      ],
    }),
);

describe("RegistryReadFacade (real)", () => {
  let rollbackFixture: RollbackFixture | undefined;
  let facade: RegistryReadFacade;

  beforeAll(async () => {
    rollbackFixture = await openRollbackTx();
    const tx = rollbackFixture.tx;
    await seedTenancy(tx);
    const database = {
      withTransaction: <T>(fn: (t: Tx) => Promise<T>) => fn(tx),
    } as unknown as DatabaseService;

    const configId = randomUUID();
    const walletLocal = randomUUID();
    const walletSepolia = randomUUID();
    const walletAddr = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266" as Address;
    const sha = "a".repeat(64);
    const blockHash = `0x${"b".repeat(64)}` as BlockHash;

    await tx.execute(sql`
      INSERT INTO pipeline.pipeline_configs (id, project_id, version, root_directory, install_command, build_command, test_command, created_by_user_id)
      VALUES (${configId}, ${projectId}, 1, './', 'npm ci', 'npx hardhat compile', 'npx hardhat test', ${fx.user.developer.id})
    `);
    await tx.execute(sql`
      INSERT INTO pipeline.pipeline_runs (id, project_id, run_number, trigger, branch, config_version_id, correlation_id, triggered_by_user_id)
      VALUES (${activeV2.runId}, ${projectId}, 128, 'manual', 'main', ${configId}, 'corr-reg-real', ${fx.user.developer.id})
    `);
    await tx.execute(sql`
      INSERT INTO pipeline.artifacts (id, run_id, project_id, contract_name, source_file, kind, storage_key, sha256, size_bytes, compiler_version, compiler_settings)
      VALUES (${activeV2.artifactId}, ${activeV2.runId}, ${projectId}, 'Vault', 'contracts/Vault.sol', 'deployable', 'key-vault', ${sha}, 100, '0.8.28', '{}'::jsonb)
    `);
    await tx.execute(sql`
      INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
      VALUES
        (${envLocal}, ${projectId}, 'Local', 'local_hardhat', 31337, 0, 'System or human', ${fx.user.developer.id}),
        (${envSepolia}, ${projectId}, 'Sepolia', 'sepolia', 11155111, 2, 'Human', ${fx.user.developer.id})
    `);
    await tx.execute(sql`
      INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
      VALUES
        (${walletLocal}, ${envLocal}, ${projectId}, ${walletAddr}, 1, 'builtin', 'active'),
        (${walletSepolia}, ${envSepolia}, ${projectId}, ${walletAddr}, 1, 'builtin', 'active')
    `);

    const entriesToSeed = [supersededV1, activeTokenV3, activeV2, resetSepolia];
    for (let i = 0; i < entriesToSeed.length; i += 1) {
      const e = entriesToSeed[i]!;
      const isLatestDep = e.deploymentAttemptId === latestDeployment.deploymentAttemptId;
      await tx.insert(deployments).values({
        id: e.deploymentAttemptId,
        projectId,
        runId: e.runId,
        artifactId: e.artifactId,
        artifactSha256: sha,
        environmentId: e.environmentId,
        network: e.network,
        chainId: e.network === "sepolia" ? 11155111n : 31337n,
        walletId: e.environmentId === envSepolia ? walletSepolia : walletLocal,
        walletAddress: walletAddr,
        walletGeneration: 1,
        contractName: e.contractName,
        constructorArgs: [],
        valueWei: 0n,
        gasLimit: 500_000n,
        maxFeePerGasWei: 20_000_000_000n,
        maxPriorityFeePerGasWei: 1_000_000_000n,
        maxCostWei: 10_000_000_000_000_000n,
        status: "confirmed",
        txHash: e.txHash,
        nonce: BigInt(i),
        registrySyncStatus: "registered",
        confirmedAt: new Date(e.confirmedAt),
        requestedByUserId: e.requestedByUserId,
        correlationId: "corr-reg-real",
        createdAt: isLatestDep
          ? new Date(latestDeployment.requestedAt)
          : new Date("2026-12-05T09:00:00.000Z"),
      });
      await tx.insert(registryEntries).values({
        id: e.registryEntryId,
        projectId,
        deploymentId: e.deploymentAttemptId,
        runId: e.runId,
        artifactId: e.artifactId,
        environmentId: e.environmentId,
        network: e.network,
        chainId: e.network === "sepolia" ? 11155111n : 31337n,
        contractName: e.contractName,
        version: e.version,
        address: e.contractAddress,
        txHash: e.txHash,
        deployBlockNumber: e.deployBlockNumber,
        deployBlockHash: blockHash,
        status: e.lifecycle,
        registeredAt: new Date(e.confirmedAt),
      });
    }

    const perms = realPermissions(tx);
    facade = new RegistryReadFacade(database, new RegistryRepository(), perms, realLifecycle(tx));
  });

  afterAll(async () => {
    await rollbackFixture?.rollback();
  });

  registryReadContract("real", () => facade);

  const watcherCtx: CallContext = {
    ...ctx,
    actor: { kind: "system", component: "m3.watcher" },
  };

  it("[AC-M3.1.F01-01] a scoped watcher reads release evidence through real lifecycle authorization", async () => {
    expect(await facade.getReleaseEvidence(watcherCtx, activeV2.registryEntryId)).toEqual({
      ok: true,
      value: activeV2,
    });
    expect(await facade.listLatestReleases(watcherCtx, projectId)).toEqual([]);
    expect(await facade.listActiveReleases(watcherCtx, projectId)).toEqual([]);
    expect(await facade.getLatestDeployments(watcherCtx, projectId)).toEqual([]);
  });

  it.each([
    { ...watcherCtx, projectId: undefined },
    { ...watcherCtx, projectId: emptyProjectId },
    { ...watcherCtx, organizationId: randomUUID() as CallContext["organizationId"] },
    { ...watcherCtx, actor: { kind: "system", component: "m2.registry-sync" } as const },
    { ...watcherCtx, actor: { kind: "system", component: "m5.archive" } as const },
  ])(
    "[AC-M3.1.F01-01] wrong tenant, missing project or unrelated component cannot read evidence: %j",
    async (context) => {
      expect(await facade.getReleaseEvidence(context, activeV2.registryEntryId)).toMatchObject({
        ok: false,
        error: { code: "PLATFORM_NOT_FOUND" },
      });
    },
  );

  it("[AC-M3.1.F01-01] archived evidence remains readable but deleted projects are hidden from watchers", async () => {
    const tx = rollbackFixture!.tx;
    try {
      await tx.execute(
        sql`UPDATE platform.projects SET archived_at = now() WHERE id = ${projectId}`,
      );
      expect(await facade.getReleaseEvidence(watcherCtx, activeV2.registryEntryId)).toMatchObject({
        ok: true,
      });
      await tx.execute(
        sql`UPDATE platform.projects SET deleted_at = now() WHERE id = ${projectId}`,
      );
      expect(await facade.getReleaseEvidence(watcherCtx, activeV2.registryEntryId)).toMatchObject({
        ok: false,
        error: { code: "PLATFORM_NOT_FOUND" },
      });
    } finally {
      await tx.execute(
        sql`UPDATE platform.projects SET archived_at = NULL, deleted_at = NULL WHERE id = ${projectId}`,
      );
    }
  });

  it("[AC-#244] getReleaseEvidence checks access against the entry's own project and returns PLATFORM_NOT_FOUND for an outsider", async () => {
    const outsiderCtx: CallContext = {
      actor: { kind: "user", userId: demoAccounts.outsider.id },
      organizationId: fx.org.chainOpsTeam.id,
      correlationId: "019ae000-0000-7000-8000-000000000c14" as CorrelationId,
    };
    const result = await facade.getReleaseEvidence(outsiderCtx, activeV2.registryEntryId);
    expect(await facade.listActiveReleases(outsiderCtx, projectId)).toEqual([]);
    expect(
      await facade.listActiveReleases(
        { ...ctx, organizationId: randomUUID() as CallContext["organizationId"] },
        projectId,
      ),
    ).toEqual([]);
    expect(result).toEqual({
      ok: false,
      error: {
        category: "notFound",
        code: "PLATFORM_NOT_FOUND",
        message: "Not found, or you don't have access.",
      },
    });
  });

  it("[AC-#244] listLatestReleases returns only active entries and never superseded or local_network_reset", async () => {
    const releases = await facade.listLatestReleases(ctx, projectId);
    expect(releases).toEqual([{ environmentId: envLocal, release: activeV2 }]);
  });
});
