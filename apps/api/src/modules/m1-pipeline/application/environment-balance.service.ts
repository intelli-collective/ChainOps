// Balance read for the environment screen (LATER-M1-014: on page view and on demand, no timer).
import { Inject, Injectable } from "@nestjs/common";
import {
  type CallContext,
  type EnvironmentId,
  m1,
  m5,
  type OrganizationId,
  type ProjectId,
  type Result,
} from "@chainops/contracts";
import { ok } from "../../../platform/errors/result.js";

export interface BalanceView {
  readonly environmentId: EnvironmentId;
  readonly address: string;
  /** Decimal string (R10). */
  readonly balanceWei: string;
  readonly readAt: string;
  readonly lowBalanceFlagged: boolean;
}

@Injectable()
export class EnvironmentBalanceService {
  constructor(
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m1.ENVIRONMENT_READ_SERVICE) private readonly reads: m1.EnvironmentReadService,
  ) {}

  /** The facade does not check permissions, so this does (R2). The low-balance flag is set inside getBalance. */
  async readBalance(
    ctx: CallContext,
    organizationId: OrganizationId,
    projectId: ProjectId,
    environmentId: EnvironmentId,
  ): Promise<Result<BalanceView>> {
    await this.permissions.assertCan(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId,
      projectId,
    });
    const result = await this.reads.getBalance(ctx, environmentId);
    if (!result.ok) return result;
    const b = result.value;
    return ok({
      environmentId: b.environmentId,
      address: b.address,
      balanceWei: b.balanceWei.toString(),
      readAt: b.readAt,
      lowBalanceFlagged: b.lowBalanceFlagged,
    });
  }
}
