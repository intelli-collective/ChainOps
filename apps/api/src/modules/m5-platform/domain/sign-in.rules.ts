// Sign-in backoff rules (M5.2.F02, ADR-019 rule 5.2, Shared-Tables T-01). Pure functions.

const MINUTE_MS = 60_000;

/** ADR-019 rule 5.2: the lock starts at the 5th failure in a row. */
export const LOCKOUT_THRESHOLD = 5;
/** ADR-019 rule 5.2: the first wait is 1 minute, doubling up to 15 minutes. Never permanent. */
export const LOCKOUT_BASE_MS = MINUTE_MS;
export const LOCKOUT_MAX_MS = 15 * MINUTE_MS;

/**
 * How long the account waits after `failedCount` failures in a row: 0 below the threshold, then
 * 1, 2, 4, 8 and 15 minutes (the cap) for the 5th, 6th, 7th, 8th and 9th+ failure.
 */
export function lockoutDurationMs(failedCount: number): number {
  if (failedCount < LOCKOUT_THRESHOLD) return 0;
  // The exponent is capped so a long failure streak cannot overflow; 2^4 min already exceeds the cap.
  const doublings = Math.min(failedCount - LOCKOUT_THRESHOLD, 4);
  return Math.min(LOCKOUT_BASE_MS * 2 ** doublings, LOCKOUT_MAX_MS);
}

/** True while `lockedUntil` is in the future. A past or missing lock never blocks. */
export function isLocked(lockedUntil: Date | null, now: Date): boolean {
  return lockedUntil !== null && lockedUntil.getTime() > now.getTime();
}
