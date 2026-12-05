import { chainopsConfig } from "@chainops/config/eslint";

// Documentation, including docs/predev/04-Contracts/contracts.d.ts, belongs to no TypeScript
// project. Prettier ignores it too (.prettierignore). The ChainVault fixture is a separate
// Hardhat project whose build writes generated .d.ts files (T-P-017).
export default [
  ...chainopsConfig(import.meta.dirname),
  { ignores: ["docs/**", "apps/api/test/fixtures/chainvault/**"] },
];
