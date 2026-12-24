import { WATCHER_FAILURE_STATUS_VALUES } from "@chainops/contracts";
import { z } from "zod";
export const failuresQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(10),
  cursor: z.uuidv7().optional(),
});
export const failureView = z.strictObject({
  id: z.uuidv7(),
  watcherId: z.uuidv7(),
  contractName: z.string().nullable(),
  contractAddress: z.string(),
  chainId: z.string(),
  type: z.string(),
  status: z.enum(WATCHER_FAILURE_STATUS_VALUES),
  retryCount: z.string(),
  firstFailedAt: z.iso.datetime(),
  lastFailedAt: z.iso.datetime(),
  nextRetryAt: z.iso.datetime().nullable(),
  recoveredAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export const failuresPage = z.strictObject({
  items: z.array(failureView),
  nextCursor: z.uuidv7().nullable(),
});
export const failureDetail = failureView;
