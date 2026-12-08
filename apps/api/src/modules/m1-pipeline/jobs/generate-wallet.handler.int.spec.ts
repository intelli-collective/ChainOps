import { ConfigService } from "@nestjs/config";
import type { EnvironmentId, JobId, m1, ProjectId } from "@chainops/contracts";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { privateKeyToAccount } from "viem/accounts";
import { describe, expect, it, vi } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { realAudit } from "../../../../test/support/m5/audit-real.js";
import { seedLifecycleProjects } from "../../../../test/support/m5/lifecycle-real.js";
import { realPermissions, seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { assertDeliveredTwice } from "../../../../test/support/queue/assert-delivered-twice.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { NonRetryableJobError } from "../../../platform/errors/platform.error.js";
import { EnvironmentsService } from "../application/environments.service.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { EnvironmentsRepository } from "../infra/environments.repository.js";
import { deployerWallets } from "../infra/tables/deployer-wallets.table.js";
import { WalletKeyEncryptionService } from "../infra/wallet-key-encryption.service.js";
import { GenerateWalletHandler } from "./generate-wallet.handler.js";

const INSTALL_ID = "00000000-0000-4000-8000-000000000000";
const ORG_ID = fx.org.chainOpsTeam.id;
const PROJECT_ID = fx.project.chainVault.id;
const PM_CTX = { ...userCtx(fx.user.pm.id), organizationId: ORG_ID, projectId: PROJECT_ID };
const ARCHIVED_ID = "019ae000-0000-7000-8000-0000000141a1" as ProjectId;
const DELETED_ID = "019ae000-0000-7000-8000-0000000141d1" as ProjectId;

function makeDb(tx: Tx): DatabaseService {
  return {
    withTransaction: <T>(op: (t: Tx) => Promise<T>) => op(tx),
  } as unknown as DatabaseService;
}

/** Creates a Sepolia environment through the real service and returns the job it enqueued. */
async function sepoliaJob(tx: Tx): Promise<m1.JobContext<"m1.generate-wallet">> {
  const config = new ConfigService({
    CHAINOPS_INSTALL_ID: INSTALL_ID,
    CHAINOPS_DATA_KEY: randomBytes(32).toString("base64"),
  });
  const sendInTx = vi.fn().mockResolvedValue("019ae000-0000-7000-8000-000000000a02");
  const service = new EnvironmentsService(
    makeDb(tx),
    new EnvironmentsRepository(),
    new DataEncryptionService(config),
    config,
    realPermissions(tx),
    realAudit(tx),
    { sendInTx } as unknown as m1.QueueService,
    { readChainId: () => Promise.resolve(11155111n) },
    () => Promise.resolve([{ address: "93.184.216.34" }]),
  );
  const created = await service.createEnvironment(PM_CTX, ORG_ID, PROJECT_ID, {
    name: "Sepolia",
    network: "sepolia",
    rpcUrl: "https://rpc.example.invalid/v3/<SEPOLIA_RPC_KEY>",
  });
  if (!created.ok) throw new Error(`environment not created: ${created.error.code}`);
  const [, , data] = sendInTx.mock.calls[0] as [
    Tx,
    string,
    m1.JobContext<"m1.generate-wallet">["data"],
  ];
  return {
    id: "019ae000-0000-7000-8000-000000000a02" as JobId,
    queue: "m1.generate-wallet",
    data,
    retryCount: 0,
  };
}

function makeHandler(tx: Tx) {
  const encryption = new WalletKeyEncryptionService(
    new ConfigService({
      CHAINOPS_INSTALL_ID: INSTALL_ID,
      CHAINOPS_WALLET_KEY: randomBytes(32).toString("base64"),
    }),
  );
  const handler = new GenerateWalletHandler(
    { register: vi.fn() } as unknown as m1.QueueService,
    realPermissions(tx),
    makeDb(tx),
    encryption,
  );
  return { handler, encryption };
}

const walletsOf = (tx: Tx, environmentId: EnvironmentId) =>
  tx.select().from(deployerWallets).where(eq(deployerWallets.environmentId, environmentId));

describe("GenerateWalletHandler (T-M1-026)", () => {
  it("[AC-T-M1-026] [TST-08] job delivered twice gives exactly one wallet", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const job = await sepoliaJob(tx);
      const { handler } = makeHandler(tx);

      await assertDeliveredTwice(
        (j) => handler.handle(j),
        job,
        () => walletsOf(tx, job.data.environmentId),
      );
      const rows = await walletsOf(tx, job.data.environmentId);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ generation: 1, keySource: "generated", status: "active" });
    }));

  it("[AC-T-M1-026] stores the key only as ciphertext bound to the wallet row", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const job = await sepoliaJob(tx);
      const { handler, encryption } = makeHandler(tx);
      await handler.handle(job);

      const [row] = await walletsOf(tx, job.data.environmentId);
      expect(row?.privateKeyCiphertext).toMatch(/^v1\.k1\./);
      const aad = {
        table: "pipeline.deployer_wallets",
        column: "private_key_ciphertext",
        rowId: row!.id,
      };
      const privateKey = encryption.decrypt(aad, row!.privateKeyCiphertext!).toString("utf8");
      expect(row!.privateKeyCiphertext).not.toContain(privateKey.slice(2));
      expect(privateKeyToAccount(privateKey as `0x${string}`).address).toBe(row!.address);

      // Moving the ciphertext to another row (other AAD) must fail to decrypt.
      expect(() =>
        encryption.decrypt({ ...aad, rowId: job.data.environmentId }, row!.privateKeyCiphertext!),
      ).toThrow();
    }));

  it("[AC-T-M1-026] refuses an archived or deleted project and a wrong system actor, writing no wallet", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      await seedLifecycleProjects(tx, { archived: ARCHIVED_ID, deleted: DELETED_ID });
      const job = await sepoliaJob(tx);
      const { handler } = makeHandler(tx);

      for (const projectId of [ARCHIVED_ID, DELETED_ID]) {
        await expect(
          handler.handle({ ...job, data: { ...job.data, projectId } }),
        ).rejects.toBeInstanceOf(NonRetryableJobError);
      }
      await expect(
        handler.handle({
          ...job,
          data: { ...job.data, actor: { kind: "system", component: "m1.run-executor" } },
        }),
      ).rejects.toBeInstanceOf(NonRetryableJobError);

      expect(await walletsOf(tx, job.data.environmentId)).toHaveLength(0);
    }));
});
