import { Inject, Injectable } from "@nestjs/common";
import { m5, type CallContext, type ProjectId } from "@chainops/contracts";
import type { z } from "zod";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { toProblem } from "../../../platform/errors/result.js";
import { OverviewRepository } from "../infra/overview.repository.js";
import type { overviewSummary } from "../http/overview.schema.js";

const HOURS = 24;
const UNDECODED = "Undecoded";

function hourBuckets(now: Date): Date[] {
  const start = new Date(now);
  start.setUTCMinutes(0, 0, 0);
  return Array.from(
    { length: HOURS },
    (_, i) => new Date(start.getTime() - (HOURS - 1 - i) * 3_600_000),
  );
}

@Injectable()
export class OverviewQueryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly overview: OverviewRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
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
  async summary(
    ctx: CallContext,
    projectId: ProjectId,
    requestedChainId: string | undefined,
  ): Promise<z.infer<typeof overviewSummary>> {
    await this.assertView(ctx, projectId);
    return this.database.withTransaction(async (tx) => {
      const networks = await this.overview.networksInTx(tx, projectId);
      const chainId =
        requestedChainId && networks.includes(requestedChainId)
          ? requestedChainId
          : (networks[0] ?? null);
      if (chainId === null)
        return {
          networks,
          chainId,
          watchers: { healthy: 0, total: 0, lagging: 0, disconnected: 0, errors: 0 },
          eventsIndexed24h: 0,
          lastIndexedBlock: null,
          synced: true,
          throughput: hourBuckets(new Date()).map((hour) => ({
            hour: hour.toISOString(),
            series: {},
          })),
          monitoredContracts: [],
          monitoredContractsTotal: 0,
        };
      const chain = BigInt(chainId);
      const [stateCounts, eventsIndexed24h, throughputRows, monitoredContracts] = await Promise.all(
        [
          this.overview.stateCountsInTx(tx, projectId, chain),
          this.overview.eventsIndexed24hInTx(tx, projectId, chain),
          this.overview.throughputInTx(tx, projectId, chain),
          this.overview.monitoredContractsInTx(tx, projectId, chain, 5),
        ],
      );
      const countOf = (state: string) => stateCounts.find((row) => row.state === state)?.count ?? 0;
      const total = stateCounts.reduce((sum, row) => sum + row.count, 0);
      const activeMinBlock = stateCounts.find((row) => row.state === "active")?.minLastIndexedBlock;
      // ASSUMPTION (DEC-M3-002 leaves the no-active-watcher case open): fall back to the
      // minimum across every watcher on this network so the card is not blank mid-startup.
      const overallMinBlock = stateCounts
        .map((row) => row.minLastIndexedBlock)
        .filter((block): block is string => block !== null)
        .map((block) => BigInt(block))
        .reduce<bigint | null>((min, block) => (min === null || block < min ? block : min), null);
      const lastIndexedBlock = activeMinBlock ?? overallMinBlock?.toString() ?? null;
      const buckets = hourBuckets(new Date());
      const throughput = buckets.map((hour) => {
        const series: Record<string, number> = {};
        for (const row of throughputRows) {
          if (row.hour.getTime() !== hour.getTime()) continue;
          series[row.eventName ?? UNDECODED] = row.count;
        }
        return { hour: hour.toISOString(), series };
      });
      return {
        networks,
        chainId,
        watchers: {
          healthy: countOf("active"),
          total,
          lagging: countOf("lagging"),
          disconnected: countOf("disconnected"),
          errors: countOf("error"),
        },
        eventsIndexed24h,
        lastIndexedBlock,
        synced: countOf("lagging") === 0,
        throughput,
        monitoredContracts: monitoredContracts.items.map((row) => ({
          watcherId: row.watcherId,
          contractName: row.contractName,
          contractAddress: row.contractAddress,
          chainId: row.chainId.toString(),
          eventCount: row.eventCount,
          lastIndexedBlock: row.lastIndexedBlock?.toString() ?? null,
          state: row.state,
        })),
        monitoredContractsTotal: monitoredContracts.total,
      };
    });
  }
}
