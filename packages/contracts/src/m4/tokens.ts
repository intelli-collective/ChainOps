// @provider m4
// @consumers m1, m2, m5 (NestJS injection of M4 facades)
// DI tokens for M4 facades (contracts.d.ts §18; ADR-002 rule 12). See m5/tokens.ts for the
// `Symbol.for` ASSUMPTION.
export const STAGE_SERVICE: unique symbol = Symbol.for("chainops.m4.STAGE_SERVICE");
export const GOVERNANCE_SERVICE: unique symbol = Symbol.for("chainops.m4.GOVERNANCE_SERVICE");
export const APPROVAL_SERVICE: unique symbol = Symbol.for("chainops.m4.APPROVAL_SERVICE");
export const DEPLOYMENT_GATE: unique symbol = Symbol.for("chainops.m4.DEPLOYMENT_GATE");
export const POLICY_SERVICE: unique symbol = Symbol.for("chainops.m4.POLICY_SERVICE");
export const SCAN_READ_SERVICE: unique symbol = Symbol.for("chainops.m4.SCAN_READ_SERVICE");
export const GOVERNANCE_DASHBOARD: unique symbol = Symbol.for("chainops.m4.GOVERNANCE_DASHBOARD");
