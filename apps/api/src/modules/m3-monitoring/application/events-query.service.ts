import { Inject, Injectable } from "@nestjs/common";
import { m1, m5, type CallContext, type ProjectId } from "@chainops/contracts";
import { z } from "zod";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { toProblem } from "../../../platform/errors/result.js";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { EventsRepository } from "../infra/events.repository.js";
import type { eventDetail, eventsPage } from "../http/events.schema.js";

type Row = NonNullable<Awaited<ReturnType<EventsRepository["getInTx"]>>>;
const view = (row: Row) => ({
  id: row.id,
  watcherId: row.watcherId,
  registryEntryId: row.registryEntryId,
  contractName: row.contractName,
  contractAddress: row.contractAddress,
  chainId: row.chainId.toString(),
  eventName: row.eventName,
  eventSignature: row.eventSignature,
  txHash: row.txHash,
  blockNumber: row.blockNumber.toString(),
  blockHash: row.blockHash,
  logIndex: row.logIndex.toString(),
  transactionIndex: row.transactionIndex.toString(),
  blockTime: row.blockTime.toISOString(),
  isInvalidated: row.isInvalidated,
  invalidatedAt: row.invalidatedAt?.toISOString() ?? null,
});
const cursorSchema = z.strictObject({
  projectId: z.uuidv7(),
  time: z.iso.datetime(),
  id: z.uuidv7(),
});
@Injectable()
export class EventsQueryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly events: EventsRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
  ) {}
  private async assertView(ctx: CallContext, projectId: ProjectId) {
    if (
      ctx.projectId !== projectId ||
      !(
        await this.permissions.can(ctx, "project.view", {
          type: "project",
          id: projectId,
          projectId,
          organizationId: ctx.organizationId,
        })
      ).allowed
    )
      throw toProblem({
        category: "notFound",
        code: "PLATFORM_NOT_FOUND",
        message: "Not found, or you don't have access.",
      });
  }
  async list(
    ctx: CallContext,
    projectId: ProjectId,
    limit: number,
    cursor?: string,
  ): Promise<z.infer<typeof eventsPage>> {
    await this.assertView(ctx, projectId);
    let after: { time: Date; id: string } | undefined;
    if (cursor) {
      try {
        const value = cursorSchema.parse(
          JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as unknown,
        );
        if (value.projectId !== projectId) throw new Error("scope");
        after = { time: new Date(value.time), id: value.id };
      } catch {
        throw new ValidationFailedError([
          { path: "cursor", code: "PLATFORM_VALIDATION_FAILED", message: "Invalid event cursor." },
        ]);
      }
    }
    const rows = await this.database.withTransaction((tx) =>
      this.events.pageInTx(tx, projectId, limit + 1, after),
    );
    const items = rows.slice(0, limit).map(view);
    const last = items.at(-1);
    return {
      items,
      nextCursor:
        rows.length > limit && last
          ? Buffer.from(JSON.stringify({ projectId, time: last.blockTime, id: last.id })).toString(
              "base64url",
            )
          : null,
    };
  }
  async get(
    ctx: CallContext,
    projectId: ProjectId,
    id: string,
  ): Promise<z.infer<typeof eventDetail>> {
    await this.assertView(ctx, projectId);
    const row = await this.database.withTransaction((tx) => this.events.getInTx(tx, projectId, id));
    if (!row)
      throw toProblem({
        category: "notFound",
        code: "PLATFORM_NOT_FOUND",
        message: "Event not found.",
      });
    const artifact = await this.artifacts.get(ctx, row.artifactId);
    if (!artifact.ok) throw toProblem(artifact.error);
    const run = await this.runs.getEvidence(ctx, artifact.value.ref.runId);
    if (!run.ok) throw toProblem(run.error);
    const neighbors = await this.database.withTransaction((tx) =>
      this.events.neighborsInTx(tx, projectId, row),
    );
    return {
      ...view(row),
      rawLog: row.rawLog,
      decodedParameters: row.decodedParameters,
      abi: [...artifact.value.abi],
      runId: artifact.value.ref.runId,
      runNumber: run.value.runNumber,
      commitSha: run.value.commitSha,
      ...neighbors,
    };
  }
}
