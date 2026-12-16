// ADR-017 Verification: the signer against the real M4 gate (C-013) over persisted approval rows.
import {
  type Address,
  type CorrelationId,
  type DeploymentAttemptId,
  type EnvironmentId,
  type m1,
  m4,
  type RequestKey,
  type RunId,
} from "@chainops/contracts";
import type { ConfigService } from "@nestjs/config";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { demoReleaseStep } from "../../../../test/support/m1/demo-release.js";
import { seedApprovalFixtureRun } from "../../../../test/support/m1/governance-runs.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { localWalletId, m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import { DeploymentAttemptPortStandIn } from "../../../../test/support/stand-ins/m2/attempt-port.stand-in.js";
import { ProjectLifecycleStandIn } from "../../../../test/support/stand-ins/m5/project-lifecycle.stand-in.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { AppModule } from "../../../app.module.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import type { EnvironmentsRepository } from "../infra/environments.repository.js";
import { WalletKeyEncryptionService } from "../infra/wallet-key-encryption.service.js";
import { SignerService } from "./signer.service.js";

const projectId = fx.project.chainVault.id;
const attemptId = "019ae000-0000-7000-8000-000000021302" as DeploymentAttemptId;
const environments = {
  local_hardhat: { id: m1Ids.localEnvironment, chainId: 31337 },
  sepolia: { id: m1Ids.sepoliaEnvironment, chainId: 11155111 },
} as const;
type Target = keyof typeof environments;

// A generated key for both targets (TST-07: created per run, never stored).
const config = {
  getOrThrow: (name: string) =>
    name === "CHAINOPS_INSTALL_ID" ? "test-install" : Buffer.alloc(32, 7).toString("base64"),
  get: () => undefined,
} as unknown as ConfigService;
const encryption = new WalletKeyEncryptionService(config);
const key = generatePrivateKey();
const address = privateKeyToAccount(key).address.toLowerCase() as Address;
const ciphertext = encryption.encrypt(
  { table: "pipeline.deployer_wallets", column: "private_key_ciphertext", rowId: localWalletId },
  key,
);

