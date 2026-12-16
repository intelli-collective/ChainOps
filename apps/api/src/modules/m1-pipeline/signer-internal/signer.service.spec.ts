// ADR-017 rule 3.2: one test per refusal, each with its audit event; plus both key sources.
import type {
  Address,
  CorrelationId,
  DeploymentAttemptId,
  m1,
  m4,
  SignerRefusalCode,
} from "@chainops/contracts";
import type { ConfigService } from "@nestjs/config";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { recoverTransactionAddress } from "viem";
import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { signerContract } from "../../../../test/support/m1/signer-contract.js";
import { DeploymentAttemptPortStandIn } from "../../../../test/support/stand-ins/m2/attempt-port.stand-in.js";
import { ProjectLifecycleStandIn } from "../../../../test/support/stand-ins/m5/project-lifecycle.stand-in.js";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import type { EnvironmentsRepository } from "../infra/environments.repository.js";
import { WalletKeyEncryptionService } from "../infra/wallet-key-encryption.service.js";
import { SignerService } from "./signer.service.js";
import {
  hardhatAccount0Address,
  localWalletId,
  m1Ids,
} from "../../../../test/support/stand-ins/m1/index.js";

const signerAttemptId = "019ae000-0000-7000-8000-000000510001" as DeploymentAttemptId;

interface SignerHarnessOptions {
  readonly wallet?: Record<string, unknown> | null;
  readonly environment?: Record<string, unknown>;
  readonly archived?: boolean;
  readonly deleted?: boolean;
  readonly gateReadFails?: boolean;
  readonly awaiting?: boolean;
  readonly journaledNonce?: bigint | null;
  readonly denial?: m4.GateAnswer["denialReasons"][number]["code"];
  readonly artifact?: Partial<m1.DeployableArtifact> | null;
}

const config = {
  getOrThrow: (name: string) =>
    name === "CHAINOPS_INSTALL_ID" ? "test-install" : Buffer.alloc(32, 7).toString("base64"),
  get: () => undefined,
} as unknown as ConfigService;

const signerEncryption = () => new WalletKeyEncryptionService(config);

function signerHarness(options: SignerHarnessOptions = {}) {
  const audited: Array<{ action: string; details: Record<string, unknown> }> = [];
  const env = {
    id: m1Ids.localEnvironment,
    projectId: fx.project.chainVault.id,
    network: "local_hardhat",
    chainId: 31337n,
    ...options.environment,
  };
  const wallet =
    options.wallet === null
      ? null
      : {
          id: localWalletId,
          address: hardhatAccount0Address,
          generation: 1,
          keySource: "builtin",
          privateKeyCiphertext: null,
          ...options.wallet,
        };
  const service = new SignerService(
    { withTransaction: (run: (tx: unknown) => unknown) => run({}) } as unknown as DatabaseService,
    {
      findWithActiveWalletInTx: (_tx: unknown, id: string) =>
        Promise.resolve(id === env.id ? { env, wallet } : undefined),
    } as unknown as EnvironmentsRepository,
    signerEncryption(),
    {
      getDeployableArtifact: () =>
        Promise.resolve(
          options.artifact === null
            ? { ok: false, error: { code: "M1_ARTIFACT_INTEGRITY_FAILED" } }
            : {
                ok: true,
                value: {
                  artifactId: m1Ids.escrowArtifact,
                  runId: m1Ids.run128,
                  projectId: fx.project.chainVault.id,
                  creationBytecode: "0x6080",
                  abi: [],
                  ...options.artifact,
                },
              },
        ),
    } as unknown as m1.ArtifactReadService,
    new DeploymentAttemptPortStandIn({
      awaitingSignatureIds: options.awaiting === false ? [] : [signerAttemptId],
      journaledNonces:
        options.journaledNonce === null
          ? new Map()
          : new Map([
              [
                signerAttemptId,
                {
                  environmentId: m1Ids.localEnvironment,
                  projectId: env.projectId as never,
                  nonce: options.journaledNonce ?? 0n,
                },
              ],
            ]),
    }),
    {
      checkRunForTarget: () =>
        Promise.resolve(
          options.gateReadFails
            ? { ok: false, error: { code: "PLATFORM_NOT_FOUND" } }
            : {
                ok: true,
                value: {
                  allowed: !options.denial,
                  denialReasons: options.denial ? [{ code: options.denial, message: "" }] : [],
                },
              },
        ),
    } as unknown as m4.DeploymentGate,
    new ProjectLifecycleStandIn([
      [
        fx.project.chainVault.id,
        options.deleted ? "deleted" : options.archived ? "archived" : "active",
      ],
    ]),
    {
      recordStandalone: (_ctx: unknown, event: (typeof audited)[number]) => {
        audited.push(event);
        return Promise.resolve("audit-id");
      },
    } as never,
  );
  return { service, audited };
}

