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
- The outcome is set once by the existing locked null-outcome write; no new code there.

## 4. Changed files
- M	apps/api/src/modules/m1-pipeline/application/stage-runner.service.ts
- A	apps/api/src/modules/m1-pipeline/application/test-stage.service.spec.ts
- A	apps/api/src/modules/m1-pipeline/application/test-stage.service.ts
- M	apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.int.spec.ts
- M	apps/api/src/modules/m1-pipeline/pipeline.jobs.module.ts

## 5. Approved references
- ADR-015 rules 6, 10; ADR-026 rules 2, 5; Shared-Enums rule-2 table (Test → `test_failed`; limit → `execution_error`).
- Not approved / open: none. No contract, shared table, enum or error code changed.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Failing test ends Test failed | Met | unit `[#224] a failing test ends Test failed`; int `a failing test ends Test failed and the later stages are skipped` |
| Slow test hits the time limit, killed and recorded | Met (stand-in) | unit and int timeout cases; the limit is an `AbortSignal`, tested with a stand-in result, not a real sleeping container |
| Outcome never changes once set | Met (existing) | locked null-outcome write; `drops a late stage result after another worker path decides the outcome` |
| Table test of the stage-to-outcome mapping (#174) | Met | `stage-runner.service.spec.ts` table test: build, test, limit and policy results to outcome |
| Policy blocked → no approval entry; Passed → M4 hook called once (#174) | Not met | `onRunFinalizedInTx` (C-010) is not called anywhere in M1 yet; the code comment in `run-execution.repository.ts` defers it to #174. Needs an owner decision, see section 8 |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `vitest run test-stage.service.spec.ts` | unit | PASS | 6 passed |
| `pnpm --filter @chainops/api test:int` | API integration | 2 FAIL (unrelated) | `[DB-37]` main.js / worker.js startup tests in `database.int.spec.ts` fail with and without the last commit; a one-off `tenancy.int.spec.ts` failure did not recur |
| `pnpm lint` / `pnpm typecheck` | repository | PASS | |
- Not run: `test:e2e`; any test with a real sleeping container in Docker.
- Test limitations: the int specs use a Test stage stand-in, like Build's real stage is covered by its own spec.

## 8. Known limitations and unfinished items
- No screen change: the web already maps `test_failed` to "Test failed" and shows stages on run detail. Figma frames 6290:40906 and 6290:40995 have NOT been compared with the page.
- ASSUMPTION: tests get no environment variables; if they need some, a ticket adds them with Build's masking.
- ASSUMPTION: `testCommand` is run as stored; an empty one is not special-cased here.
- #174 handoff to M4 (`onRunFinalizedInTx`, `run.failed` notification) is not built: it needs the policy evaluation id, branch, run number and starter threaded into the outcome transaction, and creates approval entries (security path). OPEN: build it in this PR or a follow-up?
- Open questions for owners: none

## 9. Git
- Base branch: main
- Base commit SHA: a0fcaf132db5288b94d187e4af328a27ebd71631
- Implementation branch: 224-test-stage-and-run-outcome
- Reviewed implementation commit SHA: 61bf00617a0870fadea6dfa055d7cd3694d1a812
