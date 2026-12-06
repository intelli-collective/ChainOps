import { z } from "zod";

export const setupStartBody = z.strictObject({
  setupToken: z.string().min(1).max(512),
});
export type SetupStartBody = z.infer<typeof setupStartBody>;

export const setupCompleteBody = z.strictObject({
  state: z.string().min(1).max(512),
  code: z.string().min(1).max(512),
});
export type SetupCompleteBody = z.infer<typeof setupCompleteBody>;
