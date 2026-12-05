// Sign-up rules (M5.2.F01, FR-M5-023/024, ADR-019 rule 4.2, Shared-Tables T-01). Pure functions.

/** ADR-019 rule 4.2: 8–128 characters; the maximum bounds the hashing cost. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** T-01: the stored and compared e-mail is trimmed and lower-cased. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * ADR-019 rule 4.2 / FR-M5-024: 8–128 characters with at least one number and one symbol.
 * ASSUMPTION: length counts Unicode code points, not UTF-16 units. A "number" is any Unicode
 * decimal digit; a "symbol" is any character that is not a letter, a digit or whitespace
 * (so `!`, `_`, `€` count). If the owner wants an ASCII-only symbol list, change only this
 * function and its tests.
 */
export function meetsPasswordPolicy(password: string): boolean {
  const length = [...password].length;
  if (length < PASSWORD_MIN_LENGTH || length > PASSWORD_MAX_LENGTH) return false;
  return /\p{Nd}/u.test(password) && /[^\p{L}\p{Nd}\s]/u.test(password);
}
