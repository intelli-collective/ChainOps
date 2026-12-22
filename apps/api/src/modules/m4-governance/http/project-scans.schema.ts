import { FINDING_SEVERITY_VALUES, SCAN_STATUS_VALUES } from "@chainops/contracts";
import { z } from "zod";
import { runScanResponse, scanFindingItem } from "./run-scan.schema.js";

const scanSummary = runScanResponse.shape.scan.unwrap();

/** A scan with the run facts the list shows. Branch and commit are the scan's own copies. */
export const projectScanItem = scanSummary.extend({
  runNumber: z.number().int().positive().nullable(),
  branch: z.string(),
  commitSha: z.string(),
  startedAt: z.iso.datetime(),
});

export const listProjectScansQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(SCAN_STATUS_VALUES).optional(),
  // Opaque: the last item's `started_at` (Postgres text) and scan id.
  cursor: z
    .string()
    .regex(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(\.\d{1,6})?[+-]\d\d(:\d\d)?\|[0-9a-f-]{36}$/)
    .optional(),
});

export const projectScansPage = z.strictObject({
  items: z.array(projectScanItem),
  nextCursor: z.string().nullable(),
});

export const projectScanResponse = z.strictObject({ scan: projectScanItem });

export const listScanFindingsBySeverityQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  // Ordinals are Postgres integers; a larger cursor would be a database error, not a 400.
  cursor: z.coerce.number().int().min(1).max(2_147_483_647).optional(),
  severity: z.enum(FINDING_SEVERITY_VALUES).optional(),
});

export const scanFindingResponse = z.strictObject({
  scan: projectScanItem,
  finding: scanFindingItem,
});

export type ProjectScanItem = z.output<typeof projectScanItem>;
export type ListProjectScansQuery = z.output<typeof listProjectScansQuery>;
export type ProjectScansPage = z.output<typeof projectScansPage>;
export type ListScanFindingsBySeverityQuery = z.output<typeof listScanFindingsBySeverityQuery>;
export type ScanFindingResponse = z.output<typeof scanFindingResponse>;
