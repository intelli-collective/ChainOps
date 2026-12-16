// C-021 `m2.submit-deployment` (ADR-017 rule 4.4, ADR-025 rule 4). Worker only, and the only file
// allowed to import the signer (R8), so the module that wires it in is defined here too.
//
// Order: re-check, journal the nonce, sign, store the signed bytes, broadcast, mark Submitted.
// Stored bytes are only ever re-sent, never signed again. An expected refusal completes the job, so
// it never holds the wallet's queue key; an unexpected error dead-letters it, and `recover` settles it.
import {
  type DynamicModule,
  Inject,
  Injectable,
  Module,
  type ModuleMetadata,
  type OnModuleInit,
} from "@nestjs/common";
import {
  type BlockedBeforeSigningDetail,
  type CallContext,
  type DeploymentFailureReason,
  type Hex,
  type JobEnvelope,
  links,
  m1,
  m5,
  type TxHash,
  type Uint64String,
} from "@chainops/contracts";
import { encodeDeployData } from "viem";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { NonRetryableJobError, SignerError } from "../../../platform/errors/platform.error.js";
import { SIGNER, SignerModule } from "../../m1-pipeline/signer-internal/index.js";
import { PresignRecheckService } from "../application/presign-recheck.service.js";
import { DeploymentModule } from "../deployment.module.js";
import { deploymentFailedEventId } from "../domain/deployment-failed-event-id.js";
import { type DeploymentRow, DeploymentsRepository } from "../infra/deployments.repository.js";

const QUEUE = "m2.submit-deployment";

type Job = m1.JobContext<"m2.submit-deployment">;

