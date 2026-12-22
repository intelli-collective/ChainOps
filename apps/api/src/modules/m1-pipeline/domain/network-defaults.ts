// Fixed facts per network (ADR-026 r11).
import type { Network } from "@chainops/contracts";

export const NETWORK_DEFAULTS: Readonly<
  Record<
    Network,
    { readonly chainId: bigint; readonly confirmations: number; readonly rule: string }
  >
> = {
  local_hardhat: {
    chainId: 31337n,
    confirmations: 1,
    rule: "System or human approval on the run",
  },
  sepolia: {
    chainId: 11155111n,
    confirmations: 2,
    rule: "Human approval required on the run",
  },
};
