# Review Handoff - #224 Test stage and final run outcome

## 1. Phase
- Ticket: #224 / F-02 - feat(m1): test stage and final run outcome
- Module: M1 Pipeline & Execution
- Developer: Trishan
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-15

## 2. Objective
Run the project's tests in the run container and end the run Passed or Test failed. Backend only so far; no web change was needed (see section 8).

## 3. Implemented
- `TestStageService`: runs the run's own `testCommand` with the network already cut by Build, under one stage limit (`CHAINOPS_STAGE_TIMEOUT_TEST_MINUTES`). Failing tests give `test_failed`; a timeout kills processes and gives `execution_error` ("Test timed out"); a rejected compiler cache gives `execution_error`.
- The stage runner calls it in place of the stub.
- The outcome is set once by the existing locked null-outcome write.
- `RunFinalizeService` (new): in the transaction that writes the outcome, calls M4 `onRunFinalizedInTx` (C-010) with the run's number, branch, starter and the policy evaluation id (now carried by the Policy stage result), then publishes `run.failed` (C-005) for Compile failed, Test failed, Execution error and Policy blocked. Run-failed event id is a UUIDv5 of the run.

## 4. Changed files
- A	apps/api/src/modules/m1-pipeline/application/run-finalize.service.ts
- A	apps/api/src/modules/m1-pipeline/application/stage-runner.service.spec.ts
- M	apps/api/src/modules/m1-pipeline/application/stage-runner.service.ts
- A	apps/api/src/modules/m1-pipeline/application/test-stage.service.spec.ts
- A	apps/api/src/modules/m1-pipeline/application/test-stage.service.ts
- A	apps/api/src/modules/m1-pipeline/domain/run-failed-event-id.spec.ts
- A	apps/api/src/modules/m1-pipeline/domain/run-failed-event-id.ts
- M	apps/api/src/modules/m1-pipeline/infra/docker/run-docker.client.int.spec.ts
- M	apps/api/src/modules/m1-pipeline/infra/run-execution.repository.ts
- M	apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.int.spec.ts
- M	apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.ts
- M	apps/api/src/modules/m1-pipeline/pipeline.jobs.module.ts

## 5. Approved references
- ADR-015 rules 6, 10; ADR-026 rules 2, 5; Shared-Enums rule-2 table (Test → `test_failed`; limit → `execution_error`).
- Not approved / open: none. No contract, shared table, enum or error code changed.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Failing test ends Test failed | Met | unit `[#224] a failing test ends Test failed`; int `a failing test ends Test failed and the later stages are skipped` |
| Slow test hits the time limit, killed and recorded | Met | `run-docker.client.int.spec.ts` `[#224] Test: ...`: real container, `sleep 77` past the limit (0.03 min via the config stub) → Execution error, `Test timed out`, process gone; unit and int cases too |
| Outcome never changes once set | Met (existing) | locked null-outcome write; `drops a late stage result after another worker path decides the outcome` |
| Table test of the stage-to-outcome mapping (#174) | Met | `stage-runner.service.spec.ts` table test: build, test, limit and policy results to outcome |
| Policy blocked → no approval entry; Passed → M4 hook called once (#174) | Met | int: `a passed run is handed to M4 once, with the policy evaluation id`; `a blocked run is handed to M4 as policy_blocked, which makes no entry` (M4 decides; real M4 hook has its own spec); not called again for a finished run; a refusal by M4 leaves the outcome unwritten. `run.failed` is announced once to the author for failing outcomes, never for Passed |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `vitest run test-stage.service.spec.ts` | unit | PASS | 6 passed |
| `pnpm --filter @chainops/api test:int` | API integration | PASS after `pnpm --filter @chainops/api build` | 81 files; before rebuilding `dist`, `[DB-37]` and `[#99 AC3]` (which start the built worker/main) failed on a stale `dist`; after, `database.int.spec.ts` passes 22/22, including a real worker boot with the new M4 and M5 dependencies |
| `pnpm lint` / `pnpm typecheck` | repository | PASS | |
- Not run: `test:e2e`; a test of M1's call against the real M4 and M5 services (R224-03).
- Test limitations: the execute-run int specs use Test stage, M4 and M5 stand-ins; the real Test stage runs in Docker in `run-docker.client.int.spec.ts`. The real M4 hook is not run with M1's call.

## 8. Known limitations and unfinished items
- No screen change: the web already maps `test_failed` to "Test failed" and shows stages on run detail. Figma frames 6290:40906 and 6290:40995 have NOT been compared with the page.
- ASSUMPTION: tests get no environment variables; if they need some, a ticket adds them with Build's masking.
- ASSUMPTION: `testCommand` is run as stored; an empty one is not special-cased here.
- ASSUMPTION: a run has a commit sha when it fails; if not, `run.failed` is skipped with a warning log (the schema requires a sha). Not seen in real runs.
- `link` for `run.failed` is `links.notifications()` (the inbox), as M4 does for `run.awaiting_approval`; no org slug is available here.
- Failure inside the M4 hook rolls back the outcome and the run is left Running for the recovery ticket (tested). M4 owner (Kaveesha) should review the handoff part.
- Open questions for owners: none

## 9. Git
- Base branch: main
- Base commit SHA: a0fcaf132db5288b94d187e4af328a27ebd71631
- Implementation branch: 224-test-stage-and-run-outcome
- Reviewed implementation commit SHA: b85aae647e9132a35f3fad2e8bd9c15dffd61a49
