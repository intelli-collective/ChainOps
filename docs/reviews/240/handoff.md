# Review Handoff - #240 A crashed run ends clearly

## 1. Phase
- Ticket: #240 / P-09 (TM11) - fix(m1): a crashed run ends clearly
- Module: M1 Pipeline & Execution
- Developer: Trishan
- Development tool: Claude Code (Opus 5.6)
- Date: 2026-12-27

## 2. Objective
A run never stays Running forever. After a worker crash the run ends as Execution error with a reason on the run page, and its container and volume are removed.

## 3. Implemented
- `RunRecoveryService`: ends a Running run in two transactions with the Docker removal between them. It keeps a decided outcome, ends a run with a pending cancel request as Cancelled, and hands the run on (M4, `run.failed`) only when it wrote the outcome.
- `m1.execute-run`: a redelivery (`retryCount > 0`) that cannot claim the run recovers it; the dead letter does the same after an error past the claim. No stage runs again.
- `m1.sweep-orphan-containers` handler: at worker start and every 600 s, ends runs more than 5 minutes past the limit, then removes leftovers of finished, expired and unknown runs.
- `RunDockerClient`: `listLeftovers` (containers and volumes of this install) and `removeLeftovers` (also a volume with no container).
- `outcomeReason` on M1's own run detail response, and the reason on the run page for Execution error.
- Demo seed: the Running fixture #130 is still recognised after a sweeper ended it.

