import {
  FINDING_CONFIDENCE_VALUES,
  FINDING_SEVERITY_VALUES,
  SCAN_FAILURE_REASON_VALUES,
  SCAN_STATUS_VALUES,
} from "@chainops/contracts";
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

export const listScanFindingsQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  // The ordinal of the last item already received; items come back in ordinal order.
  cursor: z.coerce.number().int().min(1).optional(),
});

/** One normalized Slither result. All text is untrusted: render it as text only. */
export const scanFindingItem = z.strictObject({
  ordinal: z.number().int().positive(),
  detector: z.string(),
  severity: z.enum(FINDING_SEVERITY_VALUES),
  confidence: z.enum(FINDING_CONFIDENCE_VALUES),
  title: z.string(),
  description: z.string(),
  file: z.string().nullable(),
  line: z.number().int().positive().nullable(),
  contract: z.string().nullable(),
  functionSignature: z.string().nullable(),
  origin: z.enum(["project", "dependency", "mixed", "unknown"]),
});

export const scanFindingsPage = z.strictObject({
  items: z.array(scanFindingItem),
  nextCursor: z.string().nullable(),
});

export type ListScanFindingsQuery = z.output<typeof listScanFindingsQuery>;
export type ScanFindingsPage = z.output<typeof scanFindingsPage>;
