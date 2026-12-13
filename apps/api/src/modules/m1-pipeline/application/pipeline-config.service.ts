import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  Actor,
  CallContext,
  PipelineConfigVersionId,
  ProjectId,
  Result,
  RunnerNodeVersion,
} from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import {
  PipelineConfigRepository,
  type PipelineConfig,
  type PipelineConfigSettings,
} from "../infra/pipeline-config.repository.js";

type ProjectContext = CallContext & { readonly projectId: ProjectId };
type ConfigAuthorContext = ProjectContext & { readonly actor: Extract<Actor, { kind: "user" }> };

@Injectable()
export class PipelineConfigService {
  constructor(
    private readonly configs: PipelineConfigRepository,
    private readonly config: ConfigService,
  ) {}

  /**
   * Seeds config v1 inside the authorized createProject transaction (ADR-024 r6.2). Settings the
   * wizard left empty keep the Hardhat defaults.
   */
  createDefaultInTx(
    tx: Tx,
    ctx: ConfigAuthorContext,
    chosen: Partial<PipelineConfigSettings> = {},
  ): Promise<Result<PipelineConfig>> {
    return this.appendInTx(tx, ctx, 1, {
      rootDirectory: "./",
      nodeVersion: this.config.getOrThrow<RunnerNodeVersion>("CHAINOPS_RUNNER_DEFAULT_NODE"),
      installCommand: "npm ci",
      buildCommand: "npx hardhat compile",
      testCommand: "npx hardhat test",
      ...chosen,
    });
  }

  /** Persistence for the settings command (#142), which authorizes and audits the save. */
  async saveVersionInTx(
    tx: Tx,
    ctx: ConfigAuthorContext,
    settings: PipelineConfigSettings,
  ): Promise<Result<PipelineConfig>> {
    const latest = await this.findLatestInTx(tx, ctx);
    return this.appendInTx(tx, ctx, (latest?.version ?? 0) + 1, settings);
  }

  /** At run creation, persist the selected ID on the run in the same transaction. */
  findLatestInTx(tx: Tx, ctx: ProjectContext): Promise<PipelineConfig | undefined> {
    return this.configs.findLatestInTx(tx, ctx.projectId);
  }

  /** Resolve the immutable version referenced by the run after it has been queued. */
  findBoundVersionInTx(
    tx: Tx,
    ctx: ProjectContext,
    configVersionId: PipelineConfigVersionId,
  ): Promise<PipelineConfig | undefined> {
    return this.configs.findByIdInTx(tx, ctx.projectId, configVersionId);
  }

  private async appendInTx(
    tx: Tx,
    ctx: ConfigAuthorContext,
    version: number,
    settings: PipelineConfigSettings,
  ): Promise<Result<PipelineConfig>> {
    const saved = await this.configs.appendInTx(
      tx,
      ctx.projectId,
      version,
      ctx.actor.userId,
      settings,
    );
    if (!saved) {
      return fail(
        "staleContext",
        "M1_CONFIG_VERSION_CONFLICT",
        "Settings changed while you were editing. Reload to see the latest.",
      );
    }
    return ok(saved);
  }
}
