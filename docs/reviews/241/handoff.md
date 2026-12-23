# Review Handoff - #241 feat(m1): cancel a run

## 1. Phase
- Ticket: #241 / P-17 - feat(m1): cancel a run
- Module: M1 Pipeline & Execution
- Developer: Achintha Jayawickarama (Claude Code)
- Development tool: Claude Code (Sonnet 5)
- Date: 2026-12-24

## 2. Objective
Let a member stop a Queued or Running run. The run page shows Cancelled once confirmed; a
Running run's container is removed; the cancel/complete race settles on one outcome.

## 3. Implemented
- `RunsRepository.cancelInTx`: locks the run row and either cancels a Queued run directly, or
  records a cancel request on a Running run (idempotent on repeat calls).
- `RunExecutionRepository.cancelIfRequestedInTx` / `isCancelRequestedInTx`: the stage loop checks
  for a pending cancel at each stage boundary, and reclassifies an in-flight stage killed by the
  cancel job as `cancelled` rather than `execution_error`.
- `execute-run.handler.ts`: checks for a pending cancel before starting the next stage; finalizes
  the run and runs Cleanup with `expected: "cancelled"` when one is found.
- `CancelRunService` + `POST /projects/{projectId}/runs/{runNumber}/cancel` (`run.cancel`): cancels
  a Queued run in the request transaction, or requests cancellation and enqueues
  `m1.cancel-run` (`singletonKey: cancel:<runId>`) for a Running one; writes the `m1.run.cancelled`
  audit event only on a genuine transition.
- `CancelRunHandler` (`m1.cancel-run` job): removes the run's container(s) via
  `RunDockerClient.removeByRunId`, which looks containers up by their `chainops.run_id` label.
- Moved `RunExecutionRepository`/`RunFinalizeService` into the shared `PipelineModule` so the new
  HTTP command service and the worker job handler can both reach them.
- Web: `useCancelRun` mutation + a `CancelRunControl` confirm dialog on `RunScreen`, wired to the
  existing `Dialog` component; wording differs for a Queued vs. a Running run; a 409 reports the
  run already finished; the button is hidden once the run is no longer cancellable.

## 4. Changed files
```
A  apps/api/src/modules/m1-pipeline/application/cancel-run.service.ts
A  apps/api/src/modules/m1-pipeline/jobs/cancel-run.handler.ts
M  apps/api/openapi.json
M  apps/api/src/modules/m1-pipeline/http/runs.controller.ts
M  apps/api/src/modules/m1-pipeline/http/runs.controller.int.spec.ts
M  apps/api/src/modules/m1-pipeline/infra/docker/run-docker.client.ts
M  apps/api/src/modules/m1-pipeline/infra/docker/run-docker.client.spec.ts
M  apps/api/src/modules/m1-pipeline/infra/run-execution.repository.ts
M  apps/api/src/modules/m1-pipeline/infra/runs.repository.ts
M  apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.ts
M  apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.int.spec.ts
M  apps/api/src/modules/m1-pipeline/pipeline.module.ts
M  apps/api/src/modules/m1-pipeline/pipeline.jobs.module.ts
M  apps/api/src/modules/m1-pipeline/pipeline.http.module.ts
M  apps/api/src/modules/m1-pipeline/http/artifacts.controller.int.spec.ts
M  apps/api/src/modules/m1-pipeline/http/environments.controller.int.spec.ts
M  apps/api/src/modules/m1-pipeline/http/github-install.controller.int.spec.ts
M  apps/api/src/modules/m1-pipeline/http/github-installation.controller.int.spec.ts
M  apps/api/src/modules/m1-pipeline/http/github-repositories.controller.int.spec.ts
M  apps/api/src/modules/m1-pipeline/http/github-setup.controller.int.spec.ts
M  packages/api-client/src/schema.ts
M  apps/web/src/features/m1-pipeline/runs/runs-screen.tsx
M  apps/web/src/features/m1-pipeline/runs/use-runs.ts
M  apps/web/src/features/m1-pipeline/runs/runs.module.css
M  apps/web/src/features/m1-pipeline/runs/test-stubs.mjs
M  apps/web/src/features/m1-pipeline/runs/runs-dom.spec.mjs
```

