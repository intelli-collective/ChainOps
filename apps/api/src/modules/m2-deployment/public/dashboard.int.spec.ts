// C-034 contract test: M2 dashboard section (ADR-027 rules 3.5 and 6.1, TST-11; ticket #204 via #294).
// Real facades on a rollback transaction; the seed is never committed. The C-026 suite already
// covers the underlying reads one by one; this one checks what the dashboard section makes of them.
import { randomUUID } from "node:crypto";
import type {
  Address,
  ArtifactId,
  BlockHash,
  CallContext,
  CorrelationId,
  DeploymentAttemptId,
  EnvironmentId,
  ProjectId,
  RegistryEntryId,
  RegistryStatus,
  RunId,
  TxHash,
  UserId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { realLifecycle } from "../../../../test/support/m5/lifecycle-real.js";
import {
  openRollbackTx,
  realPermissions,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { RegistryRepository } from "../infra/registry.repository.js";
import { deployments } from "../infra/tables/deployments.table.js";
import { registryEntries } from "../infra/tables/registry-entries.table.js";
import { DeploymentDashboardFacade } from "./dashboard.facade.js";
import { RegistryReadFacade } from "./registry-read.facade.js";

const projectId = fx.project.chainVault.id;
/** A real project with members but no deployment at all. */
const newProjectId = "019ae000-0000-7000-8000-000000000398" as ProjectId;
// ASSUMPTION: these IDs are local to this suite, same UUIDv7 layout as fixtures/index.ts.
const envLocal = "019ae000-0000-7000-8000-000000000f11" as EnvironmentId;
const envSepolia = "019ae000-0000-7000-8000-000000000f12" as EnvironmentId;
const runId = "019ae000-0000-7000-8000-000000000711" as RunId;
const artifactId = "019ae000-0000-7000-8000-000000000811" as ArtifactId;

const ctx = (userId: UserId): CallContext => ({
  actor: { kind: "user", userId },
  organizationId: fx.org.chainOpsTeam.id,
  projectId,
  correlationId: "019ae000-0000-7000-8000-000000000c14" as CorrelationId,
});

interface Seed {
  readonly attempt: string;
  readonly env: EnvironmentId;
  readonly createdAt: string;
  readonly status: "confirmed" | "failed";
  readonly entry?: {
    readonly id: string;
    readonly version: number;
    readonly lifecycle: RegistryStatus;
  };
}

// Local: reset v1 (08:00), superseded v2 (09:00), active v3 (10:00).
// Sepolia: confirmed v1 (08:30), then a newer attempt that failed (11:00).
const seeds: ReadonlyArray<Seed> = [
  {
    attempt: "019ae000-0000-7000-8000-000000000e31",
    env: envLocal,
    createdAt: "2026-12-05T08:00:00.000Z",
    status: "confirmed",
    entry: {
      id: "019ae000-0000-7000-8000-000000000a31",
      version: 1,
      lifecycle: "local_network_reset",
    },
  },
  {
    attempt: "019ae000-0000-7000-8000-000000000e32",
    env: envLocal,
    createdAt: "2026-12-05T09:00:00.000Z",
    status: "confirmed",
    entry: { id: "019ae000-0000-7000-8000-000000000a32", version: 2, lifecycle: "superseded" },
  },
  {
    attempt: "019ae000-0000-7000-8000-000000000e33",
    env: envLocal,
    createdAt: "2026-12-05T10:00:00.000Z",
    status: "confirmed",
    entry: { id: "019ae000-0000-7000-8000-000000000a33", version: 3, lifecycle: "active" },
  },
  {
    attempt: "019ae000-0000-7000-8000-000000000e34",
    env: envSepolia,
    createdAt: "2026-12-05T08:30:00.000Z",
    status: "confirmed",
    entry: { id: "019ae000-0000-7000-8000-000000000a34", version: 1, lifecycle: "active" },
  },
  {
    attempt: "019ae000-0000-7000-8000-000000000e35",
    env: envSepolia,
    createdAt: "2026-12-05T11:00:00.000Z",
    status: "failed",
  },
];

describe("DeploymentDashboardFacade (C-034, real)", () => {
  let rollbackFixture: RollbackFixture | undefined;
  let facade: DeploymentDashboardFacade;
  let asDeveloper: CallContext;
  let asMember: CallContext;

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
    const developerId = fx.user.developer.id;

    await tx.execute(sql`
      INSERT INTO platform.projects (id, organization_id, name, framework, created_by_user_id)
      VALUES (${newProjectId}, ${fx.org.chainOpsTeam.id}, 'Fresh', 'hardhat', ${fx.user.pm.id})
    `);
    await tx.execute(sql`
      INSERT INTO platform.project_members (project_id, user_id, role)
      VALUES (${newProjectId}, ${developerId}, 'developer')
    `);
    await tx.execute(sql`
      INSERT INTO pipeline.pipeline_configs (id, project_id, version, root_directory, install_command, build_command, test_command, created_by_user_id)
      VALUES (${configId}, ${projectId}, 1, './', 'npm ci', 'npx hardhat compile', 'npx hardhat test', ${developerId})
    `);
    await tx.execute(sql`
      INSERT INTO pipeline.pipeline_runs (id, project_id, run_number, trigger, branch, config_version_id, correlation_id, triggered_by_user_id)
      VALUES (${runId}, ${projectId}, 128, 'manual', 'main', ${configId}, 'corr-dash-real', ${developerId})
    `);
    await tx.execute(sql`
      INSERT INTO pipeline.artifacts (id, run_id, project_id, contract_name, source_file, kind, storage_key, sha256, size_bytes, compiler_version, compiler_settings)
      VALUES (${artifactId}, ${runId}, ${projectId}, 'Vault', 'contracts/Vault.sol', 'deployable', 'key-vault-dash', ${sha}, 100, '0.8.28', '{}'::jsonb)
    `);
    await tx.execute(sql`
      INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
      VALUES
        (${envLocal}, ${projectId}, 'Local', 'local_hardhat', 31337, 0, 'System or human', ${developerId}),
        (${envSepolia}, ${projectId}, 'Sepolia', 'sepolia', 11155111, 2, 'Human', ${developerId})
    `);
    await tx.execute(sql`
      INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
      VALUES
        (${walletLocal}, ${envLocal}, ${projectId}, ${walletAddr}, 1, 'builtin', 'active'),
        (${walletSepolia}, ${envSepolia}, ${projectId}, ${walletAddr}, 1, 'builtin', 'active')
    `);

    for (const [index, seed] of seeds.entries()) {
      const sepolia = seed.env === envSepolia;
      const txHash = `0x${(index + 1).toString(16).padStart(64, "0")}` as TxHash;
      await tx.insert(deployments).values({
        id: seed.attempt as DeploymentAttemptId,
        projectId,
        runId,
        artifactId,
        artifactSha256: sha,
        environmentId: seed.env,
        network: sepolia ? "sepolia" : "local_hardhat",
        chainId: sepolia ? 11155111n : 31337n,
        walletId: sepolia ? walletSepolia : walletLocal,
        walletAddress: walletAddr,
        walletGeneration: 1,
        contractName: "Vault",
        constructorArgs: [],
        valueWei: 0n,
        gasLimit: 500_000n,
        maxFeePerGasWei: 20_000_000_000n,
        maxPriorityFeePerGasWei: 1_000_000_000n,
        maxCostWei: 10_000_000_000_000_000n,
        status: seed.status,
        ...(seed.status === "failed"
          ? { failureReason: "reverted" as const, failedAt: new Date(seed.createdAt) }
          : {
              txHash,
              nonce: BigInt(index),
              registrySyncStatus: "registered" as const,
              confirmedAt: new Date(seed.createdAt),
            }),
        requestedByUserId: developerId,
        correlationId: "corr-dash-real",
        createdAt: new Date(seed.createdAt),
      });
      if (seed.entry) {
        await tx.insert(registryEntries).values({
          id: seed.entry.id as RegistryEntryId,
          projectId,
          deploymentId: seed.attempt as DeploymentAttemptId,
          runId,
          artifactId,
          environmentId: seed.env,
          network: sepolia ? "sepolia" : "local_hardhat",
          chainId: sepolia ? 11155111n : 31337n,
          contractName: "Vault",
          version: seed.entry.version,
          address: `0x${(index + 1).toString(16).padStart(40, "0")}` as Address,
          txHash,
          deployBlockNumber: BigInt(10 + index),
          deployBlockHash: blockHash,
          status: seed.entry.lifecycle,
          registeredAt: new Date(seed.createdAt),
        });
      }
    }

    const registry = new RegistryReadFacade(
      database,
      new RegistryRepository(),
      realPermissions(tx),
      realLifecycle(tx),
    );
    facade = new DeploymentDashboardFacade(registry);
    asDeveloper = ctx(fx.user.developer.id);
    asMember = ctx(fx.user.member.id);
  });

  afterAll(async () => {
    await rollbackFixture?.rollback();
  });

  it("[AC-T-M2-017] [C-034] the latest deployment per environment is the newest attempt, even a failed one", async () => {
    const summary = await facade.getDashboardSummary(asDeveloper, projectId);
    const byEnv = new Map(summary.latestDeploymentPerEnvironment.map((d) => [d.environmentId, d]));
    expect(byEnv.size).toBe(2);
    expect(byEnv.get(envLocal)).toMatchObject({
      deploymentAttemptId: "019ae000-0000-7000-8000-000000000e33",
      status: "confirmed",
      failureReason: null,
    });
    expect(byEnv.get(envSepolia)).toMatchObject({
      deploymentAttemptId: "019ae000-0000-7000-8000-000000000e35",
      status: "failed",
      failureReason: "reverted",
    });
  });

  it("[AC-T-M2-017] [C-034] the latest release is the newest active entry; superseded and reset ones are never latest", async () => {
    const summary = await facade.getDashboardSummary(asDeveloper, projectId);
    const byEnv = new Map(summary.latestReleases.map((r) => [r.environmentId, r.release]));
    expect(byEnv.get(envLocal)).toMatchObject({
      registryEntryId: "019ae000-0000-7000-8000-000000000a33",
      version: 3,
      lifecycle: "active",
      network: "local_hardhat",
    });
    // The newest Sepolia attempt failed, but the release is the last confirmed one (rule 3.5).
    expect(byEnv.get(envSepolia)).toMatchObject({
      registryEntryId: "019ae000-0000-7000-8000-000000000a34",
      version: 1,
      lifecycle: "active",
      network: "sepolia",
    });
  });

  it("[AC-T-M2-017] [C-034] a project without deployments gets empty lists, not an error", async () => {
    expect(await facade.getDashboardSummary(asDeveloper, newProjectId)).toEqual({
      latestDeploymentPerEnvironment: [],
      latestReleases: [],
    });
  });

  it("[AC-T-M2-017] [C-034] never returns another project's rows", async () => {
    const summary = await facade.getDashboardSummary(asDeveloper, newProjectId);
    expect(summary.latestDeploymentPerEnvironment).toEqual([]);
    expect(summary.latestReleases).toEqual([]);
  });

  it("[AC-T-M2-017] [C-034] a caller who cannot view the project gets nothing", async () => {
    expect(await facade.getDashboardSummary(asMember, projectId)).toEqual({
      latestDeploymentPerEnvironment: [],
      latestReleases: [],
    });
  });
});
