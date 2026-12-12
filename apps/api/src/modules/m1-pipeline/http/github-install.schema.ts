import { z } from "zod";

export const installCallbackBody = z.strictObject({
  code: z.string().min(1).max(512),
  // Absent when GitHub returns from its authorize page without an installation.
  installationId: z.string().regex(/^\d+$/, "must be a positive integer string").optional(),
  state: z.string().min(1).max(512),
});
export type InstallCallbackBody = z.infer<typeof installCallbackBody>;
