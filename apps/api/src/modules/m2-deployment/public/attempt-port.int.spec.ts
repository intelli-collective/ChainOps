// C-022 contract suite: attempt read port for M1 (ADR-017 rules 1.4, 4.7; TST-11).
// Runs against both the stand-in and the real AttemptPortFacade.
import type {
  Address,
  ArtifactId,
  CallContext,
  ChainId,
  CorrelationId,
  DeploymentAttemptId,
  EnvironmentId,
  m2,
  ProjectId,
  RunId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  openRollbackTx,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { DeploymentAttemptPortStandIn } from "../../../../test/support/stand-ins/m2/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { DeploymentsRepository } from "../infra/deployments.repository.js";
import { deployments } from "../infra/tables/deployments.table.js";
import { AttemptPortFacade } from "./attempt-port.facade.js";

type DeploymentAttemptPort = m2.DeploymentAttemptPort;

// ASSUMPTION: attempt IDs and wallet addresses are local to this suite until M1/M2 add them to
// shared fixtures (fixtures/index.ts). Same UUIDv7 layout.
const attempt = {
  awaiting: "019ae000-0000-7000-8000-000000000e01" as DeploymentAttemptId,
  alreadySigned: "019ae000-0000-7000-8000-000000000e02" as DeploymentAttemptId,
  unknown: "019ae000-0000-7000-8000-000000000e03" as DeploymentAttemptId,
};

// Shared by the stand-in seed and the real rows.
const ownEnvironment = randomUUID() as EnvironmentId;
const otherEnvironment = randomUUID() as EnvironmentId;

const chainLocal = 31337 as ChainId;
const chainSepolia = 11155111 as ChainId;
const busyWallet = "0x1111111111111111111111111111111111111111" as Address;
const idleWallet = "0x2222222222222222222222222222222222222222" as Address;

const ctx: CallContext = {
  actor: { kind: "system", component: "m2.deployment-submitter" },
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  correlationId: "019ae000-0000-7000-8000-000000000c11" as CorrelationId,
};

const attemptPortContract = defineContractSuite<DeploymentAttemptPort>(
  "DeploymentAttemptPort",
  (port) => {
    it("[AC-T-M2-001] returns true when attempt is awaiting signature", async () => {
      expect(await port().isAwaitingSignature(ctx, attempt.awaiting)).toBe(true);
    });

    it("[AC-T-M2-001] returns false for signed or unknown attempts", async () => {
      expect(await port().isAwaitingSignature(ctx, attempt.alreadySigned)).toBe(false);
      expect(await port().isAwaitingSignature(ctx, attempt.unknown)).toBe(false);
    });

    it("[C-022] returns the journaled nonce only for the attempt's own environment and project", async () => {
      const read = (context: CallContext, environmentId: EnvironmentId) =>
        port().getJournaledNonce(context, environmentId, attempt.awaiting);
      expect(await read(ctx, ownEnvironment)).toBe(7n);
      expect(await read(ctx, otherEnvironment)).toBeNull();
      expect(
        await read({ ...ctx, projectId: randomUUID() as ProjectId }, ownEnvironment),
      ).toBeNull();
    });

    it("[C-022] returns null when no nonce is journaled", async () => {
      expect(await port().getJournaledNonce(ctx, ownEnvironment, attempt.alreadySigned)).toBeNull();
      expect(await port().getJournaledNonce(ctx, ownEnvironment, attempt.unknown)).toBeNull();
    });

    it("[AC-T-M2-001] reports unresolved pending/unknown attempts per chain and wallet", async () => {
      expect(await port().hasUnresolvedForWallet(ctx, chainLocal, busyWallet)).toBe(true);
      expect(await port().hasUnresolvedForWallet(ctx, chainSepolia, busyWallet)).toBe(false);
      expect(await port().hasUnresolvedForWallet(ctx, chainLocal, idleWallet)).toBe(false);
    });
  },
);

attemptPortContract(
  "stand-in",
  () =>
    new DeploymentAttemptPortStandIn({
      awaitingSignatureIds: [attempt.awaiting],
      journaledNonces: new Map([
        [
          attempt.awaiting,
          { environmentId: ownEnvironment, projectId: fx.project.chainVault.id, nonce: 7n },
        ],
      ]),
      unresolvedWallets: [{ chainId: chainLocal, address: busyWallet }],
    }),
);

let rollbackFixture: RollbackFixture | undefined;

beforeAll(async () => {
  rollbackFixture = await openRollbackTx();
  const tx = rollbackFixture.tx;
  await seedTenancy(tx);
  const projectId = fx.project.chainVault.id;
  const userId = fx.user.pm.id;
  const configId = randomUUID();
  const runId = randomUUID() as RunId;
  const artifactId = randomUUID() as ArtifactId;
  const environmentId = ownEnvironment;
  const walletId = randomUUID();
  const sha256 = "a".repeat(64);

  await tx.execute(sql`
    INSERT INTO pipeline.pipeline_configs (id, project_id, version, root_directory, install_command, build_command, test_command, created_by_user_id)
    VALUES (${configId}, ${projectId}, 1, './', 'npm ci', 'npx hardhat compile', 'npx hardhat test', ${userId})
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.pipeline_runs (id, project_id, run_number, trigger, branch, config_version_id, correlation_id, triggered_by_user_id)
    VALUES (${runId}, ${projectId}, 1, 'manual', 'main', ${configId}, 'corr-c022', ${userId})
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.artifacts (id, run_id, project_id, contract_name, source_file, kind, storage_key, sha256, size_bytes, compiler_version, compiler_settings)
    VALUES (${artifactId}, ${runId}, ${projectId}, 'Escrow', 'contracts/Escrow.sol', 'deployable', 'artifact-key', ${sha256}, 100, '0.8.28', '{}'::jsonb)
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
    VALUES (${environmentId}, ${projectId}, 'Local', 'local_hardhat', 31337, 1, 'System or human approval', ${userId})
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
    VALUES (${walletId}, ${environmentId}, ${projectId}, ${busyWallet}, 1, 'builtin', 'active')
  `);

  await tx.insert(deployments).values([
    {
      id: attempt.awaiting,
      projectId,
      runId,
      artifactId,
      artifactSha256: sha256,
      environmentId,
      network: "local_hardhat",
      chainId: 31337n,
      walletId,
      walletAddress: busyWallet,
      walletGeneration: 1,
      contractName: "Escrow",
      constructorArgs: [],
      valueWei: 0n,
      gasLimit: 500_000n,
      maxFeePerGasWei: 2_000_000_000n,
      maxPriorityFeePerGasWei: 1_000_000_000n,
      maxCostWei: 1_000_000_000_000_000n,
      requestedByUserId: userId,
      status: "pending",
      stage: "queued",
      rawSignedTx: null,
      nonce: 7n,
      correlationId: "corr-c022",
    },
    {
      id: attempt.alreadySigned,
      projectId,
      runId,
      artifactId,
      artifactSha256: sha256,
      environmentId,
      network: "local_hardhat",
      chainId: 31337n,
      walletId,
      walletAddress: idleWallet,
      walletGeneration: 1,
      contractName: "Escrow",
      constructorArgs: [],
      valueWei: 0n,
      gasLimit: 500_000n,
      maxFeePerGasWei: 2_000_000_000n,
      maxPriorityFeePerGasWei: 1_000_000_000n,
      maxCostWei: 1_000_000_000_000_000n,
      requestedByUserId: userId,
      status: "confirmed",
      stage: null,
      rawSignedTx: "0x02f8",
      correlationId: "corr-c022",
    },
  ]);
});

afterAll(async () => {
  await rollbackFixture?.rollback();
});

attemptPortContract("real", () => {
  const tx = rollbackFixture?.tx;
  if (!tx) throw new Error("Rollback transaction not open");
  const db = {
    withTransaction: <T>(op: (t: Tx) => Promise<T>) => op(tx),
  } as unknown as DatabaseService;
  return new AttemptPortFacade(db, new DeploymentsRepository());
});