## 5. Approved references
- docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Post-Demo-Tickets.md - P-17 (ticket
  scope, Figma node IDs, "How to test" steps)
- docs/predev/02-Platform/API-Conventions.md - API-06 (visibility denial -> 404 vs. an
  action-specific role denial on a visible resource -> 403); used to correct the permission-denied
  test's expectation to 403 `M5_FORBIDDEN`, matching `environments.controller.int.spec.ts`'s
  precedent for `ROLE_INSUFFICIENT` on `environment.edit`.
- Requirements: LATER-M1-010 (cancel/complete race, one outcome kept), M1.4.F03
- Not approved / open: none

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Cancel a queued run: shows Cancelled at once | Met | `runs.controller.int.spec.ts` "cancel-while-Queued" case; `execute-run.handler.int.spec.ts` "[#241] a cancel requested before any stage starts skips every stage but Cleanup" |
| Cancel a running run: its container is gone in `docker ps` | Met | `run-docker.client.spec.ts` "[#241] removeByRunId" tests; `execute-run.handler.int.spec.ts` "[#241] a stage killed by m1.cancel-run reads as cancelled, not execution_error" |
| Cancel at the moment a run finishes: only one outcome is kept | Met | `runs.repository`'s `cancelInTx` locks the row and returns `already_finished`; `runs.controller.int.spec.ts` "cancel-already-Finished" (409 `M1_RUN_NOT_CANCELLABLE`); `execute-run.handler.int.spec.ts` "[#241] a cancel requested between stages wins over starting the next one, outcome written once" |
| [#241] Race test: outcome set once | Met | same evidence as above; CAS write in `cancelIfRequestedInTx`/`cancelInTx` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm --filter @chainops/api exec vitest run --project unit src/modules/m1-pipeline` | API unit | PASS | 335 passed, 2 skipped; 1 pre-existing unrelated failure (`run-log-store.fs.spec.ts`, Windows symlink EPERM - confirmed pre-existing, not from this change) |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/jobs src/modules/m1-pipeline/infra` | API integration | PASS | 49 passed, 6 skipped |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/http` | API integration | PASS | 60 passed, 17 skipped (webhook suite verified separately below) |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/http/webhook.controller.int.spec.ts` | API integration | PASS | run alone to rule out resource contention when run alongside the other http suites |
| `pnpm --filter @chainops/api exec tsc --noEmit -p tsconfig.json` | API typecheck | PASS | clean |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m1-pipeline/runs/*.spec.mjs` (in `apps/web`) | Web DOM tests | PASS | 17 passed, 0 failed |
| `pnpm exec tsc --noEmit -p tsconfig.json` (in `apps/web`) | Web typecheck | PASS | clean |
| pre-commit hook (prettier, eslint --fix, turbo typecheck) | all 4 commits | PASS | ran on every commit in this phase |
- Coverage: not collected (runner does not print it by default for this project; not requested by the ticket)
- Not run, and why: a live Docker `docker ps` check against a real daemon - the AC is instead
  verified at the `RunDockerClient.removeByRunId` unit level (label-based lookup + the same
  `remove()` call path already covered elsewhere) and at the worker-handler integration level
  (the job handler calling `docker.removeByRunId`); no running Docker daemon in this environment.
- Test limitations: no Docker daemon available in this session; Docker interaction is verified via
  mocked `fetch` at the client level, matching the existing test style for this client.

## 8. Known limitations and unfinished items
- The cancel dialog and cancelled-state styling were built functionally (confirm dialog + wording
  per state) but were not checked against the Figma frames named on the ticket (6290:46495,
  6290:46081, page 6290:39578) for visual fidelity. Worth a follow-up visual pass if pixel parity
  matters here.
- Open questions for owners: none.

## 9. Git
- Base branch: main
- Base commit SHA: c8f59f4dc9d4f42668ab11bec864dbf827fb55b3
- Implementation branch: 241-cancel-a-run
- Reviewed implementation commit SHA: 58007eca8b99cc72c7235af12c45685b55aaa4d7
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/540

## 10. Instructions for Claude's review
- Review range: `c8f59f4dc9d4f42668ab11bec864dbf827fb55b3...58007eca8b99cc72c7235af12c45685b55aaa4d7`
- Focus first on: the cancel/complete race in `runs.repository.ts#cancelInTx` and
  `run-execution.repository.ts#cancelIfRequestedInTx`/`isCancelRequestedInTx`, and the module
  wiring change in `pipeline.module.ts` (moving `RunExecutionRepository`/`RunFinalizeService` into
  the shared module).
- Security surfaces touched (A-K): B (authorization - new `run.cancel` permission check; also a
  system-job path via `permissions.forJob` for the archive-cancel reason), K (retries/duplicates -
  idempotent cancel request, `singletonKey` on the `m1.cancel-run` job).
- Documentation consistency check needed: yes - confirm the 403-vs-404 call for `run.cancel`
  ROLE_INSUFFICIENT against API-06 as described in section 5.
- Commands to re-run: the `src/modules/m1-pipeline` unit and integration suites and
  `tsc --noEmit`, listed in section 7.
- Out of scope, don't review: the unrelated-file DI fixes in commit `8850a3ab` are a direct,
  minimal consequence of the module-wiring change in commit `7c89a0f9` (adding the same
  `GovernanceServiceStandIn` provider the real app already supplies) - review them, but don't
  expect new product behavior there.

## Fix round 1 - 2026-12-24
- Previous reviewed SHA: 58007eca8b99cc72c7235af12c45685b55aaa4d7; new reviewed SHA:
  d540be461e8af77a4f5da1c9695940c7e6ca9802 (pushed to origin)
- Review: `docs/reviews/241/review.md` - round 1, FAIL (R241-01 blocking, R241-02 Low)
- Findings fixed:
  | Finding | What changed | File paths | Test evidence |
  |---|---|---|---|
  | R241-01 (High) | `CancelRunService.cancelRun` now calls `m5.ProjectLifecycleService.assertProjectActiveInTx` inside the writing transaction, before `cancelInTx`, and maps an archived project to `fail("conflict", "M5_PROJECT_ARCHIVED", ...)`, matching `trigger-run.service.ts`'s pattern and Permission-Catalogue row 22's K6 requirement. | `apps/api/src/modules/m1-pipeline/application/cancel-run.service.ts` | New test `[TST-09] an archived project is 409 M5_PROJECT_ARCHIVED (Permission-Catalogue row 22, K6)` in `apps/api/src/modules/m1-pipeline/http/runs.controller.int.spec.ts`; full file re-run: 17/17 passed |
  | R241-02 (Low) | The cancel dialog's footer no longer wraps its buttons in `<div className={styles.views}>` (a class built for the unrelated stage-tab toggle row); it now relies on `Dialog`'s own footer wrapper, matching `approval-review.tsx`'s pattern. | `apps/web/src/features/m1-pipeline/runs/runs-screen.tsx` | `apps/web` DOM suite re-run: 17/17 passed; `tsc --noEmit` clean |
- Commands re-run after the fix: `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/http/runs.controller.int.spec.ts` (17 passed); `pnpm --filter @chainops/api exec vitest run --project unit src/modules/m1-pipeline` (335 passed, 1 pre-existing unrelated fail, 2 skipped); `pnpm --filter @chainops/api exec tsc --noEmit -p tsconfig.json` (clean); `node --test src/features/m1-pipeline/runs/*.spec.mjs` in `apps/web` (17 passed); `pnpm exec tsc --noEmit -p tsconfig.json` in `apps/web` (clean).
- No findings skipped or accepted as-is.
