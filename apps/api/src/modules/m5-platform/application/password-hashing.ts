// Password hashing (ADR-019 rule 4.1, IMP-S-032). The parameters are fixed in code, not config
// (Configuration-List). Sign-in re-hashes when a stored hash has other parameters (rule 4.3).
import { type Algorithm, hash } from "@node-rs/argon2";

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
