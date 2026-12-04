# ADR-002 — Backend: NestJS, module mapping, cross-module calls, validation, worker entry

Status: Accepted (owner, 2026-12-03, Gate 1) · **Amended by ADR-029 (3 Dec 2026)**

Terms used here:
- **NestJS module**: a class marked `@Module` that groups controllers and providers and declares what it exports.
- **Provider**: a class or value that NestJS creates and injects (dependency injection, "DI").
- **DI token**: the key used to ask DI for a provider, e.g. `AUDIT_SERVICE`.
- **Facade**: the small exported interface that other modules use to talk to a module. It lives in the module's `public/` folder.
- **Guard / pipe / filter / interceptor**: NestJS hooks that run around each HTTP request (guard = may it run?; pipe = validate input; filter = turn errors into responses; interceptor = wrap the call, e.g. for logging).
- **Job handler**: a function in the worker that processes one pg-boss job.
- **Call context**: the object that says who is acting (actor), in which organization and project, with which correlation ID.

## Context
- NestJS 12 with the Express adapter; worker = same codebase via `createApplicationContext` [Gate1 OQ-01, 2026-12-03].
- Modules are ownership slices in one codebase (DECIDED, master prompt §1.3). Signing is server-side through M1 only, and only M2's worker may call it (FR-M1-070; ADR-017).
- Queue = pg-boss, owned by M1; no Redis (DECIDED). Job conventions: ADR-008.
- Requirements served: DEC-M1-001, SYS-003, SYS-006, FR-M1-032, FR-M1-070, FR-M1-074, FR-M5-012, FR-M5-069, FR-M5-079, FR-M5-090, BR-001, BR-010, BR-015, BR-017, NFR-001, NFR-002, XMOD-001…010, INT-001, INT-004, P-CONTRACT-001, P-CONTRACT-002, DEC-M2-009, DEC-M3-007, DEC-M5-009.
- S-REQ `04-Architecture/Module-Boundaries.md` and `Shared-Services.md`: modules own their data; shared services (permissions, audit, notifications) are provided by M5.

## Decision
1. **Framework.** NestJS 12 (`@nestjs/core` 12.x, pinned exactly) with the Express adapter (`@nestjs/platform-express`). The API is created with `NestFactory.create(AppModule, { rawBody: true })` so the GitHub webhook route can verify the signature on the raw body (ADR-018).
2. **Module mapping.** One top-level Nest module per S-REQ module:

   | S-REQ module | Folder `apps/api/src/modules/…` | Nest module class | Owner |
   |---|---|---|---|
   | M1 Pipeline & Execution | `m1-pipeline` | `PipelineModule` | Trishan (lead) |
   | M2 Deployment & Registry | `m2-deployment` | `DeploymentModule` | Member 2 |
   | M3 Monitoring & Alerts | `m3-monitoring` | `MonitoringModule` | Member 3 |
   | M4 Security & Governance | `m4-governance` | `GovernanceModule` | Kaveesha |
   | M5 Platform & Access | `m5-platform` | `PlatformAccessModule` | Member 5 |

   Shared infrastructure (database, queue, config, logger, errors, correlation) lives in `apps/api/src/platform/` as `PlatformModule` (owned by the lead). **Name warning:** the code folder `src/platform/` is shared infrastructure; the M5 module is `m5-platform` / `PlatformAccessModule`. They are different things.