@Injectable()
export class SubmitDeploymentHandler implements OnModuleInit {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: DeploymentsRepository,
    private readonly recheck: PresignRecheckService,
    @Inject(SIGNER) private readonly signer: m1.Signer,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m1.RPC_CLIENT_FACTORY) private readonly rpcFactory: m1.RpcClientFactory,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m5.NOTIFICATION_SERVICE) private readonly notifications: m5.NotificationService,
  ) {}

  onModuleInit(): void {
    this.queue.register(QUEUE, (job) => this.handle(job));
    this.queue.onDeadLetter(QUEUE, (job) => this.recover(job));
  }

  async handle(job: Job): Promise<void> {
    let ctx: CallContext;
    try {
      ctx = await this.permissions.forJob(job.data, "system.deployment.submit");
    } catch (error) {
      if (!(error instanceof NonRetryableJobError)) throw error;
      // An archived or deleted project: the attempt must not stay Pending.
      await this.refuse(contextOf(job.data), job.data, error.message);
      return;
    }

    const row = await this.find(job.data);
    if (!row || row.status !== "pending" || row.stage !== "queued") return;
    // Signed on an earlier delivery: send the same bytes again (ADR-025 rule 4.3).
    if (row.rawSignedTx !== null) return this.send(ctx, row);

    const requester: CallContext = {
      ...ctx,
      actor: { kind: "user", userId: row.requestedByUserId },
    };
    const checked = await this.recheck.check(requester, row);
    if (!checked.ok) return this.fail(ctx, row, "blocked_before_signing", checked.code);

    if (!(await this.inTx((tx) => this.repo.journalNonceInTx(tx, row, checked.nonce)))) return;

    let signed: m1.SignedTx;
    try {
      signed = await this.signer.signTransaction(
        row.environmentId,
        {
          chainId: Number(row.chainId) as m1.UnsignedCreationTx["chainId"],
          nonce: checked.nonce,
          data: encodeDeployData({
            abi: checked.artifact.abi,
            bytecode: checked.artifact.creationBytecode,
            args: row.constructorArgs as unknown[],
          }),
          valueWei: row.valueWei,
          gasLimit: row.gasLimit,
          maxFeePerGasWei: row.maxFeePerGasWei,
          maxPriorityFeePerGasWei: row.maxPriorityFeePerGasWei,
        },
        {
          deploymentAttemptId: row.id,
          organizationId: ctx.organizationId,
          projectId: row.projectId,
          runId: row.runId,
          artifactId: row.artifactId,
          expectedWalletAddress: row.walletAddress,
          walletGeneration: row.walletGeneration,
          actorUserId: row.requestedByUserId,
          correlationId: ctx.correlationId,
        },
      );
    } catch (error) {
      if (!(error instanceof SignerError)) throw error;
      const technical = error.code === "M1_SIGNER_UNAVAILABLE";
      return this.fail(
        ctx,
        row,
        technical ? "signing_failed" : "blocked_before_signing",
        error.reason,
      );
    }

    const stored = await this.inTx((tx) =>
      this.repo.storeSignedInTx(tx, row, signed, checked.nonce),
    );
    if (!stored) return;
    return this.send(ctx, {
      ...row,
      nonce: checked.nonce,
      rawSignedTx: signed.rawTransaction,
      txHash: signed.txHash,
    });
  }

  /** The job died or threw. Settle the attempt, then release the wallet's queue key. */
  async recover(job: m1.DeadLetterContext<"m2.submit-deployment">): Promise<void> {
    // The reconciler is allowed on an archived project: an in-flight attempt must finish.
    const ctx = await this.permissions.forJob(
      { ...job.data, actor: { kind: "system", component: "m2.reconciler" } },
      "system.deployment.reconcile",
    );
    const row = await this.find(job.data);
    if (row?.status === "pending" && row.stage === "queued") {
      if (row.rawSignedTx === null) await this.fail(ctx, row, "signing_failed", null);
      else await this.send(ctx, row);
    }
    await this.queue.deleteJob(QUEUE, job.sourceJobId);
  }

  /** Broadcasts the stored bytes. The network call is outside every transaction (BE-12). */
  private async send(ctx: CallContext, row: DeploymentRow): Promise<void> {
    const txHash = row.txHash as TxHash;
    if (!(await this.broadcast(ctx, row, row.rawSignedTx as Hex, txHash))) {
      // It may or may not have reached the network, so it is never treated as Failed (BR-019).
      await this.inTx((tx) => this.repo.markUnknownInTx(tx, row));
      return;
    }
    await this.db.withTransaction(async (tx) => {
      if (!(await this.repo.markSubmittedInTx(tx, row))) return;
      await this.audit.recordInTx(tx, ctx, {
        action: "m2.deployment.submitted",
        resource: { type: "deployment", id: row.id },
        organizationId: ctx.organizationId,
        projectId: row.projectId,
        details: {
          deploymentAttemptId: row.id,
          txHash,
          nonce: String(row.nonce) as Uint64String,
          network: row.network,
        },
        detailsSchemaVersion: 1,
      });
      await this.queue.sendInTx(
        tx,
        "m2.confirm-deployment",
        {
          v: 1,
          correlationId: ctx.correlationId,
          actor: { kind: "system", component: "m2.deployment-confirmer" },
          orgId: ctx.organizationId,
          projectId: row.projectId,
          deploymentAttemptId: row.id,
        },
        { singletonKey: row.id },
      );
    });
  }

  private async broadcast(
    ctx: CallContext,
    row: DeploymentRow,
    raw: Hex,
    txHash: TxHash,
  ): Promise<boolean> {
    try {
      const rpc = await this.rpcFactory.clientFor(ctx, row.environmentId, "deploy");
      if (!rpc.ok) return false;
      try {
        await rpc.value.sendRawTransaction(raw);
        return true;
      } catch {
        // "already known" and "nonce too low" mean the node has it (ADR-025 rule 4.4).
        return (await rpc.value.getTransactionByHash(txHash)) !== null;
      }
    } catch {
      return false;
    }
  }

  private async refuse(ctx: CallContext, data: Job["data"], reason: string): Promise<void> {
    const row = await this.find(data);
    if (!row || row.status !== "pending" || row.stage !== "queued") return;
    // Bytes from an earlier delivery may already be on the chain: leave them to recovery.
    if (row.rawSignedTx !== null) throw new NonRetryableJobError("M5_FORBIDDEN", reason);
    await this.fail(
      ctx,
      row,
      "blocked_before_signing",
      reason === "PROJECT_ARCHIVED" ? "PROJECT_ARCHIVED" : "PERMISSION_REVOKED",
    );
  }

  private async fail(
    ctx: CallContext,
    row: DeploymentRow,
    failureReason: DeploymentFailureReason,
    detailCode: BlockedBeforeSigningDetail | null,
  ): Promise<void> {
    await this.db.withTransaction(async (tx) => {
      if (!(await this.repo.markFailedInTx(tx, row, failureReason, detailCode))) return;
      await this.audit.recordInTx(tx, ctx, {
        action: "m2.deployment.failed",
        resource: { type: "deployment", id: row.id },
        organizationId: ctx.organizationId,
        projectId: row.projectId,
        details: {
          deploymentAttemptId: row.id,
          failureReason,
          ...(detailCode === null ? {} : { detailCode }),
        },
        detailsSchemaVersion: 1,
      });
      // The data schema refuses an empty name, which would roll the Failed status back.
      const contractName = row.contractName || "Contract";
      await this.notifications.publishInTx(tx, ctx, {
        eventId: deploymentFailedEventId(row.id),
        type: "deployment.failed",
        organizationId: ctx.organizationId,
        projectId: row.projectId,
        resource: { type: "deployment", id: row.id },
        hints: { deployerUserId: row.requestedByUserId },
        display: { title: "Deployment failed", body: `Deploying ${contractName} failed.` },
        // ASSUMPTION: the inbox link, as M1 and M4 use: a job has no organization slug for a
        // deployment link.
        link: links.notifications(),
        data: {
          deploymentAttemptId: row.id,
          runId: row.runId,
          environmentId: row.environmentId,
          network: row.network,
          contractName,
          failureReason,
          ...(detailCode === null ? {} : { detailCode }),
        },
      });
    });
  }

  private find(data: Job["data"]): Promise<DeploymentRow | undefined> {
    return this.inTx((tx) =>
      this.repo.findByProjectAndIdInTx(tx, data.projectId, data.deploymentAttemptId),
    );
  }

  private inTx<T>(operation: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.withTransaction(operation);
  }
}

function contextOf(data: JobEnvelope): CallContext {
  return {
    actor: data.actor,
    organizationId: data.orgId,
    correlationId: data.correlationId,
    ...(data.projectId === undefined ? {} : { projectId: data.projectId }),
  };
}

/** The M4 gate, M5 services and M1 facades come from the worker's global wiring. */
@Module({})
export class SubmitDeploymentModule {
  static withDependencies(imports: NonNullable<ModuleMetadata["imports"]> = []): DynamicModule {
    return {
      module: SubmitDeploymentModule,
      imports: [DeploymentModule, SignerModule.withDependencies([DeploymentModule, ...imports])],
      providers: [PresignRecheckService, SubmitDeploymentHandler],
    };
  }
}
