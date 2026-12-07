// `m1.generate-wallet` (Jobs-and-Events). Worker only: the only holder of CHAINOPS_WALLET_KEY.
import { Inject, Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { m1, m5, QUEUE_PAYLOAD_SCHEMAS } from "@chainops/contracts";
import { randomUUID } from "node:crypto";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { deployerWallets } from "../infra/tables/deployer-wallets.table.js";
import { WalletKeyEncryptionService } from "../infra/wallet-key-encryption.service.js";

@Injectable()
export class GenerateWalletHandler implements OnModuleInit {
  private readonly logger = new Logger(GenerateWalletHandler.name);

  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly db: DatabaseService,
    private readonly encryption: WalletKeyEncryptionService,
  ) {}

  onModuleInit(): void {
    this.queue.register("m1.generate-wallet", (job) => this.handle(job));
  }

  async handle(job: m1.JobContext<"m1.generate-wallet">): Promise<void> {
    const payload = QUEUE_PAYLOAD_SCHEMAS["m1.generate-wallet"].parse(job.data);
    // JOB-10: throws NonRetryableJobError on denial (archived/deleted project, wrong actor).
    await this.permissions.forJob(payload, "system.wallet.generate");

    // The AAD binds the ciphertext to this row's ID, so it cannot be moved to another row (ADR-016 r2).
    const walletId = randomUUID();
    const privateKey = generatePrivateKey();
    const { address } = privateKeyToAccount(privateKey);
    const ciphertext = this.encryption.encrypt(
      { table: "pipeline.deployer_wallets", column: "private_key_ciphertext", rowId: walletId },
      privateKey,
    );

    // Idempotency (Jobs-and-Events): unique (environment_id, generation); an existing row = done.
    const inserted = await this.db.withTransaction((tx) =>
      tx
        .insert(deployerWallets)
        .values({
          id: walletId,
          environmentId: payload.environmentId,
          projectId: payload.projectId,
          address,
          generation: payload.walletGeneration,
          keySource: "generated",
          privateKeyCiphertext: ciphertext,
          status: "active",
        })
        .onConflictDoNothing({
          target: [deployerWallets.environmentId, deployerWallets.generation],
        })
        .returning({ id: deployerWallets.id }),
    );

    if (inserted.length === 1) {
      this.logger.log(
        `deployer wallet ${address} generation ${payload.walletGeneration} created for environment ${payload.environmentId}`,
      );
    } else {
      this.logger.log(
        `deployer wallet generation ${payload.walletGeneration} already exists for environment ${payload.environmentId}`,
      );
    }
  }
}
