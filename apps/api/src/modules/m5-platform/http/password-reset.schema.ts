// Request schemas for POST /api/v1/auth/forgot-password and /auth/reset-password (#166).
// ASSUMPTION: kept inside M5, as sign-up.schema.ts is (API-21 vs R4).
import { z } from "zod";

export const forgotPasswordBody = z.strictObject({
  email: z.string().trim().max(254).pipe(z.email()),
});

/** The policy (M5_PASSWORD_POLICY_FAILED) is checked by the service; the cap bounds the body. */
export const resetPasswordBody = z.strictObject({
  token: z.string().min(1).max(512),
  password: z.string().max(1024),
});

export type ForgotPasswordBody = z.infer<typeof forgotPasswordBody>;
export type ResetPasswordBody = z.infer<typeof resetPasswordBody>;
