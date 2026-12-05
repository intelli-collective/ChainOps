# Backend Conventions

Purpose: rules every backend file follows, so code from five AI agents fits together without guessing.
Scope: `apps/api` — NestJS module structure, dependency injection, cross-module calls, errors and results, call context, validation, controllers vs job handlers, naming. Not in scope: HTTP URL/error format details (API-Conventions, ADR-007), queue names and retries (Jobs-Queue-and-Outbox, ADR-008), logging (ADR-009), tests (ADR-010), database rules (Database-Conventions).
Read with: ADR-002 (main), ADR-001, ADR-004, ADR-005, ADR-007, ADR-008, ADR-020.

Status: every rule here is DECIDED through the ADR it cites, unless marked PROPOSED or ASSUMPTION.

Terms:
- **Facade**: the exported interface of a module, injected by other modules through a DI token. Lives in `public/`.
- **DI token**: the key NestJS uses to find a provider (`Symbol('AUDIT_SERVICE')`).
- **Result**: a returned object `{ ok: true, value } | { ok: false, error }` for expected business outcomes.
- **CallContext (`ctx`)**: who acts (actor), in which organization/project, with which correlation ID.
- **Tx**: a database transaction handle passed explicitly between functions (type defined in ADR-008).
- **Job handler**: the function the worker runs for one pg-boss job.

---

## A. Module structure

**BE-1. Each S-REQ module is one folder with fixed inner folders: `public/`, `http/`, `jobs/`, `application/`, `domain/`, `infra/`.**
✅ `modules/m3-monitoring/application/start-watcher.service.ts`
❌ `modules/m3-monitoring/utils/startWatcher.ts`
Why: every agent finds and places files the same way. — ADR-002 rule 3

**BE-2. Each module has three Nest modules: core, `.http`, `.jobs`.**
✅ `monitoring.module.ts`, `monitoring.http.module.ts`, `monitoring.jobs.module.ts`
❌ one `monitoring.module.ts` that declares both controllers and job handlers
Why: controllers must not load in the worker; handlers must not load in the API. — ADR-002 rule 4

**BE-3. `domain/` is pure: no Nest decorators, no database, no network, no clock reads.**
✅ `export function decideOutcome(findings: Finding[], policy: PolicyRules): PolicyOutcome { … }`
❌ `export async function decideOutcome(runId: string) { const f = await db.select()… }`
Why: pure rules are easy to test and reuse in API and worker. — ADR-002 rule 3

**BE-4. Shared infrastructure goes in `src/platform/`; business code never does.**
✅ `src/platform/queue/queue.service.ts`
❌ `src/platform/invitations/invitation.service.ts` (that is M5 business code → `modules/m5-platform/`)
Why: `src/platform/` (shared code, owner lead) is not `m5-platform` (M5 business module). — ADR-002 rule 2

## B. Dependency injection

