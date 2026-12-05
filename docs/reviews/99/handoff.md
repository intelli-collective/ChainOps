# Review Handoff - #99 add transactional queue service

## 1. Phase

- Ticket: #99 / T-P-010 - add QueueService on pg-boss with in-transaction send
- Module: M1-owned shared platform queue
- Developer: Trishan
- Development tool: Codex
- Date: 2026-12-05

## 2. Objective

Provide the C-006 transaction-bound enqueue service and worker registration, provision the registry in the migrator, and verify runtime behavior with restricted PostgreSQL roles.

## 3. Implemented

- Pin pg-boss 12.40.1 and bind one instance per process through the platform queue service.
- Provision primary and dead-letter queues as the migrator. Apply the reviewed narrower app grants through a custom migration.
- Validate queue payloads from the shared registry and enqueue with the caller's Drizzle transaction.
- Dispatch jobs only in the worker, restore correlation context, route non-retryable failures to dead letters, and drain active work on shutdown.
- Supply standard and Neon polling settings and a helper for testing idempotent effects on repeated delivery.
- Dispatch scoped periodic jobs using providers registered by the owning worker module. Each queue, organization, and scheduling window has a stable job ID.
- Send a best-effort POST to the worker-only nudge listener after commit. Keep the standard poll and aligned Neon sweep as fallback.

## 4. Changed files

- A `apps/api/db/migrations/0002_platform_queue_grants.sql`
- A `apps/api/db/migrations/meta/0002_snapshot.json`
- M `apps/api/db/migrations/meta/_journal.json`
- M `apps/api/package.json`
- M `apps/api/src/main.spec.ts`
- M `apps/api/src/main.ts`
- M `apps/api/src/migrate.ts`
- M `apps/api/src/platform/db/database.int.spec.ts`
- M `apps/api/src/platform/db/database.pool.ts`
- M `apps/api/src/platform/db/database.service.ts`
- A `apps/api/src/platform/errors/platform.error.ts`
- A `apps/api/src/platform/http/public.decorator.ts`
- M `apps/api/src/platform/platform.module.ts`
- A `apps/api/src/platform/queue/http/queue-nudge.controller.ts`
- A `apps/api/src/platform/queue/http/queue-nudge.http.module.ts`
- A `apps/api/src/platform/queue/periodic-queue.spec.ts`
- A `apps/api/src/platform/queue/periodic-queue.ts`
- A `apps/api/src/platform/queue/queue-nudge.client.ts`
- A `apps/api/src/platform/queue/queue-profile.spec.ts`
- A `apps/api/src/platform/queue/queue-profile.ts`
- A `apps/api/src/platform/queue/queue-registry.ts`
- A `apps/api/src/platform/queue/queue.service.ts`
- M `apps/api/src/worker.module.ts`
- M `apps/api/src/worker.ts`
- A `apps/api/test/support/queue/assert-delivered-twice.ts`
- M `apps/api/tsconfig.json`
- M `pnpm-lock.yaml`

## 5. Approved references

- `docs/predev/01-Decisions/ADR/ADR-008-jobs-pg-boss.md`, rules 1–10, 12–23 and 26
- `docs/predev/01-Decisions/ADR/ADR-006-database-hosting-and-connections.md`, rules 7–12
- `docs/predev/02-Platform/Jobs-Queue-and-Outbox.md`, JOB-02–20
- `docs/predev/02-Platform/Testing-Conventions.md`, TST-03 and TST-08
- `docs/predev/04-Contracts/contracts.d.ts`, §3 and §8
- `docs/predev/04-Contracts/Jobs-and-Events.md`, §1–2
- `docs/predev/07-Development-Plan/Spike-Results/SP-04a.md` and `SP-07.md`
- Requirements: C-006, FR-M1-072…076, NFR-008, NFR-018, BR-011 and BR-019
- Lead decision: tenant-scoped periodic payload providers approved in the #99 follow-up.

## 6. Acceptance criteria

| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
| --- | --- | --- |
| #99 AC1 | Met | PostgreSQL test `[#99 AC1, AC2, AC4]` verifies roll back and commit plus visibility through a separate pool. |
| #99 AC2 | Met | The same test sends and works `m1.process-github-event` and checks routing to its `.dead` queue. The registry unit test checks every published name. |
| #99 AC3 | Met | PostgreSQL test `[#99 AC3]` sends a real SIGTERM to a child using the Nest worker entry point, then verifies the persisted completed state. |
| #99 AC4 | Met | The same AC1/2/4 test reads the handler's role and verifies denial of queue creation and database DDL. |
| Periodic scope | Met | PostgreSQL test `[JOB-14]` checks missing provider, two real UUID scopes and duplicate suppression. Unit test `[JOB-14]` checks the aligned Neon schedule. |
| Post-commit wake-up | Met | PostgreSQL test `[JOB-08]` observes the internal HTTP wake-up only after commit. API test `[ADR-008 rule 9]` confirms 404 on the public API. |

## 7. Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
| --- | --- | --- | --- |
| `pnpm lint` | Workspace | PASS | 7 tasks succeeded. |
| `pnpm typecheck` | Workspace | PASS | 6 tasks succeeded. |
| `pnpm test` | Unit | PASS | 648 tests passed across contracts, config and API. |
| `pnpm test:int` | PostgreSQL 18 | PASS | 13 tests passed, including periodic fan-out, post-commit wake-up, worker shutdown and role restrictions. |
| `pnpm --filter @chainops/api exec drizzle-kit check` | Migration history | PASS | History valid. |
| `pnpm db:generate` | Migration drift | PASS | No schema changes. |
| `git diff --check` | Change formatting | PASS | No whitespace errors. |

- Coverage: UNAVAILABLE - coverage was not enabled.
- Not run: Neon idle-hour measurement (SP-04b), Docker production image build, or product E2E.
- Limitations: PostgreSQL integration uses a disposable standard-profile instance. The unit suite checks Neon profile settings without connecting to Neon.
- Failures: the first integration run found that pg-boss rejects an explicitly undefined heartbeat setting. The code now omits optional settings when absent. Initial follow-up tests exposed a worker listener type error and a one-job drain with a long polling backstop. The reruns passed after fixing both.
- Flaky tests: none observed.
- Untested acceptance criteria: none in the PostgreSQL fixture.

## 8. Known limitations and unfinished items

- The owning module registers `providePeriodicPayloads(queue, provider)` before `every()`. It supplies real organization IDs from its approved data source. Production module registrations belong to the owning handler tickets.
- Built-in cron stays disabled to preserve the narrower grants from SP-04a. The worker listener depends on #86 keeping `CHAINOPS_WORKER_PORT` unpublished and out of Caddy's routes. The shared API does not mount the endpoint.
- ASSUMPTION: recurring work is safe to repeat per organization and window. Scheduler state is in process, with duplicate rows suppressed by the stable ID while the job is retained. A failed dispatch can run in the next window.
- ASSUMPTION: use the proposed reconciliation retry cap from Jobs-and-Events §2.2 until LATER-M2-001 supplies a different value.

## 9. Git

- Base branch: main
- Base commit SHA: `b58fd0a9a93588227177166696b676a3c110b034`
- Implementation branch: `99-add-transactional-queue-service`
- Reviewed implementation commit SHA: `f614969aa8d7f8585af20846317af8fef773315d`
- Pushed to origin: yes
- Working tree at handoff: implementation committed. Handoff recorded separately.
- PR: [#317](https://github.com/intelli-collective/ChainOps/pull/317), draft

## 10. Instructions for Claude's review

- Review range: `b58fd0a9a93588227177166696b676a3c110b034...f614969aa8d7f8585af20846317af8fef773315d`
- Focus first on: app-role grants, transaction reuse, terminal failure handling, tenant payload sourcing, post-commit notification, and worker-only listener isolation.
- Security surfaces touched (A-K from the security invariants): B, I, J, K.
- Documentation consistency check needed: yes, check periodic registration and delivery of internal nudges against C-006, ADR-008 and the recorded spike.
- Commands to re-run: `pnpm test:int`, `pnpm --filter @chainops/api exec drizzle-kit check`, and `pnpm db:generate`.
- Out of scope, don't review: business handlers, independent Compose work, and Neon cost measurements.
