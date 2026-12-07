import { z } from "zod";

export const createEnvironmentBody = z
  .strictObject({
    name: z.string().trim().min(1).max(80),
    network: z.enum(["local_hardhat", "sepolia"]),
    rpcUrl: z.string().min(1).max(2048).optional(),
    explorerUrl: z
      .url({ protocol: /^https?$/ })
      .max(512)
      .nullable()
      .optional(),
    watcherAutoStart: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.network === "sepolia" &&
      data.explorerUrl &&
      !data.explorerUrl.startsWith("https://")
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["explorerUrl"],
        message: "Sepolia explorer URL must use https.",
      });
    }
  });
export type CreateEnvironmentBody = z.infer<typeof createEnvironmentBody>;
