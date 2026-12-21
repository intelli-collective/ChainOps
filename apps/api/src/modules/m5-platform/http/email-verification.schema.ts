// Request schema for POST /api/v1/auth/verify-email (#165).
// ASSUMPTION: kept inside M5, as sign-up.schema.ts is (API-21 vs R4).
import { z } from "zod";

export const verifyEmailBody = z.strictObject({
  token: z.string().min(1).max(512),
});

export type VerifyEmailBody = z.infer<typeof verifyEmailBody>;
