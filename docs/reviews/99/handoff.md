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

## Fix round 1

- Date: 2026-12-05. Fixes made with Claude Code, which also wrote the review. Re-review in a fresh session.
- Previous reviewed SHA: `f614969aa8d7f8585af20846317af8fef773315d`
- New reviewed SHA: `ca88ade58e67c90ad5731d3c0932d272a48f0edc`
- Base unchanged: `b58fd0a9a93588227177166696b676a3c110b034`. Review delta: `f614969..ca88ade` (`ce006d2` in that range only updates this handoff).
- Pushed to origin: no. Working tree: code committed; handoff and review report committed after it.
- PR: [#317](https://github.com/intelli-collective/ChainOps/pull/317). It needs the C-006 consumers (M1, M2, M3, M5) tagged.
- Lead approvals, given in the development session on 2026-12-05: add the periodic payload provider to C-006 (additive), make the R99-08 doc edits, and ignore `docs/**` in ESLint.

| Finding | What changed | File paths | Test evidence |
| --- | --- | --- | --- |
| R99-01 | Start-up dispatch of the sweep and recovery queues has an ID unique to that start. | `apps/api/src/platform/queue/periodic-queue.ts`, `queue.service.ts` | int `[JOB-14] runs at every start and isolates a failing tenant`; unit `[JOB-09]` |
| R99-02 | Tenants are dispatched independently. A failed window is retried (60 s on `standard`, next hourly sweep on `neon`) and logged with a reason code. | same | same int test; unit `[JOB-14] retries a failed dispatch in the same window` |
| R99-03 | Every periodic queue dispatches the current window at start. Cleanups keep the stable ID. | `periodic-queue.ts` | unit `[JOB-14] runs a daily task at start and again on the next wall-clock boundary` |
| R99-04 | pg-boss stops without waiting for providers. The wait for them is limited to 5 s. | `periodic-queue.ts`, `queue.service.ts` | unit `[ADR-008 rule 6] stops waiting for a hung provider` (scheduler only) |
| R99-05 | `providePeriodicPayloads`, `PeriodicQueueName` and `PeriodicPayloadProvider` added to C-006. | `packages/contracts/src/m1/queue.ts`, `docs/predev/04-Contracts/contracts.d.ts`, `Contract-Catalogue.md`, `Jobs-and-Events.md` | `pnpm typecheck` |
| R99-06 | A failed nudge logs a warning without the URL. The commit still succeeds. | `queue.service.ts` | int `[JOB-08] keeps the commit and warns when the worker cannot be nudged` |
| R99-07 | A send outside `withTransaction` logs a warning. | `database.service.ts`, `queue.service.ts` | same int test |
| R99-08 | ADR-008 rules 7 and 8: built-in cron off on both profiles. BE-26: worker nudge controller exception. | `ADR-008-jobs-pg-boss.md`, `Backend-Conventions.md`, `Jobs-Queue-and-Outbox.md` | documentation only |
| R99-09 | Timers target the next wall-clock boundary. | `periodic-queue.ts` | unit `[JOB-14] does not skip a window when a timer fires before the wall-clock boundary` |

- Also changed: `eslint.config.js` ignores `docs/**`. The pre-commit hook could not lint `contracts.d.ts`, which belongs to no TypeScript project.

| Command (at `ca88ade`) | Result | Key output |
| --- | --- | --- |
| `pnpm lint --force` | PASS | 7 tasks succeeded. |
| `pnpm typecheck --force` | PASS | 6 tasks succeeded. |
| `pnpm test --force` | PASS | 611 contracts and 22 API tests. |
| `pnpm --filter @chainops/config test` | PASS | 24 tests. |
| `pnpm test:int` | PASS | 15 tests on PostgreSQL 18. |
| `pnpm --filter @chainops/api exec drizzle-kit check` | PASS | History valid. |
| `pnpm db:generate` | PASS | No schema changes. |
| `git diff --check origin/main...HEAD` | PASS | No whitespace errors. |
| `python3 -I docs/predev/08-Review/scripts/consistency.py docs/predev` | FAIL | Two hits (`Shared-Tables.md:803`, `ADR-021…:73`), identical at `f614969`. |

- Not run: coverage, Neon measurement, Docker production build, product E2E, CI.
- Findings not fixed: none.
- Still open from the review: `21d6baf` has not been reviewed, and the single suite-level integration failure noted in the report has no captured cause.
- Re-run: `pnpm test` and `pnpm test:int`.

## Rebase onto main (after fix round 1)

- Date: 2026-12-05. Reason: PR #317 conflicted with `main` after #80 and #101 merged.
- Old base / head: `b58fd0a9a93588227177166696b676a3c110b034` / `27c77b28d833c2ca93496b35e39f12625f26cbdf`
- New base: `169ec0f092208a33a1a43ce5458e0a305e5d45eb`
- New reviewed SHA: `3dd282c6e2bc6abf6a9c47e9f3fa6d67fd1de420`
- Compare: `git range-diff b58fd0a..27c77b2 169ec0f..0b962a4`
- SHA map: `21d6baf` → `36c8123`, `f614969` → `758f47e`, `0b4948e` → `671acc9`, `4ada7cb` → `4f5dd29`, `0c90c88` → `ce76def`, `ca88ade` → `3dd282c`.

| Conflict | Resolution |
| --- | --- |
| `apps/api/tsconfig.json` (text) | Kept the `include` line from `main`. Its `test` entry covers the branch's `test/support/queue`. The file is identical to `main`. |
| `apps/api/test/support/db/test-database.ts` (type error, #101) | This branch brands `Tx`. Added the cast `body(tx as Tx)`, folded into `36c8123`. This is the only change to files that came from #80 or #101. |

| Command (at `3dd282c` code) | Result | Key output |
| --- | --- | --- |
| `pnpm lint --force` | PASS | 7 tasks succeeded. |
| `pnpm typecheck --force` | PASS | 6 tasks succeeded. |
| `pnpm test --force` | PASS | 611 contracts and 29 API tests. |
| `pnpm --filter @chainops/config test` | PASS | 24 tests. |
| `node --test ".github/scripts/test/*.test.mjs"` | PASS | 34 tests. |
| `pnpm test:int` | PASS | 20 tests in 2 files, including the #101 harness. |
| `pnpm --filter @chainops/api exec drizzle-kit check` | PASS | History valid. |
| `pnpm db:generate` | PASS | No schema changes. |
| `pnpm build` | PASS | 4 tasks succeeded. |
| `docker build -f apps/api/Dockerfile -t chainops-app:ci .` | PASS | Image built. |
| `pnpm exec commitlint --from origin/main --to HEAD` | PASS | No problems. |
| `pr-checks.mjs title` and `body` on PR #317 | PASS | Both ok. |
| `git diff --check origin/main...HEAD` | PASS | No whitespace errors. |

- `pnpm typecheck`, `pnpm test` and `pnpm test:int` also passed at `36c8123`, `758f47e`, `671acc9` and `3dd282c`.
- With `withRollbackTx`, `sendInTx` logs `queue.nudge_skipped`, because that transaction never commits.

## CI fix after the rebase

- New reviewed SHA: `98ab974474a75dedeae60c589ec67006bea0b62e` (previous `3dd282c6e2bc6abf6a9c47e9f3fa6d67fd1de420`). Between them, only `turbo.json` and `docs/reviews/99/` changed.
- Failure: CI `test-unit` at `380b93b` (run 47484972275). Four API suites could not resolve `@chainops/contracts`, because the `test` task did not build it first. Earlier local passes used an existing `dist`.
- Fix: `turbo.json` `test` now depends on `^build`, like `lint` and `typecheck`.
- Verified in a clean worktree with no `dist`: before the fix, 4 API suites failed. At `98ab974`, `pnpm test --force` (611 contracts, 29 API), `pnpm lint --force`, `pnpm test:int` (20) and the CI script tests (34) passed.
- Correction: the "also passed at `36c8123`, `758f47e`, `671acc9` and `3dd282c`" note above reused one built tree. On a clean checkout, `pnpm test` at those commits needs `pnpm build` first.

## Fix round 2

- Date: 2026-12-05. Fixes made with Claude Code in the session that wrote review round 2. Re-review in a fresh session.
- Previous reviewed SHA: `98ab974474a75dedeae60c589ec67006bea0b62e`
- New reviewed SHA: `c7bd30e4c0be4cb1f5d940499725eea49a5d6565`
- Rebased onto `main` first. New base: `2a06a58ef6b4cb4a331cfed737b0ce9f1b19abd4`. Old base / head: `169ec0f092208a33a1a43ce5458e0a305e5d45eb` / `23fbb906de08806092399adb03f609317dad7790`. `git range-diff 169ec0f..23fbb90 2a06a58..c7bd30e`: commits 1-13 identical (`98ab974` → `b7b5c17`), no conflicts. New: `5f656da` (review round 2), `c7bd30e` (fixes).
- Pushed to origin: no.

| Finding | What changed | File paths | Test evidence |
| --- | --- | --- | --- |
| R99-10 | Every handler failure logs queue, job ID and a code or error name. `job.dead_lettered` when the error is non-retryable or retries are used up, `job.failed` otherwise. The pg-boss `error` event logs the error name. | `apps/api/src/platform/queue/queue.service.ts` | int `[ADR-008 rule 18]` |
| R99-11 | The worker still stops the queue in `beforeApplicationShutdown`. The API stops it in `onApplicationShutdown`, after HTTP closes. `stop()` holds the shared logic. | same | int `[ADR-008 rule 6] the API finishes an in-flight send ...` |
| R99-12 | PR #317 body rewritten, not yet applied (waits for the push). | none | UNAVAILABLE - not applied |

| Command (at `c7bd30e` code) | Result | Key output |
| --- | --- | --- |
| `pnpm lint --force` | PASS | 7 tasks succeeded. |
| `pnpm typecheck --force` | PASS | 6 tasks succeeded. |
| `pnpm test --force` | PASS | 611 contracts and 29 API tests. |
| `pnpm --filter @chainops/config test` | PASS | |
| `pnpm test:int` | PASS | 22 tests. |
| `pnpm --filter @chainops/api exec drizzle-kit check` | PASS | History valid. |
| `pnpm db:generate` | PASS | No schema changes. |
| `pnpm build` | PASS | 4 tasks succeeded. |
| `node --test ".github/scripts/test/*.test.mjs"` | PASS | 34 tests. |

- The two new tests were not run against the old code. The round 2 probes reproduced both findings there.
- Not run: Docker image build, coverage, Neon, product E2E, CI.
- Known limitation (R99-10): a job dead-lettered by expiry or a lost heartbeat does not pass through the handler wrapper and is not logged.
- Not fixed: R99-13 (Configuration List entry for the migrate step) stays with the lead and #86.
- Re-run: `pnpm test:int`.

## Fix round 2, addition

- Date: 2026-12-05. New reviewed SHA: `00d1124324afcc5dcf88f5121c6d327ae37629cc` (previous `c7bd30e4c0be4cb1f5d940499725eea49a5d6565`). Base unchanged.
- R99-13: the Configuration List now names `migrate` for `CHAINOPS_INSTALL_PROFILE` and `CHAINOPS_RUN_TIMEOUT_MINUTES` (`docs/predev/02-Platform/Configuration-List.md`). #86 still has to pass both to the migrate service.
- Not pushed.
