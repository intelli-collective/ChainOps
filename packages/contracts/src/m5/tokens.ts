// @provider m5
// @consumers m1, m2, m3, m4, m5 (NestJS injection of M5 facades)
// DI tokens for M5 facades (contracts.d.ts §18; ADR-002 rule 12). Values are global-registry
// symbols so two loaded copies of this package still resolve to the same token.
// ASSUMPTION: `Symbol.for("chainops.<module>.<TOKEN>")`; contracts.d.ts declares only
// `unique symbol`. If the lead wants plain `Symbol(...)`, only these values change.
export const PERMISSION_SERVICE: unique symbol = Symbol.for("chainops.m5.PERMISSION_SERVICE");
export const PROJECT_LIFECYCLE_SERVICE: unique symbol = Symbol.for(
  "chainops.m5.PROJECT_LIFECYCLE_SERVICE",
);
export const MEMBERS_DIRECTORY: unique symbol = Symbol.for("chainops.m5.MEMBERS_DIRECTORY");
export const CALL_CONTEXT_FACTORY: unique symbol = Symbol.for("chainops.m5.CALL_CONTEXT_FACTORY");
export const AUDIT_SERVICE: unique symbol = Symbol.for("chainops.m5.AUDIT_SERVICE");
export const NOTIFICATION_SERVICE: unique symbol = Symbol.for("chainops.m5.NOTIFICATION_SERVICE");
export const PROJECT_LIFECYCLE_COMMANDS: unique symbol = Symbol.for(
  "chainops.m5.PROJECT_LIFECYCLE_COMMANDS",
);
export const MEMBERSHIP_COMMANDS: unique symbol = Symbol.for("chainops.m5.MEMBERSHIP_COMMANDS");
export const IDEMPOTENCY_STORE: unique symbol = Symbol.for("chainops.m5.IDEMPOTENCY_STORE");
