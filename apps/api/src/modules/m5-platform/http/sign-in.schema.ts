// Request schema for POST /api/v1/auth/sign-in (M5.2.F02, IF-M5-003 inputs).
// ASSUMPTION: kept inside M5 like sign-up.schema.ts; it moves to packages/contracts/src/m5/ once
// the lead approves (API-21, R4).
import { z } from "zod";

/**
 * No password policy here: an old password that predates a policy change must still sign in, and
 * a policy message would hint at what is stored. The 1,024 cap only bounds the body.
 * ASSUMPTION: the e-mail is not checked for format; any string up to 254 characters is looked up
 * and simply not found, so a typo gets the same "Wrong email or password" answer.
 */
export const signInBody = z.strictObject({
  email: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(1024),
});

export type SignInBody = z.infer<typeof signInBody>;