## 4. Changed files
`git diff --name-status 0ddbf319...2036aa3d`: 23 files, 1,166 insertions, 16 deletions. Over the ~600-line aim; about two thirds is tests.
- `apps/api/src/modules/m1-pipeline/application/`: `run-recovery.service.ts` (A), `run-read.service.ts`, `runs-query.service.ts`, `cancel-run.service.ts` (M)
- `.../jobs/`: `sweep-orphan-containers.handler.ts` + `.int.spec.ts` (A), `execute-run.handler.ts` + `.int.spec.ts` (M)
- `.../infra/`: `run-execution.repository.ts` (M), `docker/run-docker.client.ts` + `.spec.ts` + `.int.spec.ts` (M)
- `.../http/runs.controller.int.spec.ts`, `.../pipeline.jobs.module.ts` (M)
- `apps/api/test/`: `demo-runs.int.spec.ts`, `support/m1/demo-runs.ts` (M)
- `apps/web/src/features/m1-pipeline/runs/`: `runs.ts`, `runs-screen.tsx`, `runs.module.css`, `runs.spec.mjs`, `runs-dom.spec.mjs`, `test-stubs.mjs` (M)
- `docs/predev/07-Development-Plan/Deferred-Decisions/M1.md` (M, lead path)

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md` - rules 1.3, 1.4, 8.1-8.6
- `docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md` - rule 10.3
- `docs/predev/04-Contracts/Jobs-and-Events.md` - rows `m1.execute-run`, `m1.sweep-orphan-containers`
- `docs/predev/02-Platform/Jobs-Queue-and-Outbox.md` - JOB-13, JOB-14
- Requirements: FR-M1-046, FR-M1-076, AC-M1.7.F02. Figma 6290:46120.
- Not approved / open: ending a run that is still Queued when its job dead-letters (OPEN in Jobs-and-Events); not built.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| [#240] Killed worker mid-run → run finalized by sweeper (integration) | Met | `sweep-orphan-containers.handler.int.spec.ts`: "Killed worker mid-run → run finalized by sweeper", "runs at worker start through the real queue and permission rules" |
| AC-M1.7.F02 a crashed worker does not leave a run Running | Met | `execute-run.handler.int.spec.ts`, block "[#240] a run whose worker is gone"; one-off `kill -9` check (section 7) |
| AC-M1.7.F02 a settled outcome is not rewritten | Met | same block: "keeps a decided outcome when the worker died with Cleanup pending / running" |
| AC-M1.7.F02 orphan cleanup runs through the shared queue | Met | sweep spec; `run-docker.client.int.spec.ts` "[#240] finds and removes what a dead worker left" (real Docker) |
| Ticket steps 1-3 in the running app, by a non-author | Not verified | To be run on the PR (DoD A19) |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `vitest run --project unit` (apps/api) | all API unit tests | PASS | 1171 tests |
| `vitest run --project integration` | 26 M1 files outside `jobs/`, the Docker client and the runs controller | PASS | 213 passed, 1 skipped |
| `vitest run --project integration` | M1 `jobs/`, app and worker wiring, create project, demo seeds, walking skeleton | PASS | 99 tests |
| `vitest run --project integration` | runs controller and sweeper, after their last edit | PASS | 28 tests |
| `vitest run --project integration` | `run-docker.client.int.spec.ts` | PASS | 9 tests, real Docker |
| `node --test` (apps/web), the three groups of the `test` script | all web tests | FAIL (1) | 153 + 347 + 120 pass. `[#91] drift check` in `tokens.spec.mjs` fails because the local folder path has spaces; file not changed here |
| `pnpm lint`; `pnpm typecheck` | repo | PASS | typecheck ran in the pre-commit hook |
| One-off `kill -9` script (not committed) | real pg-boss, Postgres and Docker; second worker process | PASS | Ended as Execution error, container and volume gone; whole test 91 s including setup. Stages, permissions, governance and notifications were stubbed |
- Coverage: UNAVAILABLE - not collected
- Not run, and why: `pnpm openapi:generate` (it rebuilds the `dist` the developer's apps run from; the run detail body is not in the OpenAPI document, so no drift is expected; CI checks it). `run-sandbox.real.int.spec.ts` (opt-in runner image). Playwright. The other modules' integration tests (CI).
- Test limitations: the exact recovery time was not measured.

## 8. Known limitations and unfinished items
- The sweeper also ends a live run that is more than 5 minutes over its limit (ADR-015 rule 10.3), with the same reason "Worker interrupted".
- An M4 scan row can stay `running` after a crash during Slither; ADR-026 rule 8.6 keeps those records as evidence.
- For an archived project the redelivery and the dead letter are refused by `system.run.execute`; the sweeper is what ends such a run.
- The log text of the interrupted stage is lost: it is stored only when a stage finishes.
- Figma's Re-run button and "Config v3" are not on this screen.
- ASSUMPTION: containers belong to the install, not to an organization, so each organization's sweep checks all of them.
- After merge, a worker started on a demo-seeded database ends run #130 and may notify its author.
- Open questions for owners: should the Jobs-and-Events row for `m1.execute-run.dead` describe the new handler?

## 9. Git
- Base branch: main
- Base commit SHA: 0ddbf319dfd3c207fd0a90e5e308072af185c974
- Implementation branch: 240-recover-crashed-runs
- Reviewed implementation commit SHA: 2036aa3d289df4e4d4b8cd91731562d6936aecb5
- Pushed to origin: no
- Working tree at handoff: `infra/compose/compose.dev.yaml` (local port change) and personal untracked files, none part of this ticket
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `0ddbf319...2036aa3d`
- Focus first on: `run-execution.repository.ts` (`interruptInTx`, `finishInterruptedInTx`: locks, races with a live worker), `execute-run.handler.ts` (the `retryCount` rule), and which leftovers the sweeper may remove.
- Security surfaces touched (A-K from the security invariants): B, G, K
- Documentation consistency check needed: yes, on the `m1.execute-run` row of Jobs-and-Events and LATER-M1-009
- Commands to re-run: the two M1 `jobs/` integration specs and `run-docker.client.int.spec.ts`
- Out of scope, don't review: `docs/reviews/`, `infra/compose/`

## Fix round 1
- Date: 2026-12-28. Review: `docs/reviews/240/review.md` (round 1, PASS WITH WARNINGS).
- Previous reviewed SHA: 2036aa3d289df4e4d4b8cd91731562d6936aecb5
- New reviewed SHA: 8d2c48dcd526ff6a8fbf18bd00582c20b6b7e2cf. Base unchanged (0ddbf319).
- Delta to review: `98315355..8d2c48dc` (14 files, 288 insertions, 35 deletions), three `fixup!` commits. Not squashed yet, so the delta stays readable. `git rebase -i --autosquash` before merge changes the SHAs; compare with `git range-diff` then.

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R240-01 | Reseed and advance accept run #130 after the sweeper ended it at any step, including Passed at the Cleanup step. The setup guide says to stop the worker before this check. | `apps/api/test/support/m1/demo-runs.ts`, `docs/predev/02-Platform/Local-Setup-and-CI-Outline.md` §2.2 (lead path) | `demo-runs.int.spec.ts`: "accepts run #130 after a worker's sweeper ended it at step 0 / 1 / 2" |
| R240-02 | The stored reason is the code `worker_interrupted` (Shared-Enums SM-1). The run page shows the label "Worker interrupted"; other reasons are shown as they are. The stage summary keeps its text. | `run-recovery.service.ts`, `run-execution.repository.ts`, `run-read.service.ts` (comment), web `runs.ts`, `runs-screen.tsx` | handler, sweeper and runs controller specs; `runs.spec.mjs`, `runs-dom.spec.mjs` |
| R240-03 | New spec on the real pg-boss: a job with a lost heartbeat is redelivered and ends the run; a job that fails after the claim ends it through its dead letter. | `jobs/execute-run.recovery.int.spec.ts` | the spec itself, 2 tests |

| Command | Scope | Result |
|---|---|---|
| `vitest run --project integration` (apps/api) | recovery and demo-runs specs | PASS, 12 tests |
| `vitest run --project integration` | execute-run handler, sweeper, runs controller specs | PASS, 69 tests |
| `vitest run --project unit src/modules/m1-pipeline` | M1 unit tests | PASS, 355 tests |
| `node --test` with the repo loader (apps/web) | run page specs | PASS, 20 tests |
| `pnpm lint`; `pnpm typecheck` | repo | PASS. Lint first failed on two errors in the new spec; after the fix only the API package was linted again |

- The tests ran on the working tree just before the commits, with the same content.
- Not run: the full unit, integration and e2e suites (CI, after the push).
- Test limitation: the lost-heartbeat test sets the job's state in `pgboss.job` as a killed worker leaves it, and pg-boss supervises every second instead of every minute. No process is killed.
- Not fixed, still open for Trishan (M1, lead): R240-04, R240-05, R240-06, R240-07 (all Low). The other older reasons ("Cancelled", stage summaries) are still stored as text.
- Still pending: the non-author run of the test steps (DoD A19) and the Figma comparison.
- A running worker still ends demo run #130; that is the intended sweeper behaviour.
