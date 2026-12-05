// Fixed IDs for M4 stand-ins and their contract suites (TST-06). Same UUIDv7 layout as
// ../../fixtures/index.ts.
// ASSUMPTION: runs, scans and policy rows are not in the shared fixtures yet (fixtures/index.ts says
// the owning module adds them); these move there when M1 and M4 add their fixture rows.
import type {
  ApprovalRecordId,
  PolicyEvaluationId,
  PolicyVersionId,
  RunId,
  ScanId,
} from "@chainops/contracts";

const id = (group: string, counter: string) =>
  `019ae000-0000-7000-8000-000000${group}${counter.padStart(4, "0")}`;

/** Runs used by M4 suites. Run #128 is the ADR-010 rule 9 sample run. */
export const m4Runs = {
  r128: id("04", "0128") as RunId,
  r129: id("04", "0129") as RunId,
  unknown: id("04", "9999") as RunId,
} as const;

export const m4Ids = {
  scan: (n: number) => id("41", String(n)) as ScanId,
  policyVersion: (n: number) => id("42", String(n)) as PolicyVersionId,
  policyEvaluation: (n: number) => id("43", String(n)) as PolicyEvaluationId,
  approvalRecord: (n: number) => id("44", String(n)) as ApprovalRecordId,
} as const;
