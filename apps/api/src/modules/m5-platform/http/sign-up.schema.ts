// Request schema for POST /api/v1/auth/sign-up (M5.2.F01, IF-M5-002 inputs).
// ASSUMPTION: kept inside M5 for this ticket. API-21 puts request schemas in packages/contracts,
// which R4 forbids changing without the lead; move it to packages/contracts/src/m5/ once the lead
// approves (the web sign-up form needs it there).
import { z } from "zod";

/**
 * ASSUMPTION: a full name of 1–200 characters after trimming (T-01 gives no limit).
 * The password is only typed here; its policy (M5_PASSWORD_POLICY_FAILED) is checked by the
 * service so the catalogue code is returned. The 1,024 cap only bounds the body; the policy
 * refuses anything over 128 characters before hashing.
 */
export const signUpBody = z.strictObject({
  fullName: z.string().trim().min(1).max(200),
  email: z.string().trim().max(254).pipe(z.email()),
  password: z.string().max(1024),
  termsAccepted: z.literal(true),
  /** From the invitation link; needed in `invite` mode (ADR-019 rule 8.1). */
  invitationToken: z.string().max(512).optional(),
});

export type SignUpBody = z.infer<typeof signUpBody>;
