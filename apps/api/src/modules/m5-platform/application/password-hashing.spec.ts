import { verify } from "@node-rs/argon2";
import { describe, expect, it } from "vitest";
import { hashPassword } from "./password-hashing.js";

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
