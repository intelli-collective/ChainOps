// @provider m3
// @consumers m2, m5 (NestJS injection of M3 facades)
// DI tokens for M3 facades (contracts.d.ts §18; ADR-002 rule 12). See m5/tokens.ts for the
// `Symbol.for` ASSUMPTION.
export const WATCHER_READ_SERVICE: unique symbol = Symbol.for("chainops.m3.WATCHER_READ_SERVICE");
export const MONITORING_MEMBER_HOOKS: unique symbol = Symbol.for(
  "chainops.m3.MONITORING_MEMBER_HOOKS",
);
export const MONITORING_DASHBOARD: unique symbol = Symbol.for("chainops.m3.MONITORING_DASHBOARD");
