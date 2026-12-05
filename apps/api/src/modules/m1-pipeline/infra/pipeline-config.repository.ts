import { Injectable } from "@nestjs/common";
import type { PipelineConfigVersionId, ProjectId, UserId } from "@chainops/contracts";
import { and, desc, eq } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { pipelineConfigs } from "./tables/pipeline-configs.table.js";

export type PipelineConfig = typeof pipelineConfigs.$inferSelect;
export type PipelineConfigSettings = Pick<
  PipelineConfig,
  "rootDirectory" | "nodeVersion" | "installCommand" | "buildCommand" | "testCommand"
>;

@Injectable()
export class PipelineConfigRepository {
  async appendInTx(
    tx: Tx,
    projectId: ProjectId,
    version: number,
    createdByUserId: UserId,
    settings: PipelineConfigSettings,
  ): Promise<PipelineConfig | undefined> {
    try {
      const [row] = await tx
        .insert(pipelineConfigs)
        .values({
          projectId,
          version,
          createdByUserId,
          rootDirectory: settings.rootDirectory,
          nodeVersion: settings.nodeVersion,
          installCommand: settings.installCommand,
          buildCommand: settings.buildCommand,
          testCommand: settings.testCommand,
        })
        // ADR-026 r4.3: a losing concurrent save is a conflict, never an overwrite.
        .onConflictDoNothing({ target: [pipelineConfigs.projectId, pipelineConfigs.version] })
        .returning();
      return row;
    } catch {
      // Drizzle and PostgreSQL errors can include the submitted command text.
      throw new UnavailableError("database");
    }
  }

  async findLatestInTx(tx: Tx, projectId: ProjectId): Promise<PipelineConfig | undefined> {
    const [row] = await tx
      .select()
      .from(pipelineConfigs)
      .where(eq(pipelineConfigs.projectId, projectId))
      .orderBy(desc(pipelineConfigs.version))
      .limit(1);
    return row;
  }

  async findByIdInTx(
    tx: Tx,
    projectId: ProjectId,
    id: PipelineConfigVersionId,
  ): Promise<PipelineConfig | undefined> {
    const [row] = await tx
      .select()
      .from(pipelineConfigs)
      .where(and(eq(pipelineConfigs.projectId, projectId), eq(pipelineConfigs.id, id)));
    return row;
  }
}