3. **Inner folders of every module** (fixed; empty folders allowed):
   - `public/` — the facade: interfaces re-exported from `packages/contracts/src/<mX>/`, DI tokens, and the Nest module that exports the facade providers. The **only** folder other modules may import.
   - `http/` — controllers and HTTP-only request/response mapping.
   - `jobs/` — pg-boss job handlers.
   - `domain/` — pure business rules (no Nest, no database, no I/O). Easy to unit test.
   - `infra/` — Drizzle table definitions, repositories, external clients (Docker, RPC, GitHub).
   - `application/` — services that run use cases: they open transactions, call `domain/`, `infra/` and other modules' facades.
   (`application/` is added to the five folders named in IMP-X-010 so use-case services have one fixed home. PROPOSED by this ADR's writer; it changes no Gate 1 decision.)
   Sub-modules per S-REQ submodule are allowed inside a module folder; they follow the same inner layout.
4. **Three Nest modules per S-REQ module.** `<name>.module.ts` (core providers and facade exports), `<name>.http.module.ts` (controllers; imports core), `<name>.jobs.module.ts` (job handlers; imports core). `AppModule` imports `PlatformModule` and the five `*.http.module.ts`; `WorkerModule` imports `PlatformModule` and the five `*.jobs.module.ts`. Controllers never load in the worker; job handlers never load in the API.
5. **Cross-module calls go through facades only.** A module uses another module only by injecting a facade token exported from that module's `public/` folder. It never imports another module's repositories, table objects, services or SQL, and never reads or writes another module's tables (Database-Conventions DB-12). Interfaces for facades are declared in `packages/contracts/src/<provider>/` (Phase 3 contract catalogue). The only data-level link allowed across modules is a foreign key to the provider's primary key (ADR-004). Dashboards and summary screens read through provider **batch-read** methods (e.g. `getRunSummaries(ctx, runIds)`) to avoid one call per row. The boundary lint rule (ADR-001 rule 9) enforces the import part.
6. **How modules talk (IMP-C-001, two-tier rule).**
   - **Tier 1 — in-process call** through a facade, for reads and for writes that must commit together with the caller's change (same database transaction; transaction-passing rules in ADR-008).
   - **Tier 2 — pg-boss job** enqueued **in the same transaction** as the business change, for anything asynchronous, slow, external (Docker, RPC, GitHub, email) or retryable. A "domain event" is simply a named queue with a documented payload (ADR-008). There is no separate event bus.
   - Never fire-and-forget after commit. Every async consumer must be idempotent (ADR-008).
   - Agent rule: "If the consumer must see the change atomically → in-process call in the same transaction. If it can happen later or touches the outside world → enqueue a job in the same transaction."
7. **Errors and results from facade calls (IMP-C-003).**
   - **Expected business outcomes** that a caller must branch on are **returned**, not thrown, as a discriminated result:
     ```ts
     type Result<T> =
       | { ok: true; value: T }
       | { ok: false; error: { category: FailureCategory; code: ErrorCode; message: string; reasons?: DenialReason[] } };
     type FailureCategory =
       'invalidInput' | 'denied' | 'notFound' | 'conflict' | 'staleContext' | 'ineligible' | 'outcomeUnknown';
     ```
     Categories follow S-REQ's proposed outcome set (completed, accepted, invalidInput, denied, staleContext, ineligible, unavailable, outcomeUnknown), plus `notFound` and `conflict`. "completed" and "accepted" are `ok: true`; when work was only queued, `value` says so (e.g. `{ accepted: true, jobId }`).
   - **Unexpected or infrastructure failures** are **thrown**: `UnavailableError` (database, RPC, Docker, GitHub unreachable — S-REQ category `unavailable`) and ordinary programmer errors. Thrown errors extend one base class `PlatformError` from `apps/api/src/platform/errors/`.
   - `code` values come from the single error-code catalogue (`packages/contracts/src/errors/`, `04-Contracts/Error-Codes.md`). Code format and the HTTP mapping (problem+json) are fixed by ADR-007.
   - Controllers turn a failed `Result` into an HTTP problem response through one shared helper; they never invent codes.
8. **Call context (IMP-C-004).** Every facade method takes an explicit parameter `ctx: CallContext` — first, or second after `tx` for methods that join the caller's transaction (`…InTx(tx, ctx, input)`, ADR-008 rule 19):
   ```ts
   type Actor =
     | { kind: 'user'; userId: string }
     | { kind: 'system'; component: SystemComponent; onBehalfOfUserId?: string };
   interface CallContext {
     actor: Actor;
     organizationId: string;
     projectId?: string;
     correlationId: string;
   }
   ```
   - The API builds `ctx` after authentication from the server-side session and the route's org/project path parameters (resolved and membership-checked by M5). **Never** from request body fields such as `userId` or `actorId`.
   - A job handler rebuilds `ctx` from the job envelope (actor, organization, project, correlation ID) and re-checks permissions before acting (`permissions.forJob(payload)`, ADR-008 / ADR-020).
   - `SystemComponent` is a closed list of string literals defined in `packages/contracts` (e.g. `'m4.auto-approval'`, `'m1.webhook'`); who may act as `system` is ADR-020.
   - `ctx` carries no roles or permissions. Permission checks always ask M5's permission service with the current data.
   - Async-local storage (Node's `AsyncLocalStorage`, through `nestjs-cls`) is used **only** to put the correlation ID into log lines (ADR-009), never to pass the actor.
9. **Worker entry.** `apps/api/src/worker.ts` calls `NestFactory.createApplicationContext(WorkerModule)` — no HTTP server for business routes. Only the worker registers pg-boss handlers, has Docker access, and can resolve the signer. The API may *send* jobs but never *works* them. One worker container in MVP; per-queue concurrency is set in code (ADR-008). The worker's internal-only port (health, nudge) is defined in ADR-008/ADR-009 and is never published.
10. **Request pipeline (default deny).** Global, in this order:
    1. `CorrelationInterceptor` — reads or creates the request ID (ADR-009).
    2. `SessionAuthGuard` (M5) — loads the session; routes marked `@Public()` skip it.
    3. `PermissionGuard` (M5) — every handler must carry exactly one of `@Requires('<action>')` or `@Public()`. A handler with neither fails a boot-time check and a unit test. The guard resolves org/project from the path, builds `ctx`, and calls M5's permission service. The archived-project check (BR-023) lives **inside** the permission service, so modules don't re-implement it.
    4. Validation (rule 11).
    5. `ProblemDetailsFilter` — maps errors to problem+json (ADR-007).
    Action names come from the permission catalogue (`04-Contracts/Permission-Catalogue.md`, Phase 3).
11. **Validation.** Zod 4. Request, response and job-payload schemas live in `packages/contracts` and are shared with the frontend. HTTP input is validated through Nest 12's Standard Schema support (a common interface that Zod implements); job payloads are validated with the same schemas at the start of every handler. Wei and block numbers are validated as decimal strings (ADR-005). class-validator and class-transformer are not used. ASSUMPTION: the exact Nest 12 decorator syntax for Standard Schema validation is checked in the scaffold PR; if it differs from the discovery note, only the helper in `src/platform/validation/` changes.
12. **DI rules.** Constructor injection only. Facades are injected by token (`@Inject(AUDIT_SERVICE) private readonly audit: AuditService`), not by class. Providers are singletons (default scope); request-scoped providers are not used (they don't exist in the worker).

Accepts: IMP-X-009, IMP-X-010, IMP-X-011, IMP-X-012, IMP-X-013, IMP-X-014, IMP-C-001, IMP-C-003, IMP-C-004

## Options considered
- Plain Fastify or Express (X-009 B/C): lighter, but every member would invent structure; the biggest risk with five AI agents.
- One Nest module per feature (X-010 B): about 78 modules. Layered folders (C): mixes owners in every folder.
- Read-only SQL joins across modules (X-011 B) or a shared repository layer (C): faster to code, but couples schemas and breaks ownership.
- Manual permission checks per controller (X-012 B): drifts across five agents.
- class-validator DTOs (X-013 B): classes can't be reused in the browser. nestjs-zod (C): an extra dependency Nest 12 no longer needs.
- Separate worker app (X-014 B): doubles build config. API also processes jobs (C): would put Docker access on the internet-facing API.
- In-process calls only (C-001 A): work lost if the process crashes between commit and call. Generic event bus (C-001 B): more machinery to build and test.
- Throw typed errors everywhere (C-003 A): callers forget to handle expected denials. Mix per module (C): mismatches at integration.
- Async-local context or request-scoped providers for the actor (C-004 B/C): invisible in workers and tests.

## Consequences
- Positive: one structure for every module; facades can be replaced by stand-ins on day one, so modules can be built in parallel.
- Positive: one permission enforcement point for HTTP, and the same service is reused by jobs.
- Negative: facade signatures are longer (`ctx` first, `tx` where needed). Some screens need extra batch-read methods.
- Negative: two kinds of failure handling (result vs throw) must be taught; Backend-Conventions gives examples.
- Follow-ups: facade interfaces and `SystemComponent` list (Phase 3 contracts); permission catalogue (Phase 3); exact Standard Schema syntax (scaffold PR); signer DI restriction details (ADR-017).

## Security notes
- Default deny: a route without `@Requires` or `@Public` cannot ship.
- The actor always comes from the server-side session or the job envelope, never from client input (P-CONTRACT-001).
- Job handlers re-check permissions and archive state at execution time; payload flags such as `approved: true` are never trusted (ADR-008/ADR-020).
- The Docker socket proxy and signing keys are only reachable from the worker process (ADR-015, ADR-016).

## Verification
- Unit test: iterate all registered routes; each has `@Requires` or `@Public`.
- Lint test: a cross-module import outside `public/` fails.
- Integration test: a facade that returns `{ ok: false, error: { category: 'denied' } }` produces HTTP 403 problem+json through the shared helper.
- Worker smoke test: `node dist/worker.js` starts without opening an HTTP business port, and the API process registers no job handlers.

## Sources
- @nestjs/core 12.6.3 — https://www.npmjs.com/package/@nestjs/core (checked 2026-12-02)
- Nest 12 migration guide (ESM, Standard Schema validation, Vitest default for ESM, Express adapter drains in-flight requests on shutdown) — https://docs.nestjs.com/migration-guide (checked 2026-12-02)
- zod 4.6.7, zod-openapi 6.0.3, class-validator 0.15.1 — npm registry (checked 2026-12-02)
- @nestjs/swagger 12 `standardSchemaConverter` — https://github.com/nestjs/swagger/releases/tag/12.0.0 (checked 2026-12-02)
- pg-boss `send()` with a custom `db` joins the caller's transaction — https://pgboss.io/api/jobs; pg-boss 12.40.1 `dist/adapters/drizzle.d.ts` (checked 2026-12-02)
- Discovery: `P1-Platform-and-Data.md` IMP-X-009…014; `P1-Contracts.md` IMP-C-001, C-003, C-004.
