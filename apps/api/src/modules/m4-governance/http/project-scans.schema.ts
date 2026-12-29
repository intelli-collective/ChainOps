import {
  FINDING_PRESENCE_VALUES,
  FINDING_SEVERITY_VALUES,
  POLICY_DECISION_VALUES,
  POLICY_EVALUATION_TRIGGER_VALUES,
  SCAN_STATUS_VALUES,
} from "@chainops/contracts";
import { z } from "zod";
import { runScanResponse, scanFindingItem } from "./run-scan.schema.js";

const scanSummary = runScanResponse.shape.scan.unwrap();

const count = z.number().int().nonnegative();

/** The run's current policy result. A scan with no evaluation has `policy: null`, never "allowed". */
const policySummary = z.strictObject({
  decision: z.enum(POLICY_DECISION_VALUES),
  policyVersion: z.number().int().positive(),
  evaluatedAt: z.iso.datetime(),
});

/** Distinct findings against the previous succeeded scan of the branch; null when not comparable. */
const changesSummary = z.strictObject({
  baselineScanId: z.uuid(),
  added: count,
  persistent: count,
  fixed: count,
});

/** A scan with the run facts the list shows. Branch and commit are the scan's own copies. */
export const projectScanItem = scanSummary.extend({
  runNumber: z.number().int().positive().nullable(),
  branch: z.string(),
  commitSha: z.string(),
  startedAt: z.iso.datetime(),
  policy: policySummary.nullable(),
  changes: changesSummary.nullable(),
});

export const listProjectScansQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(SCAN_STATUS_VALUES).optional(),
  /** The run's current policy decision, or `not_evaluated`. */
  policy: z.enum([...POLICY_DECISION_VALUES, "not_evaluated"]).optional(),
  /** Matches the branch (contains) or the start of the commit sha. */
  search: z.string().trim().min(1).max(100).optional(),
  // Opaque: the last item's `started_at` (Postgres text) and scan id.
  cursor: z
    .string()
    .regex(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(\.\d{1,6})?[+-]\d\d(:\d\d)?\|[0-9a-f-]{36}$/)
    .optional(),
});

export const projectScansPage = z.strictObject({
  items: z.array(projectScanItem),
  nextCursor: z.string().nullable(),
  /** Scans matching the filters and search, whatever the page. */
  total: z.number().int().nonnegative(),
});

export const projectScanResponse = z.strictObject({ scan: projectScanItem });

export const listScanFindingsBySeverityQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  // Ordinals are Postgres integers; a larger cursor would be a database error, not a 400.
  cursor: z.coerce.number().int().min(1).max(2_147_483_647).optional(),
  severity: z.enum(FINDING_SEVERITY_VALUES).optional(),
});

/** A finding with its fingerprint: the identity that comparison and later tracking match on. */
export const projectFindingItem = scanFindingItem.extend({ fingerprint: z.string() });

export const projectFindingsPage = z.strictObject({
  items: z.array(projectFindingItem),
  nextCursor: z.string().nullable(),
});

/** One succeeded `main` scan in a finding's history. */
const trackedScan = z.strictObject({
  scanId: z.uuid(),
  runNumber: z.number().int().positive().nullable(),
  commitSha: z.string(),
  startedAt: z.iso.datetime(),
});

const findingTracking = z.strictObject({
  /** The finding's state on `main` now, whichever scan is being read. */
  presence: z.enum(FINDING_PRESENCE_VALUES),
  firstSeen: trackedScan,
  lastSeen: trackedScan,
  fixedIn: trackedScan.nullable(),
  /** Newest first, at most 50 entries. */
  history: z.array(
    trackedScan.extend({
      event: z.enum(["first_seen", "still_present", "fixed", "reappeared"]),
    }),
  ),
});

/** `tracking` is null when no `main` scan has reported the finding; that is not "new". */
export const scanFindingResponse = z.strictObject({
  scan: projectScanItem,
  finding: projectFindingItem,
  tracking: findingTracking.nullable(),
});

const evaluation = z.strictObject({
  policyEvaluationId: z.uuid(),
  decision: z.enum(POLICY_DECISION_VALUES),
  /** The reasons stored with the evaluation, shown as written. */
  reasons: z.array(z.string()),
  trigger: z.enum(POLICY_EVALUATION_TRIGGER_VALUES),
  evaluatedAt: z.iso.datetime(),
  policyVersion: z.number().int().positive(),
  requireHumanApproval: z.boolean(),
  blockOnSeverities: z.array(z.enum(FINDING_SEVERITY_VALUES)),
  reviewOnSeverities: z.array(z.enum(FINDING_SEVERITY_VALUES)),
  supersedesEvaluationId: z.uuid().nullable(),
});

const ruleOutcome = z.strictObject({
  kind: z.enum(["block", "review"]),
  severity: z.enum(FINDING_SEVERITY_VALUES),
  count,
  triggered: z.boolean(),
});

/** `policy` is null when the run has no evaluation yet; that is "not evaluated", not "allowed". */
export const scanPolicyResponse = z.strictObject({
  policy: z
    .strictObject({
      current: evaluation.extend({
        /** Null when the scan did not succeed: there are no counts to apply the rules to. */
        rules: z.array(ruleOutcome).nullable(),
      }),
      /** Earlier evaluations of the same run, newest first. */
      earlier: z.array(evaluation),
      evidence: z.strictObject({
        runId: z.uuid(),
        scanId: z.uuid(),
        commitSha: z.string(),
        branch: z.string(),
        scanStatus: z.enum(SCAN_STATUS_VALUES),
        findingCounts: projectScanItem.shape.findingCounts,
        slitherVersion: z.string().nullable(),
      }),
    })
    .nullable(),
});

const comparedFinding = z.strictObject({
  /** The scan the finding is read from: the current scan, or the baseline for fixed findings. */
  scanId: z.uuid(),
  ordinal: z.number().int().positive(),
  fingerprint: z.string(),
  detector: z.string(),
  severity: z.enum(FINDING_SEVERITY_VALUES),
  title: z.string(),
  file: z.string().nullable(),
  line: z.number().int().positive().nullable(),
  contract: z.string().nullable(),
  /** Observations in that scan sharing this fingerprint. */
  occurrences: z.number().int().positive(),
});

export const scanComparisonResponse = z.strictObject({
  comparison: z.discriminatedUnion("comparable", [
    z.strictObject({
      comparable: z.literal(false),
      reason: z.enum(["scan_not_succeeded", "no_baseline", "fingerprint_version_changed"]),
    }),
    z.strictObject({
      comparable: z.literal(true),
      caveats: z.array(z.enum(["slither_version_changed"])),
      baseline: z.strictObject({
        scanId: z.uuid(),
        runNumber: z.number().int().positive().nullable(),
        branch: z.string(),
        commitSha: z.string(),
        startedAt: z.iso.datetime(),
      }),
      added: z.array(comparedFinding),
      persistent: z.array(comparedFinding),
      fixed: z.array(comparedFinding),
    }),
  ]),
});

export type ProjectScanItem = z.output<typeof projectScanItem>;
export type ListProjectScansQuery = z.output<typeof listProjectScansQuery>;
export type ProjectScansPage = z.output<typeof projectScansPage>;
export type ProjectFindingsPage = z.output<typeof projectFindingsPage>;
export type ScanPolicyResponse = z.output<typeof scanPolicyResponse>;
export type ScanComparisonResponse = z.output<typeof scanComparisonResponse>;
export type ListScanFindingsBySeverityQuery = z.output<typeof listScanFindingsBySeverityQuery>;
export type ScanFindingResponse = z.output<typeof scanFindingResponse>;
