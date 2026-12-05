import { type Algorithm, hash, verify } from "@node-rs/argon2";
import { describe, expect, it } from "vitest";
import {
  ARGON2ID_PARAMETERS,
  decoyPasswordHash,
  hashPassword,
  needsRehash,
  verifyPassword,
} from "./password-hashing.js";

// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";

describe("password hashing", () => {
  it("[M5.2.F01] stores an argon2id PHC string with the ADR-019 r4.1 parameters", async () => {
    const stored = await hashPassword(PASSWORD);
    expect(stored).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$/);
    expect(stored).not.toContain(PASSWORD);
    expect(await verify(stored, PASSWORD)).toBe(true);
    expect(await verify(stored, `${PASSWORD}x`)).toBe(false);
  });

  it("[M5.2.F01] salts every hash", async () => {
    expect(await hashPassword(PASSWORD)).not.toBe(await hashPassword(PASSWORD));
  });
});

describe("password verification", () => {
  it("[M5.2.F02] verifies the right password only; a malformed hash is a mismatch", async () => {
    const stored = await hashPassword(PASSWORD);
    expect(await verifyPassword(stored, PASSWORD)).toBe(true);
    expect(await verifyPassword(stored, `${PASSWORD}x`)).toBe(false);
    expect(await verifyPassword("not-a-phc-string", PASSWORD)).toBe(false);
  });

  it("[ADR-019 r4.3] re-hash only when the stored parameters differ", async () => {
    expect(needsRehash(await hashPassword(PASSWORD))).toBe(false);
    const weaker = await hash(PASSWORD, { ...ARGON2ID_PARAMETERS, memoryCost: 8_192 });
    expect(needsRehash(weaker)).toBe(true);
    const argon2i = await hash(PASSWORD, { ...ARGON2ID_PARAMETERS, algorithm: 1 as Algorithm });
    expect(needsRehash(argon2i)).toBe(true);
  });

  it("[ADR-019 r5.3] the decoy hash is one argon2id hash per process", async () => {
    const decoy = await decoyPasswordHash();
    expect(needsRehash(decoy)).toBe(false);
    expect(await decoyPasswordHash()).toBe(decoy);
    expect(await verifyPassword(decoy, PASSWORD)).toBe(false);
  });
});
