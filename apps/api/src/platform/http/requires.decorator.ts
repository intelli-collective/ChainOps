// ASSUMPTION: metadata marker only until T-M5-007 adds the guard that reads REQUIRES_ACTION; enforcement today is each service's permissions.assertCan(...). If T-M5-007 ships its own decorator, this file is replaced by it.
import { SetMetadata } from "@nestjs/common";
import type { m5 } from "@chainops/contracts";

/** Marker for routes guarded by an M5 permission action (ADR-020 rule 1.4). */
export const REQUIRES_ACTION = "chainops.requires-action";
export const Requires = (action: m5.PermissionAction) => SetMetadata(REQUIRES_ACTION, action);
