// Scan-to-scan comparison (#538, LATER-M4-010, D-STATE-008). Findings are matched by observation
// fingerprint, never by counts. Several observations can share a fingerprint inside one scan, so
// each side is grouped and the occurrence count is kept.

export interface ComparedObservation {
  readonly ordinal: number;
  readonly fingerprint: string;
}

export interface FindingGroup<T extends ComparedObservation> {
  /** The lowest-ordinal observation of the group. */
  readonly observation: T;
  readonly occurrences: number;
}

export interface ScanComparison<T extends ComparedObservation> {
  /** In the current scan, not in the baseline. */
  readonly added: readonly FindingGroup<T>[];
  /** In both scans (shown from the current scan). */
  readonly persistent: readonly FindingGroup<T>[];
  /** In the baseline, not in the current scan (shown from the baseline scan). */
  readonly fixed: readonly FindingGroup<T>[];
}

export function groupByFingerprint<T extends ComparedObservation>(
  observations: readonly T[],
): Map<string, FindingGroup<T>> {
  const groups = new Map<string, FindingGroup<T>>();
  for (const observation of observations) {
    const seen = groups.get(observation.fingerprint);
    if (!seen) {
      groups.set(observation.fingerprint, { observation, occurrences: 1 });
    } else {
      groups.set(observation.fingerprint, {
        observation:
          observation.ordinal < seen.observation.ordinal ? observation : seen.observation,
        occurrences: seen.occurrences + 1,
      });
    }
  }
  return groups;
}

const inOrdinalOrder = <T extends ComparedObservation>(groups: FindingGroup<T>[]) =>
  groups.sort((a, b) => a.observation.ordinal - b.observation.ordinal);

export function compareScans<T extends ComparedObservation>(
  current: readonly T[],
  baseline: readonly T[],
): ScanComparison<T> {
  const now = groupByFingerprint(current);
  const before = groupByFingerprint(baseline);
  const added: FindingGroup<T>[] = [];
  const persistent: FindingGroup<T>[] = [];
  for (const [fingerprint, group] of now) {
    (before.has(fingerprint) ? persistent : added).push(group);
  }
  const fixed = [...before].filter(([fingerprint]) => !now.has(fingerprint)).map(([, g]) => g);
  return {
    added: inOrdinalOrder(added),
    persistent: inOrdinalOrder(persistent),
    fixed: inOrdinalOrder(fixed),
  };
}

export interface ScanFacts {
  readonly status: string;
  readonly toolVersion: string | null;
  readonly fingerprintVersions: readonly number[];
}

export type NotComparableReason =
  "scan_not_succeeded" | "no_baseline" | "fingerprint_version_changed";
export type ComparisonCaveat = "slither_version_changed";

/** Whether two scans may be compared, and what the reader should be told about the comparison. */
export function comparability(
  current: ScanFacts,
  baseline: ScanFacts | undefined,
):
  | { readonly comparable: true; readonly caveats: readonly ComparisonCaveat[] }
  | { readonly comparable: false; readonly reason: NotComparableReason } {
  // A scan that did not finish cleanly proves nothing: it is never "no changes".
  if (current.status !== "succeeded") return { comparable: false, reason: "scan_not_succeeded" };
  if (!baseline) return { comparable: false, reason: "no_baseline" };
  const versions = new Set([...current.fingerprintVersions, ...baseline.fingerprintVersions]);
  if (versions.size > 1) return { comparable: false, reason: "fingerprint_version_changed" };
  // A new detector release can add or drop results without the code changing.
  const caveats: ComparisonCaveat[] =
    current.toolVersion !== baseline.toolVersion ? ["slither_version_changed"] : [];
  return { comparable: true, caveats };
}
