import { z } from "zod";
export const eventsQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(10),
  cursor: z.string().min(1).max(500).optional(),
});
export const eventView = z.strictObject({
  id: z.string(),
  watcherId: z.string(),
  registryEntryId: z.string(),
  contractName: z.string(),
  contractAddress: z.string(),
  chainId: z.string(),
  eventName: z.string().nullable(),
  eventSignature: z.string().nullable(),
  txHash: z.string(),
  blockNumber: z.string(),
  blockHash: z.string(),
  logIndex: z.string(),
  transactionIndex: z.string(),
  blockTime: z.string(),
  isInvalidated: z.boolean(),
  invalidatedAt: z.string().nullable(),
});
export const eventsPage = z.strictObject({
  items: z.array(eventView),
  nextCursor: z.string().nullable(),
});
export const eventDetail = eventView.extend({
  rawLog: z.record(z.string(), z.unknown()),
  decodedParameters: z.record(z.string(), z.unknown()).nullable(),
  abi: z.array(z.unknown()),
  runId: z.string(),
  runNumber: z.number().int(),
  commitSha: z.string(),
  previousId: z.string().nullable(),
  nextId: z.string().nullable(),
});
