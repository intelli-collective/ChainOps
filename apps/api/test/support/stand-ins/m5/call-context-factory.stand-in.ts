// Stand-in for M5's C-003 CallContextFactory (TST-10, TST-11; ADR-002 rule 8, BE-20).
// Only the M5 guard and `forJob()` build contexts; other modules use this stand-in to get a
// valid `ctx` in tests. In memory only.
import type {
  CallContext,
  CorrelationId,
  m5,
  OrgScope,
  ProjectId,
  SystemComponent,
  UserId,
} from "@chainops/contracts";
import { fx } from "../../fixtures/index.js";

type CallContextFactory = m5.CallContextFactory;

/** Default correlation ID for stand-in contexts (same UUIDv7 layout as the fixtures). */
export const STAND_IN_CORRELATION_ID = "019ae000-0000-7000-8000-000000000c01" as CorrelationId;

/** The context `fromRequest` returns by default: the ChainVault developer on ChainVault. */
export const developerCtx: CallContext = {
  actor: { kind: "user", userId: fx.user.developer.id },
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  correlationId: STAND_IN_CORRELATION_ID,
};

/** Builds a user context on ChainVault for any fixture user. */
export function userCtx(
  userId: UserId,
  projectId: ProjectId = fx.project.chainVault.id,
): CallContext {
  return { ...developerCtx, actor: { kind: "user", userId }, projectId };
}

export class CallContextFactoryStandIn implements CallContextFactory {
  /** Requests seen by `fromRequest`, for assertions. */
  readonly requests: unknown[] = [];

  /**
   * ASSUMPTION: the stand-in has no session store, so `fromRequest` ignores the request and
   * returns the context the test configured. The real factory reads the verified session.
   */
  constructor(private requestContext: CallContext = developerCtx) {}

  /** Test helper: the context the next `fromRequest` calls return. */
  setRequestContext(ctx: CallContext): this {
    this.requestContext = ctx;
    return this;
  }

  fromRequest(request: unknown): Promise<CallContext> {
    this.requests.push(request);
    return Promise.resolve(this.requestContext);
  }

  forSystem(
    component: SystemComponent,
    scope: OrgScope & { readonly projectId?: ProjectId },
    correlationId: CorrelationId,
    onBehalfOfUserId?: UserId,
  ): CallContext {
    return {
      actor:
        onBehalfOfUserId === undefined
          ? { kind: "system", component }
          : { kind: "system", component, onBehalfOfUserId },
      organizationId: scope.organizationId,
      correlationId,
      ...(scope.projectId === undefined ? {} : { projectId: scope.projectId }),
    };
  }
}
