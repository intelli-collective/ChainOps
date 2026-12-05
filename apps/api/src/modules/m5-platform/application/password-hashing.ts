// Password hashing (ADR-019 rule 4.1, IMP-S-032). The parameters are fixed in code, not config
// (Configuration-List). Sign-in re-hashes when a stored hash has other parameters (rule 4.3).
import { randomBytes } from "node:crypto";
import { type Algorithm, hash, verify } from "@node-rs/argon2";

// `Algorithm` is an ambient const enum, which verbatimModuleSyntax cannot read at runtime.
// Argon2id = 2 in @node-rs/argon2 2.2.2 (index.d.ts); the hashing spec checks the PHC prefix.
const ARGON2ID = 2 as Algorithm.Argon2id;

/** ADR-019 rule 4.1: argon2id, m = 19,456 KiB, t = 2, p = 1 (OWASP). */
export const ARGON2ID_PARAMETERS = {
  algorithm: ARGON2ID,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

/** The argon2id PHC string stored in `platform.users.password_hash`. Never log or return it. */
export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2ID_PARAMETERS);
}

/**
 * True when `password` matches the stored PHC string. A malformed stored hash counts as a
 * mismatch, never an error, so sign-in still answers only "Wrong email or password".
 */
export async function verifyPassword(storedHash: string, password: string): Promise<boolean> {
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}

/** The PHC prefix every hash made with ARGON2ID_PARAMETERS starts with (argon2 v=19). */
const CURRENT_PHC_PREFIX =
  `$argon2id$v=19$m=${ARGON2ID_PARAMETERS.memoryCost},` +
  `t=${ARGON2ID_PARAMETERS.timeCost},p=${ARGON2ID_PARAMETERS.parallelism}$`;

/** ADR-019 rule 4.3: re-hash on sign-in when the stored algorithm or parameters differ. */
export function needsRehash(storedHash: string): boolean {
  return !storedHash.startsWith(CURRENT_PHC_PREFIX);
}

let decoyHash: Promise<string> | undefined;

/**
 * A hash of a random throwaway value, made once per process. Sign-in verifies against it when the
 * e-mail is unknown or the account is locked, so every attempt costs one argon2 run and the
 * response time does not tell whether the account exists (ADR-019 rule 5.3, no enumeration).
 */
export function decoyPasswordHash(): Promise<string> {
  decoyHash ??= hashPassword(randomBytes(32).toString("base64url"));
  return decoyHash;
}