describe("signer with the real deployment gate", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplicationContext;
  let db: DatabaseService;

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
    app = await NestFactory.createApplicationContext(AppModule, {
      logger: false,
      abortOnError: false,
    });
    // Approval decisions enqueue notifications.
    await app.get(QueueService).start();
    db = app.get(DatabaseService);
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await demoReleaseStep.insert(tx);
    });
  }, 120_000);

  afterAll(async () => {
    await app?.close();
    await database?.stop();
    vi.unstubAllEnvs();
  });

  /** M4's own finalize step (C-010), after a passing policy evaluation. */
  const finalize = (runId: RunId, runNumber: number, requireHumanApproval: boolean) =>
    db.withTransaction(async (tx) => {
      const rules = JSON.stringify({
        schemaVersion: 1,
        blockOnSeverities: ["high"],
        reviewOnSeverities: ["medium"],
        extraRules: [],
      });
      const policy = await tx.execute(sql`
        INSERT INTO governance.policy_versions (project_id, version, rules, require_human_approval, reevaluate_pending_requested, created_by_user_id)
        VALUES (${projectId}, ${runNumber}, ${rules}::jsonb, ${requireHumanApproval}, false, ${fx.user.pm.id}) RETURNING id
      `);
      const evaluation = await tx.execute(sql`
        INSERT INTO governance.policy_evaluations (project_id, run_id, policy_version_id, decision, trigger, reasons)
        VALUES (${projectId}, ${runId}, ${(policy.rows[0] as { id: string }).id}, 'allowed', 'stage', '[]'::jsonb) RETURNING id
      `);
      await app
        .get<m4.GovernanceService>(m4.GOVERNANCE_SERVICE, { strict: false })
        .onRunFinalizedInTx(
          tx,
          {
            actor: { kind: "system", component: "m1.run-executor" },
            organizationId: fx.org.chainOpsTeam.id,
            projectId,
            correlationId: randomUUID() as CorrelationId,
          },
          {
            runId,
            projectId,
            runNumber,
            branch: "main",
            outcome: "passed",
            triggeredByUserId: fx.user.developer.id,
            policyEvaluationId: (evaluation.rows[0] as { id: string }).id as never,
          },
        );
    });

  const decide = async (runId: RunId, decision: "approve" | "reject") => {
    const result = await app
      .get<m4.ApprovalService>(m4.APPROVAL_SERVICE, { strict: false })
      .decideRun(userCtx(fx.user.pm.id), {
        runId,
        decision,
        ...(decision === "reject" ? { reason: "Not ready" } : {}),
        requestKey: randomUUID() as RequestKey,
      });
    expect(result).toMatchObject({ ok: true });
  };

  function sign(runId: RunId, target: Target) {
    const env = environments[target];
    const service = new SignerService(
      db,
      {
        findWithActiveWalletInTx: (_tx: unknown, id: EnvironmentId) =>
          Promise.resolve({
            env: { id, projectId, network: target, chainId: BigInt(env.chainId) },
            wallet: {
              id: localWalletId,
              address,
              generation: 1,
              keySource: "generated",
              privateKeyCiphertext: ciphertext,
            },
          }),
      } as unknown as EnvironmentsRepository,
      encryption,
      {
        getDeployableArtifact: () =>
          Promise.resolve({
            ok: true,
            value: { runId, projectId, creationBytecode: "0x6080", abi: [] },
          }),
      } as unknown as m1.ArtifactReadService,
      new DeploymentAttemptPortStandIn({
        awaitingSignatureIds: [attemptId],
        journaledNonces: new Map([[attemptId, { environmentId: env.id, projectId, nonce: 0n }]]),
      }),
      app.get<m4.DeploymentGate>(m4.DEPLOYMENT_GATE, { strict: false }),
      new ProjectLifecycleStandIn([[projectId, "active"]]),
      { recordStandalone: () => Promise.resolve("audit-id") } as never,
    );
    return service.signTransaction(
      env.id,
      {
        chainId: env.chainId,
        nonce: 0n,
        data: "0x6080",
        valueWei: 0n,
        gasLimit: 500_000n,
        maxFeePerGasWei: 2_000_000_000n,
        maxPriorityFeePerGasWei: 1_000_000_000n,
      },
      {
        deploymentAttemptId: attemptId,
        organizationId: fx.org.chainOpsTeam.id,
        projectId,
        runId,
        artifactId: m1Ids.escrowArtifact,
        expectedWalletAddress: address,
        walletGeneration: 1,
        actorUserId: fx.user.developer.id,
        correlationId: "019ae000-0000-7000-8000-000000000c21" as CorrelationId,
      },
    );
  }

  it("[BR-022] a human approval signs on Local and on Sepolia", async () => {
    const run = await db.withTransaction((tx) => seedApprovalFixtureRun(tx, 9_001));
    await finalize(run.runId, 9_001, true);
    await decide(run.runId, "approve");

    await expect(sign(run.runId, "local_hardhat")).resolves.toMatchObject({ from: address });
    await expect(sign(run.runId, "sepolia")).resolves.toMatchObject({ from: address });
  });

  it("[BR-022] an automatic approval signs on Local only, and a later rejection stops both", async () => {
    await finalize(m1Ids.run128, 128, false);
    await expect(sign(m1Ids.run128, "local_hardhat")).resolves.toMatchObject({ from: address });
    await expect(sign(m1Ids.run128, "sepolia")).rejects.toMatchObject({
      reason: "APPROVAL_SOURCE_NOT_ALLOWED",
    });

    await decide(m1Ids.run128, "reject");

    for (const target of ["local_hardhat", "sepolia"] as const) {
      await expect(sign(m1Ids.run128, target)).rejects.toMatchObject({
        reason: "APPROVAL_NOT_VALID",
      });
    }
  });
});
