import { z } from "zod";

export const installCallbackBody = z.strictObject({
  code: z.string().min(1).max(512),
  installationId: z.string().regex(/^\d+$/, "must be a positive integer string"),
  state: z.string().min(1).max(512),
});
export type InstallCallbackBody = z.infer<typeof installCallbackBody>;
