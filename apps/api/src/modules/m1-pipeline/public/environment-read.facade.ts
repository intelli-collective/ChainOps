// C-018 — Environment and wallet reads (ADR-016 rule 5.1, ADR-028 rule 7).
import { Injectable } from "@nestjs/common";
import type {
  Address,
  CallContext,
  ChainId,
  EnvironmentId,
  m1,
  ProjectId,
  Result,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import {
  EnvironmentsRepository,
  type EnvironmentWithWallet,
} from "../infra/environments.repository.js";

function toDescriptor(record: EnvironmentWithWallet): m1.EnvironmentDescriptor {
  const { env, wallet } = record;
  return {
    id: env.id,
    projectId: env.projectId,
    name: env.name,
    network: env.network,
    chainId: Number(env.chainId) as ChainId,
    confirmations: env.confirmations,
    explorerUrl: env.explorerUrl,
    watcherAutoStart: env.isWatcherAutoStart,
    walletAddress: (wallet?.address ?? null) as Address | null,
    walletGeneration: wallet?.generation ?? 0,
    connectionStatus: env.connectionStatus,
    deploymentRulesSummary: env.deployRuleSummary,
  };
}

function notFound(): Result<never> {
  return fail("notFound", "PLATFORM_NOT_FOUND", "Environment not found.");
}

@Injectable()
export class EnvironmentReadFacade implements m1.EnvironmentReadService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: EnvironmentsRepository,
  ) {}

  async getDescriptor(
    ctx: CallContext,
    environmentId: EnvironmentId,
  ): Promise<Result<m1.EnvironmentDescriptor>> {
    const record = await this.db.withTransaction((tx) =>
      this.repo.findWithActiveWalletInTx(tx, environmentId),
    );
    if (!record) return notFound();
    if (ctx.projectId !== undefined && record.env.projectId !== ctx.projectId) {
      return notFound();
    }
    return ok(toDescriptor(record));
  }

  async listForProject(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<m1.EnvironmentDescriptor>> {
    // ASSUMPTION: when ctx carries a projectId, reads outside that project return an empty list (matches RunReadServiceImpl).
    if (ctx.projectId !== undefined && ctx.projectId !== projectId) {
      return [];
    }
    const records = await this.db.withTransaction((tx) =>
      this.repo.listWithActiveWalletByProjectInTx(tx, projectId),
    );
    return records.map(toDescriptor);
  }

  getBalance(): Promise<Result<m1.WalletBalance>> {
    return Promise.reject(new Error("getBalance implemented in step 2"));
  }
}
