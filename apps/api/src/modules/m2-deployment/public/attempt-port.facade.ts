// C-022 — DeploymentAttemptPort for M1 (ADR-017 rules 1.4, 4.7; ADR-025 rule 9.2).
import { Injectable } from "@nestjs/common";
import type {
  Address,
  CallContext,
  ChainId,
  DeploymentAttemptId,
  EnvironmentId,
  m2,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { DeploymentsRepository } from "../infra/deployments.repository.js";

@Injectable()
export class AttemptPortFacade implements m2.DeploymentAttemptPort {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: DeploymentsRepository,
  ) {}

  async isAwaitingSignature(
    ctx: CallContext,
    deploymentAttemptId: DeploymentAttemptId,
  ): Promise<boolean> {
    if (ctx.projectId === undefined) return false;
    const row = await this.db.withTransaction((tx) =>
      this.repo.findByProjectAndIdInTx(tx, ctx.projectId!, deploymentAttemptId),
    );
    if (!row) return false;
    return row.status === "pending" && row.stage === "queued" && row.rawSignedTx === null;
  }

  async getJournaledNonce(
    ctx: CallContext,
    environmentId: EnvironmentId,
    deploymentAttemptId: DeploymentAttemptId,
  ): Promise<bigint | null> {
    if (ctx.projectId === undefined) return null;
    const row = await this.db.withTransaction((tx) =>
      this.repo.findByProjectAndIdInTx(tx, ctx.projectId!, deploymentAttemptId),
    );
    return row?.environmentId === environmentId ? row.nonce : null;
  }

  async hasUnresolvedForWallet(
    _ctx: CallContext,
    chainId: ChainId,
    address: Address,
  ): Promise<boolean> {
    return this.db.withTransaction((tx) =>
      this.repo.hasUnresolvedForWalletInTx(tx, chainId, address),
    );
  }
}
