// `m2.confirm-deployment` (ADR-025 rules 3-4, LATER-M2-001). Worker handler that polls receipts
// through M1's RPC client, updates `deploy.transactions`, and finalizes attempts in one transaction.
import { Inject, Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import {
  type BlockNumberString,
  type CallContext,
  confirmationsOf,
  isConfirmed,
  links,
  m1,
  m5,
  type Network,
} from "@chainops/contracts";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { deploymentConfirmedEventId } from "../domain/deployment-confirmed-event-id.js";
import { deploymentFailedEventId } from "../domain/deployment-failed-event-id.js";
import { type DeploymentRow, DeploymentsRepository } from "../infra/deployments.repository.js";

const QUEUE = "m2.confirm-deployment";

const NETWORK_LABEL: Readonly<Record<Network, string>> = {
  local_hardhat: "Local Hardhat",
  sepolia: "Sepolia",
};

// ASSUMPTION: poll intervals and missing-receipt timeouts follow LATER-M2-001 defaults.
const POLL_DELAY_SECONDS: Readonly<Record<Network, number>> = {
  local_hardhat: 2,
  sepolia: 10,
};
const UNKNOWN_TIMEOUT_MS: Readonly<Record<Network, number>> = {
  local_hardhat: 30_000,
  sepolia: 15 * 60_000,
};

type Job = m1.JobContext<"m2.confirm-deployment">;

@Injectable()
export class ConfirmDeploymentHandler implements OnModuleInit {
  private readonly logger = new Logger(ConfirmDeploymentHandler.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly repo: DeploymentsRepository,
    @Inject(m1.ENVIRONMENT_READ_SERVICE)
    private readonly environments: m1.EnvironmentReadService,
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
    const ctx = await this.permissions.forJob(job.data, "system.deployment.confirm");
    const row = await this.find(job.data);
    if (!isConfirmable(row) || row.txHash === null) return;

    const polled = await this.pollChain(ctx, row);
    if (!polled.ok) {
      await this.handleMissingOrRpcError(ctx, job.data, row);
      return;
    }

    const { receipt, confirmations, confirmed } = polled;
    if (receipt.status === "reverted") {
      await this.finalizeReverted(ctx, row, receipt, confirmations);
      return;
    }

    if (confirmed) {
      await this.finalizeConfirmed(ctx, row, receipt, confirmations);
      return;
    }

    // A successful receipt still collecting confirmations never becomes unknown.
    await this.db.withTransaction(async (tx) => {
      const updated = await this.repo.recordConfirmingInTx(tx, row, { receipt, confirmations });
      if (!updated) return;
      await this.enqueueNextPollInTx(tx, job.data, row.network);
    });
  }

  async recover(job: m1.DeadLetterContext<"m2.confirm-deployment">): Promise<void> {
    const ctx = await this.permissions.forJob(
      { ...job.data, actor: { kind: "system", component: "m2.reconciler" } },
      "system.deployment.reconcile",
    );
    const row = await this.find(job.data);
    if (!isConfirmable(row)) return;
    await this.markUnknownAndReconcile(ctx, row);
  }

  private async pollChain(
    ctx: CallContext,
    row: DeploymentRow,
  ): Promise<
    | { ok: false }
    | {
        ok: true;
        receipt: m1.RpcReceipt;
        confirmations: bigint;
        confirmed: boolean;
      }
  > {
    try {
      const envResult = await this.environments.getDescriptor(ctx, row.environmentId);
      if (!envResult.ok) return { ok: false };
      const requiredConfirmations = BigInt(envResult.value.confirmations);

      const rpcResult = await this.rpcFactory.clientFor(ctx, row.environmentId, "deploy");
      if (!rpcResult.ok) return { ok: false };

      const receipt = await rpcResult.value.getTransactionReceipt(row.txHash!);
      if (receipt === null) return { ok: false };

      const head = await rpcResult.value.getBlockNumber();
      const confirmations = confirmationsOf(head, receipt.blockNumber);
      const confirmed =
        receipt.status === "success" &&
        isConfirmed(head, receipt.blockNumber, requiredConfirmations);
      return { ok: true, receipt, confirmations, confirmed };
    } catch (error) {
      const errorName = error instanceof Error ? error.name : "UnknownError";
      this.logger.warn(`pollChain failed for attempt ${row.id}: ${errorName}`);
      return { ok: false };
    }
  }

  private async finalizeConfirmed(
    ctx: CallContext,
    row: DeploymentRow,
    receipt: m1.RpcReceipt,
    confirmations: bigint,
  ): Promise<void> {
    const txHash = row.txHash!;
    if (receipt.contractAddress === null) {
      throw new Error(`Confirmed receipt for attempt ${row.id} is missing contractAddress`);
    }
    const contractAddress = receipt.contractAddress;
    const contractName = row.contractName || "Contract";

    await this.db.withTransaction(async (tx) => {
      const confirmed = await this.repo.markConfirmedInTx(tx, row, { receipt, confirmations });
      if (!confirmed) return;

      await this.audit.recordInTx(tx, ctx, {
        action: "m2.deployment.confirmed",
        resource: { type: "deployment", id: row.id },
        organizationId: ctx.organizationId,
        projectId: row.projectId,
        details: {
          deploymentAttemptId: row.id,
          txHash,
          contractAddress,
          blockNumber: String(receipt.blockNumber) as BlockNumberString,
          confirmations: Number(confirmations),
        },
        detailsSchemaVersion: 1,
      });

      await this.notifications.publishInTx(tx, ctx, {
        eventId: deploymentConfirmedEventId(row.id),
        type: "deployment.confirmed",
        organizationId: ctx.organizationId,
        projectId: row.projectId,
        resource: { type: "deployment", id: row.id },
        hints: { deployerUserId: row.requestedByUserId },
        display: {
          title: "Deployment confirmed",
          body: `${contractName} deployed on ${NETWORK_LABEL[row.network]}.`,
        },
        // ASSUMPTION: job has no organization slug for a deployment link, same as deployment.failed.
        link: links.notifications(),
        data: {
          deploymentAttemptId: row.id,
          runId: row.runId,
          environmentId: row.environmentId,
          network: row.network,
          contractName,
          contractAddress,
          txHash,
        },
      });

      await this.queue.sendInTx(
        tx,
        "m2.sync-registry",
        {
          v: 1,
          correlationId: ctx.correlationId,
          actor: { kind: "system", component: "m2.registry-sync" },
          orgId: ctx.organizationId,
          projectId: row.projectId,
          deploymentAttemptId: row.id,
        },
        { singletonKey: row.id },
      );
    });
  }

  private async finalizeReverted(
    ctx: CallContext,
    row: DeploymentRow,
    receipt: m1.RpcReceipt,
    confirmations: bigint,
  ): Promise<void> {
    const txHash = row.txHash!;
    const contractName = row.contractName || "Contract";

    await this.db.withTransaction(async (tx) => {
      const failed = await this.repo.markRevertedInTx(
        tx,
        row,
        { receipt, confirmations },
        "Transaction reverted.",
      );
      if (!failed) return;

      await this.audit.recordInTx(tx, ctx, {
        action: "m2.deployment.failed",
        resource: { type: "deployment", id: row.id },
        organizationId: ctx.organizationId,
        projectId: row.projectId,
        details: {
          deploymentAttemptId: row.id,
          failureReason: "reverted",
          txHash,
        },
        detailsSchemaVersion: 1,
      });

      await this.notifications.publishInTx(tx, ctx, {
        eventId: deploymentFailedEventId(row.id),
        type: "deployment.failed",
        organizationId: ctx.organizationId,
        projectId: row.projectId,
        resource: { type: "deployment", id: row.id },
        hints: { deployerUserId: row.requestedByUserId },
        display: {
          title: "Deployment failed",
          body: `Deploying ${contractName} failed.`,
        },
        link: links.notifications(),
        data: {
          deploymentAttemptId: row.id,
          runId: row.runId,
          environmentId: row.environmentId,
          network: row.network,
          contractName,
          failureReason: "reverted",
          txHash,
        },
      });
    });
  }

  private async handleMissingOrRpcError(
    ctx: CallContext,
    payload: Job["data"],
    row: DeploymentRow,
  ): Promise<void> {
    const submittedAtMs = (row.submittedAt ?? row.createdAt).getTime();
    if (
      row.stage !== "confirming" &&
      Date.now() - submittedAtMs >= UNKNOWN_TIMEOUT_MS[row.network]
    ) {
      await this.markUnknownAndReconcile(ctx, row);
      return;
    }

    await this.db.withTransaction(async (tx) => {
      const current = await this.repo.findByProjectAndIdInTx(tx, row.projectId, row.id);
      if (!isConfirmable(current)) return;
      await this.enqueueNextPollInTx(tx, payload, row.network);
    });
  }

  private async markUnknownAndReconcile(ctx: CallContext, row: DeploymentRow): Promise<void> {
    await this.db.withTransaction(async (tx) => {
      const unknown = await this.repo.markSubmittedOrConfirmingUnknownInTx(tx, row);
      if (!unknown) return;
      await this.queue.sendInTx(
        tx,
        "m2.reconcile-deployment",
        {
          v: 1,
          correlationId: ctx.correlationId,
          actor: { kind: "system", component: "m2.reconciler" },
          orgId: ctx.organizationId,
          projectId: row.projectId,
          deploymentAttemptId: row.id,
        },
        { singletonKey: row.id },
      );
    });
  }

  private async enqueueNextPollInTx(tx: Tx, payload: Job["data"], network: Network): Promise<void> {
    // ASSUMPTION: omit singletonKey on self-re-enqueue so pg-boss does not drop the follow-up job
    // while the current job is still active; CAS idempotency prevents duplicate state changes.
    await this.queue.sendInTx(tx, QUEUE, payload, {
      startAfterSeconds: POLL_DELAY_SECONDS[network],
    });
  }

  private find(data: Job["data"]): Promise<DeploymentRow | undefined> {
    return this.db.withTransaction((tx) =>
      this.repo.findByProjectAndIdInTx(tx, data.projectId, data.deploymentAttemptId),
    );
  }
}

function isConfirmable(row: DeploymentRow | undefined): row is DeploymentRow {
  return (
    row !== undefined &&
    row.status === "pending" &&
    (row.stage === "submitted" || row.stage === "confirming")
  );
}
