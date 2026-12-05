import { chainopsConfig } from "@chainops/config/eslint";

// Documentation, including docs/predev/04-Contracts/contracts.d.ts, belongs to no TypeScript
// project. Prettier ignores it too (.prettierignore).
export default [...chainopsConfig(import.meta.dirname), { ignores: ["docs/**"] }];
