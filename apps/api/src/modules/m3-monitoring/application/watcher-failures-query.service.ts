import { Inject, Injectable } from "@nestjs/common";
import { m5, type CallContext, type ProjectId, type WatcherFailureId } from "@chainops/contracts";
import type { z } from "zod";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { toProblem } from "../../../platform/errors/result.js";
import {
  WatcherFailuresRepository,
  type WatcherFailureWithWatcher,
} from "../infra/watcher-failures.repository.js";
import type { failureDetail, failuresPage, failureView } from "../http/failures.schema.js";
const notFound = () =>
  toProblem({
    category: "notFound",
    code: "PLATFORM_NOT_FOUND",
    message: "Watcher failure not found.",
  });
function view(row: WatcherFailureWithWatcher): z.infer<typeof failureView> {
  return {
    id: row.id,
    watcherId: row.watcherId,
    contractName: row.contractName,
    contractAddress: row.contractAddress,
    chainId: row.chainId.toString(),
    type: row.type,
    status: row.status,
    retryCount: row.retryCount.toString(),
    firstFailedAt: row.firstFailedAt.toISOString(),
    lastFailedAt: row.lastFailedAt.toISOString(),
    nextRetryAt: row.nextRetryAt?.toISOString() ?? null,
    recoveredAt: row.recoveredAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
@Injectable()
export class WatcherFailuresQueryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly failures: WatcherFailuresRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
  ) {}
  private async assertView(ctx: CallContext, projectId: ProjectId) {
    if (
      ctx.projectId !== projectId ||
      !(
        await this.permissions.can(ctx, "project.view", {
          type: "project",
          id: projectId,
          organizationId: ctx.organizationId,
          projectId,
        })
      ).allowed
    )
      throw notFound();
  }
  async list(
    ctx: CallContext,
    projectId: ProjectId,
    limit: number,
    cursor?: WatcherFailureId,
  ): Promise<z.infer<typeof failuresPage>> {
    await this.assertView(ctx, projectId);
    const rows = await this.database.withTransaction((tx) =>
      this.failures.pageInTx(tx, projectId, limit + 1, cursor ?? null),
    );
    return {
      items: rows.slice(0, limit).map(view),
      nextCursor: rows.length > limit ? rows[limit - 1]!.id : null,
    };
  }
  async get(
    ctx: CallContext,
    projectId: ProjectId,
    id: WatcherFailureId,
  ): Promise<z.infer<typeof failureDetail>> {
    await this.assertView(ctx, projectId);
    const row = await this.database.withTransaction((tx) =>
      this.failures.getInTx(tx, projectId, id),
    );
    if (!row) throw notFound();
    return view(row);
  }
}
