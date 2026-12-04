// @provider m1
// @consumers m1, m2, m3, m4, m5 (NestJS injection of M1 facades)
// DI tokens for M1 facades (contracts.d.ts §18; ADR-002 rule 12). See m5/tokens.ts for the
// `Symbol.for` ASSUMPTION. SIGNER is deliberately not here: contracts.d.ts §18 and ADR-017 rule 1.2
// say it is exported ONLY from `@chainops/m1/signer-internal`, so M1 creates it there (worker only).
export const QUEUE_SERVICE: unique symbol = Symbol.for("chainops.m1.QUEUE_SERVICE");
export const RUN_READ_SERVICE: unique symbol = Symbol.for("chainops.m1.RUN_READ_SERVICE");
export const ARTIFACT_READ_SERVICE: unique symbol = Symbol.for("chainops.m1.ARTIFACT_READ_SERVICE");
export const ENVIRONMENT_READ_SERVICE: unique symbol = Symbol.for(
  "chainops.m1.ENVIRONMENT_READ_SERVICE",
);
export const RPC_CLIENT_FACTORY: unique symbol = Symbol.for("chainops.m1.RPC_CLIENT_FACTORY");
export const GITHUB_STATUS_SERVICE: unique symbol = Symbol.for("chainops.m1.GITHUB_STATUS_SERVICE");
export const PROJECT_SETUP_SERVICE: unique symbol = Symbol.for("chainops.m1.PROJECT_SETUP_SERVICE");
export const PIPELINE_LIFECYCLE_HOOKS: unique symbol = Symbol.for(
  "chainops.m1.PIPELINE_LIFECYCLE_HOOKS",
);
export const PIPELINE_DASHBOARD: unique symbol = Symbol.for("chainops.m1.PIPELINE_DASHBOARD");
