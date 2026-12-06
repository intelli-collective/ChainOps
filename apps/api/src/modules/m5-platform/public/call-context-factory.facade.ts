// C-003 call context facade (contracts.d.ts §5, DI token CALL_CONTEXT_FACTORY). No logic here
// (Repository-Structure §public rule 1): the request is read by `requestScopeOf`, the context
// is built by the application CallContextService.
import { Injectable } from "@nestjs/common";
import type {
  CallContext,
  CorrelationId,
  m5,
  OrgScope,
  ProjectId,
  SystemComponent,
  UserId,
} from "@chainops/contracts";
import { CallContextService } from "../application/call-context.service.js";
import { requestScopeOf } from "../http/request-scope.js";

@Injectable()
export class CallContextFactoryFacade implements m5.CallContextFactory {
  constructor(private readonly contexts: CallContextService) {}

  fromRequest(request: unknown): Promise<CallContext> {
    // A request without a session rejects (401) instead of throwing synchronously.
    return Promise.resolve().then(() => this.contexts.forUser(requestScopeOf(request)));
  }

  forSystem(
    component: SystemComponent,
    scope: OrgScope & { readonly projectId?: ProjectId },
    correlationId: CorrelationId,
    onBehalfOfUserId?: UserId,
  ): CallContext {
    return this.contexts.forSystem(component, scope, correlationId, onBehalfOfUserId);
  }
}
