import { z } from "zod";
export const listWatchersQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(15),
  cursor: z.uuid({ version: "v7" }).optional(),
});
export const addWatcherBody = z.strictObject({
  registryEntryId: z.uuid({ version: "v7" }),
});
export const watcherResponse = z.strictObject({
  id: z.string(),
  registryEntryId: z.string(),
  environmentId: z.string(),
  contractName: z.string().nullable(),
  eventCount: z.number().int().nonnegative(),
  contractAddress: z.string(),
  chainId: z.string(),
  state: z.enum(["starting", "active", "lagging", "paused", "disconnected", "error"]),
  pauseReason: z.enum(["user", "project_archived", "superseded", "local_network_reset"]).nullable(),
  startBlock: z.string(),
  lastIndexedBlock: z.string().nullable(),
  pollIntervalMs: z.number(),
  confirmations: z.number(),
  lastErrorCode: z.string().nullable(),
  updatedAt: z.string(),
  checkpointSavedAt: z.string().nullable(),
});
export const watchersPageResponse = z.strictObject({
  items: z.array(watcherResponse),
  nextCursor: z.string().nullable(),
  canManage: z.boolean(),
});
export const watcherDetailResponse = watcherResponse.extend({
  subscriptions: z.array(z.strictObject({ signature: z.string(), enabled: z.boolean() })),
  canManage: z.boolean(),
});
/** FR-M3-003 Add Contract: active Registry entries this project can watch. */
export const watcherTargetsResponse = z.strictObject({
  items: z.array(
    z.strictObject({
      registryEntryId: z.uuidv7(),
      contractName: z.string(),
      contractAddress: z.string(),
      network: z.enum(["local_hardhat", "sepolia"]),
    }),
  ),
});
export type WatcherTargetsView = z.output<typeof watcherTargetsResponse>;
