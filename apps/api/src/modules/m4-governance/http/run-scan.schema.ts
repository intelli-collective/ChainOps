import { SCAN_FAILURE_REASON_VALUES, SCAN_STATUS_VALUES } from "@chainops/contracts";
import { z } from "zod";

const count = z.number().int().nonnegative();

/** `scan` is null when the run never reached the Slither stage; it never means "clean". */
export const runScanResponse = z.strictObject({
  scan: z
    .strictObject({
      scanId: z.uuid(),
      runId: z.uuid(),
      status: z.enum(SCAN_STATUS_VALUES),
      failureReason: z.enum(SCAN_FAILURE_REASON_VALUES).nullable(),
      findingCounts: z.strictObject({
        high: count,
        medium: count,
        low: count,
        informational: count,
        optimization: count,
      }),
      slitherVersion: z.string().nullable(),
      finishedAt: z.iso.datetime().nullable(),
    })
    .nullable(),
});

export type RunScanResponse = z.output<typeof runScanResponse>;
