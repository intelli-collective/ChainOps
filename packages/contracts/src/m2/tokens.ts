// @provider m2
// @consumers m1, m3, m5 (NestJS injection of M2 facades)
// DI tokens for M2 facades (contracts.d.ts §18; ADR-002 rule 12). See m5/tokens.ts for the
// `Symbol.for` ASSUMPTION.
export const DEPLOYMENT_ATTEMPT_PORT: unique symbol = Symbol.for(
  "chainops.m2.DEPLOYMENT_ATTEMPT_PORT",
);
export const DEPLOYMENT_LIFECYCLE_HOOKS: unique symbol = Symbol.for(
  "chainops.m2.DEPLOYMENT_LIFECYCLE_HOOKS",
);
export const REGISTRY_READ_SERVICE: unique symbol = Symbol.for("chainops.m2.REGISTRY_READ_SERVICE");
export const DEPLOYMENT_DASHBOARD: unique symbol = Symbol.for("chainops.m2.DEPLOYMENT_DASHBOARD");