const tx: m1.UnsignedCreationTx = {
  chainId: 31337,
  nonce: 0n,
  data: "0x6080604052",
  valueWei: 0n,
  gasLimit: 500_000n,
  maxFeePerGasWei: 2_000_000_000n,
  maxPriorityFeePerGasWei: 1_000_000_000n,
};
const ctx: m1.SignerCallContext = {
  deploymentAttemptId: signerAttemptId,
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  runId: m1Ids.run128,
  artifactId: m1Ids.escrowArtifact,
  expectedWalletAddress: hardhatAccount0Address,
  walletGeneration: 1,
  actorUserId: fx.user.approverDeveloper.id,
  correlationId: "019ae000-0000-7000-8000-000000000c20" as CorrelationId,
};

type Case = [
  string,
  SignerRefusalCode,
  SignerHarnessOptions,
  Partial<m1.UnsignedCreationTx>?,
  Partial<m1.SignerCallContext>?,
];

const refusals: Case[] = [
  ["another project's environment", "ENVIRONMENT_NOT_FOUND", { environment: { projectId: "x" } }],
  ["an archived project", "PROJECT_ARCHIVED", { archived: true }],
  ["a deleted project", "ENVIRONMENT_NOT_FOUND", { deleted: true }],
  ["an attempt not awaiting", "ATTEMPT_NOT_AWAITING_SIGNATURE", { awaiting: false }],
  ["no journaled nonce", "ATTEMPT_NOT_AWAITING_SIGNATURE", { journaledNonce: null }],
  ["a gate that cannot answer", "APPROVAL_NOT_VALID", { gateReadFails: true }],
  ["a rejected run", "APPROVAL_NOT_VALID", { denial: "APPROVAL_REJECTED" }],
  ["a system approval", "APPROVAL_SOURCE_NOT_ALLOWED", { denial: "AUTO_APPROVAL_LOCAL_ONLY" }],
  ["a run off main", "RUN_NOT_MAIN", { denial: "NOT_RELEASE_BRANCH" }],
  ["a network and chain mismatch", "NETWORK_NOT_ALLOWED", { environment: { chainId: 1n } }],
  ["another chain ID", "CHAIN_MISMATCH", {}, { chainId: 11155111 }],
  ["a `to` address", "NOT_CONTRACT_CREATION", {}, { to: "0x0" } as never],
  ["a changed artifact file", "ARTIFACT_MISMATCH", { artifact: null }],
  ["an artifact of another run", "ARTIFACT_MISMATCH", { artifact: { runId: "x" as never } }],
  ["other bytecode", "ARTIFACT_MISMATCH", {}, { data: "0x00" }],
  ["value to a non-payable constructor", "VALUE_NOT_ALLOWED", {}, { valueWei: 1n }],
  ["gas above the cap", "GAS_LIMIT_EXCEEDED", {}, { gasLimit: 30_000_001n }],
  ["another nonce", "NONCE_MISMATCH", { journaledNonce: 5n }],
  ["a retired wallet generation", "WALLET_MISMATCH", {}, {}, { walletGeneration: 2 }],
  [
    "a key that is not the wallet's address",
    "WALLET_MISMATCH",
    { wallet: { address: "0x000000000000000000000000000000000000dead" } },
    {},
    { expectedWalletAddress: "0x000000000000000000000000000000000000dead" as Address },
  ],
  ["a generated wallet with no key", "SIGNER_UNAVAILABLE", { wallet: { keySource: "generated" } }],
  [
    "the public test key on Sepolia",
    "SIGNER_UNAVAILABLE",
    { environment: { network: "sepolia", chainId: 11155111n } },
    { chainId: 11155111 },
  ],
  [
    "an unreadable key",
    "DECRYPTION_FAILED",
    { wallet: { keySource: "generated", privateKeyCiphertext: "broken" } },
  ],
];

signerContract("real", () => signerHarness().service);

describe("signer (ADR-017)", () => {
  it.each(refusals)("[AC-#239] refuses %s", async (_name, reason, options, txPatch, ctxPatch) => {
    const { service, audited } = signerHarness(options);
    await expect(
      service.signTransaction(
        m1Ids.localEnvironment,
        { ...tx, ...txPatch },
        { ...ctx, ...ctxPatch },
      ),
    ).rejects.toMatchObject({ reason });
    expect(audited).toEqual([
      expect.objectContaining({
        action: "m1.signer.signing_refused",
        details: expect.objectContaining({ reason }) as unknown,
      }),
    ]);
  });

  it("[AC-#213] signs with a generated wallet's encrypted key", async () => {
    const key = generatePrivateKey();
    const address = privateKeyToAccount(key).address.toLowerCase() as Address;
    const privateKeyCiphertext = signerEncryption().encrypt(
      {
        table: "pipeline.deployer_wallets",
        column: "private_key_ciphertext",
        rowId: localWalletId,
      },
      key,
    );
    const { service, audited } = signerHarness({
      wallet: { address, keySource: "generated", privateKeyCiphertext },
    });

    const signed = await service.signTransaction(m1Ids.localEnvironment, tx, {
      ...ctx,
      expectedWalletAddress: address,
    });

    const recovered = await recoverTransactionAddress({
      serializedTransaction: signed.rawTransaction as `0x02${string}`,
    });
    expect(recovered.toLowerCase()).toBe(address);
    expect(audited.map((event) => event.action)).toEqual(["m1.signer.transaction_signed"]);
    expect(JSON.stringify(audited)).not.toContain(key.slice(2));
  });
});
