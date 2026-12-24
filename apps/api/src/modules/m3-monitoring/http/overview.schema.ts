import { z } from "zod";

export const overviewQuery = z.strictObject({
  chainId: z.string().regex(/^\d+$/).optional(),
});

export const overviewThroughputBucket = z.strictObject({
  hour: z.string(),
  series: z.record(z.string(), z.number().int()),
});

export const overviewMonitoredContract = z.strictObject({
  watcherId: z.string(),
  contractName: z.string(),
  contractAddress: z.string(),
  chainId: z.string(),
  eventCount: z.number().int(),
  lastIndexedBlock: z.string().nullable(),
  state: z.enum(["starting", "active", "lagging", "paused", "disconnected", "error"]),
});

export const overviewSummary = z.strictObject({
  networks: z.array(z.string()),
  chainId: z.string().nullable(),
  watchers: z.strictObject({
    healthy: z.number().int(),
    total: z.number().int(),
    lagging: z.number().int(),
    disconnected: z.number().int(),
    errors: z.number().int(),
  }),
  eventsIndexed24h: z.number().int(),
  lastIndexedBlock: z.string().nullable(),
  synced: z.boolean(),
  throughput: z.array(overviewThroughputBucket),
  monitoredContracts: z.array(overviewMonitoredContract),
  monitoredContractsTotal: z.number().int(),
});