**BE-5. Inject other modules' facades by token, typed with the contract interface.**
✅ `constructor(@Inject(AUDIT_SERVICE) private readonly audit: AuditService) {}`
❌ `constructor(private readonly audit: AuditServiceImpl) {}` (imports another module's class)
Why: consumers depend on the contract; stand-ins can replace the provider in tests. — ADR-002 rule 12

**BE-6. Constructor injection only; default (singleton) scope only.**
✅ `@Injectable() export class RunService { constructor(private readonly repo: RunRepository) {} }`
❌ `@Injectable({ scope: Scope.REQUEST })` or `moduleRef.get(...)` inside a method
Why: request scope does not exist in the worker; hidden lookups defeat the boundary lint. — ADR-002 rule 12

**BE-7. A module's core Nest module exports only its facade providers.**
✅ `exports: [{ provide: APPROVAL_GATE, useClass: ApprovalGateFacade }]`
❌ `exports: [RunApprovalRepository, DecideApprovalService]`
Why: repositories and services are private to the module. — ADR-002 rule 5

## C. Cross-module calls

**BE-8. Call another module only through its `public/` facade.**
✅ `const r = await this.approvalGate.check(ctx, { runId, environmentId })`
❌ `await db.select().from(runApprovals).where(eq(runApprovals.runId, runId))` in M2
Why: modules own their data; no access to other modules' tables or repositories. — ADR-002 rule 5

**BE-9. Use an in-process call when the consumer must see the change in the same transaction; enqueue a job (in the same transaction) when the work can happen later or touches the outside world.**
✅ `await this.audit.recordInTx(tx, ctx, event); await this.queue.sendInTx(tx, 'm2.deployment.submit', payload)`
❌ `await db.transaction(...); this.queue.send('m2.deployment.submit', payload) // after commit`
Why: no lost work between commit and enqueue; pg-boss jobs are the outbox. — ADR-002 rule 6, ADR-008

**BE-10. Never fire-and-forget. Every promise is awaited or explicitly handled.**
✅ `await this.notifications.enqueueInTx(tx, ctx, n)`
❌ `this.notifications.enqueueInTx(tx, ctx, n) // no await`
Why: unhandled promises lose errors; `no-floating-promises` lint fails. — ADR-001 rule 8

**BE-11. Use batch-read facade methods for lists; no per-row facade calls in loops.**
✅ `const runs = await this.runs.getRunSummaries(ctx, runIds)`
❌ `for (const id of runIds) rows.push(await this.runs.getRunSummary(ctx, id))`
Why: avoids N+1 queries without breaking table ownership. — ADR-002 rule 5

**BE-12. Never call RPC, Docker, GitHub or email inside an open database transaction.**
✅ read in tx1 → commit → `await rpc.getReceipt()` → write in tx2
❌ `db.transaction(async tx => { const r = await rpc.getReceipt(h); await tx.insert(…) })`
Why: long transactions hold locks and (on Neon) keep compute awake. — ADR-006 rule 13

## D. Errors and results

**BE-13. Facade methods return `Result<T>` for expected business outcomes.**
✅ `return { ok: false, error: { category: 'ineligible', code: 'M4_RUN_NOT_APPROVED', message: 'Run is not approved', reasons } }`
❌ `throw new ForbiddenException('not approved')` from a facade
Why: callers must branch on refusals; results make them visible in types. — ADR-002 rule 7 (IMP-C-003)

**BE-14. Only these failure categories exist: `invalidInput`, `denied`, `notFound`, `conflict`, `staleContext`, `ineligible`, `outcomeUnknown`.**
✅ `category: 'staleContext'` when the run changed since the user loaded it
❌ `category: 'notAllowedBecauseArchived'` (invented)
Why: one shared set maps to HTTP and UI the same way everywhere. — ADR-002 rule 7

**BE-15. Throw only for infrastructure failures and bugs; thrown errors extend `PlatformError`.**
✅ `throw new UnavailableError('rpc', { cause: err })`
❌ `throw new Error('db down')` or `return { ok: false, error: { category: 'unavailable' … } }`
Why: thrown errors trigger retries (jobs) or 503 (HTTP); results are for business outcomes. — ADR-002 rule 7, ADR-006 rule 11

**BE-16. Error codes come only from `packages/contracts/src/errors/`.**
✅ `code: ErrorCodes.M4_RUN_NOT_APPROVED`
❌ `code: 'run-not-approved'` typed inline
Why: one catalogue; the frontend maps codes to messages. Code format: ADR-007. — ADR-002 rule 7

**BE-17. Controllers convert a failed `Result` with the shared helper; they never build error bodies by hand.**
✅ `if (!r.ok) throw toProblem(r.error)` → `return r.value`
❌ `if (!r.ok) return res.status(403).json({ msg: r.error.message })`
Why: one problem+json format (ADR-007) and one status mapping. — ADR-002 rule 10

**BE-18. Error messages and `reasons` never contain secrets, SQL, stack traces or raw RPC URLs.**
✅ `message: 'RPC endpoint unreachable'`
❌ `message: \`connect failed: <RPC_URL_WITH_KEY>\``
Why: messages reach users and logs. — ADR-007, ADR-009

## E. Call context and actor

**BE-19. Every facade method takes `ctx: CallContext` as its first parameter (methods ending in `InTx` take `tx` first, then `ctx` — BE-35).**
✅ `approve(ctx: CallContext, input: ApproveRunInput): Promise<Result<ApprovalRecord>>`
❌ `approve(runId: string, userId: string)`
Why: same shape in API and worker; visible in tests. — ADR-002 rule 8 (IMP-C-004)

**BE-20. Build `ctx` only from the server-side session (API) or the job envelope (worker); never from client input.**
✅ `const ctx = this.contextFactory.fromRequest(req)` (set by `PermissionGuard`)
❌ `const ctx = { actor: { kind: 'user', userId: body.userId }, … }`
Why: the actor must come from the server (P-CONTRACT-001). — ADR-002 rule 8

**BE-21. System actions use `actor.kind = 'system'` with a component from the closed `SystemComponent` list.**
✅ `{ kind: 'system', component: 'm4.auto-approval' }`
❌ `{ kind: 'user', userId: '00000000-0000-0000-0000-000000000000' }` (fake system user)
Why: audit must show system decisions honestly (approval source System, OQ-20). Who may act as system: ADR-020. — ADR-002 rule 8

**BE-22. `ctx` carries no roles; ask M5's permission service every time.**
✅ `const d = await this.permissions.can(ctx, 'run.approve', { projectId, runId })`
❌ `if (ctx.role === 'pm')`
Why: roles and archive state change; the permission service reads current data. — ADR-002 rules 8, 10; ADR-020

**BE-23. Use async-local storage only for the correlation ID in logs.**
✅ logger reads `cls.get('correlationId')`
❌ a service reads the actor from `cls.get('user')`
Why: hidden actor state disappears in workers and tests. — ADR-002 rule 8

## F. HTTP controllers

**BE-24. Every route handler has exactly one of `@Requires('<action>')` or `@Public()`.**
✅ `@Requires('run.cancel') @Post(':runNumber/cancel')`
❌ `@Post(':runNumber/cancel')` with no decorator (fails boot check)
Why: default deny. — ADR-002 rule 10

**BE-25. Controllers don't check roles, query tables or contain business rules; they validate, call one application service, and map the result.**
✅ `return unwrap(await this.cancelRun.execute(ctx, params))`
❌ `if (user.role !== 'pm') throw …; await db.update(pipelineRuns)…`
Why: one enforcement point; business rules stay testable. — ADR-002 rules 3, 10

**BE-26. Controllers live in `http/` and are registered only in `<name>.http.module.ts`.**
✅ `@Module({ imports: [PipelineModule], controllers: [RunsController] }) export class PipelineHttpModule {}`
❌ `controllers: [RunsController]` in `pipeline.module.ts`
Why: the worker must not load controllers. — ADR-002 rule 4. One exception (lead, 5 Dec 2026, #99): the worker loads `platform/queue/http/queue-nudge.http.module.ts` for the internal nudge route (ADR-008 rule 9).

## G. Job handlers

**BE-27. Job handlers live in `jobs/`, are registered only in `<name>.jobs.module.ts`, and only the worker works jobs.**
✅ `jobs/confirm-deployment.handler.ts` registered in `DeploymentJobsModule`
❌ the API process calling `boss.work('m2.deployment.confirm', …)`
Why: Docker and signing stay off the internet-facing API. — ADR-002 rule 9

**BE-28. A handler first validates the payload with its Zod schema, then rebuilds `ctx` and re-checks permissions, then acts.**
✅ `const p = SubmitDeploymentPayload.parse(job.data); const ctx = await this.permissions.forJob(p);`
❌ `if (job.data.approved) await this.signer.sign(…)` (trusts a payload flag)
Why: job payloads are untrusted at execution time; state may have changed. — ADR-002 rules 8, 11; ADR-008; ADR-020

**BE-29. Handlers are idempotent: running the same job twice gives the same final state.**
✅ `insert … on conflict (deployment_attempt_id) do nothing`
❌ `insert into registry_entries …` with no unique key (duplicates on retry)
Why: pg-boss retries jobs. — ADR-002 rule 6; ADR-008

## H. Validation

**BE-30. Validate every HTTP input and job payload with a Zod 4 schema from `packages/contracts`.**
✅ `@Body() body` validated by the route's `ApproveRunBody` schema (Standard Schema)
❌ `class ApproveRunDto { @IsString() reason!: string }` (class-validator)
Why: one schema shared by browser forms, API and jobs. — ADR-002 rule 11

**BE-31. Wei, gas, fees, block numbers and nonces are validated as decimal strings and converted to `bigint`.**
✅ `valueWei: weiString` → `BigInt(body.valueWei)`
❌ `valueWei: z.number()`
Why: no precision loss. — ADR-005 rules 12–13

**BE-32. Schemas are strict: unknown keys are rejected.**
✅ `z.strictObject({ reason: z.string().max(500) })`
❌ `z.object({ reason: z.string() }).passthrough()`
Why: untrusted input must not smuggle fields (e.g. `actorId`). — ADR-002 rule 11, ADR-021

## I. Naming

**BE-33. Files are kebab-case with a role suffix.**
✅ `run-approvals.repository.ts`, `approvals.controller.ts`, `execute-run.handler.ts`, `approval-gate.facade.ts`, `run-approvals.table.ts`, `approve-run.schema.ts`, `decide-approval.service.ts`
❌ `RunApprovals.ts`, `approvalsCtrl.ts`, `helpers.ts`
Why: predictable names make search and review easy. — ADR-002 (PROPOSED detail)

**BE-34. Classes PascalCase; interfaces have no `I` prefix; DI tokens are UPPER_SNAKE symbols named after the interface.**
✅ `interface ApprovalGate` + `const APPROVAL_GATE = Symbol('APPROVAL_GATE')`
❌ `interface IApprovalGate` + `const approvalGateToken = 'gate'`
Why: one naming style across modules. — ADR-002 (PROPOSED detail)

**BE-35. Facade method names are verbs; a function that must join the caller's transaction ends in `InTx` and takes `tx: Tx` as its first parameter, then `ctx`.**
✅ `recordInTx(tx: Tx, ctx: CallContext, event: AuditEvent)`
❌ `auditStuff(event, tx?)` or a hidden transaction from async-local storage
Why: transaction participation is visible at the call site. — ADR-008 rule 19 (IMP-C-002), ADR-002 rule 8

**BE-36. Imports inside `apps/api` use relative paths with `.js` extensions (ESM, NodeNext).**
✅ `import { RunRepository } from '../infra/run.repository.js'`
❌ `import { RunRepository } from '../infra/run.repository'`
Why: NodeNext ESM requires extensions; missing ones fail at run time. — ADR-001 rule 6
