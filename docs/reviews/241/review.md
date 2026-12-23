# Claude Review - #241 feat(m1): cancel a run

## 1. Phase and reviewed revision
- Handoff: docs/reviews/241/handoff.md
- Module / developer / tool: M1 / Achintha Jayawickarama / Claude Code
- Review range: c8f59f4dc9d4f42668ab11bec864dbf827fb55b3...58007eca8b99cc72c7235af12c45685b55aaa4d7 (branch 241-cancel-a-run, PR https://github.com/intelli-collective/ChainOps/pull/540)
- Revision check: handoff matches the code (base SHA, head SHA and the 24-file changed-file list all match `git diff --name-status`; only `docs/reviews/241/handoff.md` changes after the reviewed SHA)
- Reviewer: Claude (Sonnet 5), 2026-12-24
- Skills applied: code-review + security-deployment-review (surface B only)

## 2. Overall decision
**FAIL** - the `run.cancel` action never enforces the Permission Catalogue's documented
`PROJECT_ARCHIVED` denial, so cancelling a run on an archived project is wrongly allowed.
Blocking items: R241-01

## 3. Critical findings
None.

## 4. High findings
### R241-01 `run.cancel` never checks the project's archived state
- File: apps/api/src/modules/m1-pipeline/application/cancel-run.service.ts:27-38
- Evidence: `CancelRunService.cancelRun` calls `this.permissions.assertCan(ctx, "run.cancel", ...)`
  and then goes straight to `this.runs.cancelInTx(...)` inside a transaction. It never calls
  `m5.ProjectLifecycleService.assertProjectActiveInTx`, unlike the sibling
  `apps/api/src/modules/m1-pipeline/application/trigger-run.service.ts:49`, which does call it
  before writing. `docs/predev/04-Contracts/Permission-Catalogue.md` row 22 lists `run.cancel`'s
  required checks as "K5, K6; run not Finished (business)" and its denial codes as
  `ROLE_INSUFFICIENT`, `PROJECT_ARCHIVED`, `M1_RUN_NOT_CANCELLABLE`. Row 27 defines K6 as
  "Archived: project not archived (for `mutatesProject` actions)", enforced by "M5 `can()` +
  `assertProjectActiveInTx` in the writing transaction" - `can()` alone does not enforce it.
- Impact: a member can cancel a run on an archived project, which the catalogued permission
  contract for `run.cancel` says should be refused with `PROJECT_ARCHIVED` (409). There is also no
  test for this path, though `AGENTS.md`'s "Tests expected" section requires a "permission denied"
  **and** "archived project" test for every route (TST-09); only the permission-denied test exists
  (`runs.controller.int.spec.ts:403`).
- Recommended fix: add an `assertProjectActiveInTx` call in `cancelRun` (matching
  `trigger-run.service.ts`'s pattern) before `cancelInTx`, and add the archived-project test the
  module's own test convention requires. If the module owner decides cancel should in fact be
  allowed on an archived project (for example because it only speeds up what
  `m1.cancel-runs-for-archive` would do anyway), that is a legitimate call but needs the owner's
  sign-off and the Permission Catalogue updated to drop `PROJECT_ARCHIVED` from row 22 - right now
  the code and the catalogued contract disagree.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R241-02 | Low | apps/web/src/features/m1-pipeline/runs/runs-screen.tsx:299 (footer `<div className={styles.views}>`) | The cancel dialog's footer button row reuses `.views` (apps/web/.../runs.module.css:236-248), a class built for the stage-tab toggle row (pill buttons, 30px min-height, an `[aria-pressed="true"]` rule). The established pattern for a dialog footer elsewhere in the app (`approval-review.tsx:221`) is a dedicated `.actions` class with plain `Button` sizing; `Dialog` itself already wraps `footer` in its own `styles.actions` (`dialog.tsx:156`). | Drop the wrapping `<div>` (Dialog's own footer wrapper already provides a flex row) or add a small dedicated class in `runs.module.css`, instead of borrowing `.views`. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Cancel a queued run: shows Cancelled at once | Met | Met | `runs.controller.int.spec.ts:375` ("cancelling a Queued run decides Cancelled at once"); `execute-run.handler.int.spec.ts` "[#241] a cancel requested before any stage starts skips every stage but Cleanup" - re-run, both pass |
| Cancel a running run: its container is gone in `docker ps` | Met | Met (via the label-scoped lookup, not a live daemon) | `run-docker.client.ts:292` `removeByRunId` filters on `chainops.managed`, `chainops.install_id` and `chainops.run_id`, and validates `runId` as a UUID (`assertRunId`, line 347) before it reaches the filter string - no injection risk; `run-docker.client.spec.ts` "[#241] removeByRunId" cases pass |
| Cancel at the moment a run finishes: only one outcome is kept | Met | Met | `runs.repository.ts:154` locks the run row with `.for("update")` before branching on `status`; `run-execution.repository.ts:116` does the same for the in-flight loop-top check; `runs.controller.int.spec.ts` "cancel-already-Finished" (409) and `execute-run.handler.int.spec.ts` "a cancel requested between stages wins..." both pass |
| [#241] Race test: outcome set once | Met | Met | same evidence as above; `outcome` is written once via the CAS pattern ADR-026 r1.3/r1.5 already mandates, reused correctly |
| `run.cancel` denies on an archived project (Permission-Catalogue row 22, K6) | Not in handoff's AC table | Not met | R241-01 |
Not counted as requirements (proposals or open questions): none.

## 7. Security observations
Surface touched: B (authorization) - a new `run.cancel`-gated route and a new
`system.run.cancelForArchive`-or-`run.cancel`-gated job handler
(`cancel-run.handler.ts:22-26`), both using the one shared `assertCan`/`forJob` guard correctly for
role checks. `run.cancel`'s role/role-insufficient path is tested and correct (403
`M5_FORBIDDEN`, matching `environments.controller.int.spec.ts`'s precedent, per API-06: this is an
action denial on an otherwise-visible resource, not a visibility denial, so 403 is right, not 404).
The one gap in this surface is R241-01 above: the K6 (archived-project) invariant that the
Permission Catalogue requires for this action is not enforced. No other A-K surface is reached by
this diff: no signer, wallet, approval, webhook or secrets code is touched. The container
lookup/removal (`removeByRunId`) validates the run ID format before use and scopes by the run's own
label, so it cannot reach or remove another run's or another install's container.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/api exec vitest run --project unit src/modules/m1-pipeline` | PASS (335 passed, 1 pre-existing unrelated fail, 2 skipped) | PASS (same: 335 passed, 1 pre-existing fail - Windows symlink EPERM in `run-log-store.fs.spec.ts`, unrelated to this change) |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/jobs src/modules/m1-pipeline/infra` | PASS (49 passed, 6 skipped) | PASS (same) |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/http/runs.controller.int.spec.ts` | PASS (part of the http suite's 60 passed) | PASS (16/16, run in isolation) |
| `pnpm --filter @chainops/api exec tsc --noEmit -p tsconfig.json` | PASS | PASS |
| `node --test src/features/m1-pipeline/runs/*.spec.mjs` (apps/web) | PASS (17 passed) | PASS (17 passed) |
| `pnpm exec tsc --noEmit -p tsconfig.json` (apps/web) | PASS | PASS |
- Coverage and the quality of the tests: the Queued/Running/already-Finished/role-denied/
  cross-project/missing-run paths are each tested at the HTTP layer, and the stage-loop race is
  tested at the worker layer with three targeted cases (before any stage, between stages, and a
  container killed mid-stage). The tests are specific and assert on the documented outcome
  (status/outcome pair), not just response codes. The DOM test suite covers the Queued vs. Running
  dialog wording, the 409 error path and the button's absence once Finished.
- Missing tests: an archived-project test for `POST .../cancel` (R241-01); no test exercises
  `CancelRunHandler`'s own `permissions.forJob` branch for `reason: "project_archived"` (the
  archive-initiated path it already supports is untested end-to-end, though the handler's logic is
  a one-line conditional and the `reason: "user"` branch is covered via the HTTP integration tests).

## 9. Unverified items
- The Figma visual fidelity of the cancel dialog and Cancelled state (nodes 6290:46495,
  6290:46081, page 6290:39578) - the handoff already flags this as unchecked; not re-verified here
  since it is a visual, not a functional, concern.
- `CancelRunHandler`'s `reason: "project_archived"` branch (`system.run.cancelForArchive`) is read
  as correct by inspection (matches the Jobs-and-Events row 33 / Permission-Catalogue row for that
  system action) but has no dedicated test in this diff; not independently re-run.

## Review round 2 - 2026-12-24
- Previous reviewed SHA: 58007eca8b99cc72c7235af12c45685b55aaa4d7; new reviewed SHA:
  d540be461e8af77a4f5da1c9695940c7e6ca9802; delta reviewed: `58007eca...d540be46`
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R241-01 | CONFIRMED - Open | Fixed and verified | `cancel-run.service.ts:22,45-48,95-97` now injects `m5.PROJECT_LIFECYCLE_SERVICE` and calls `assertProjectActiveInTx` inside the writing transaction, before `cancelInTx`, returning `fail("conflict", outcome.error.code, outcome.error.message)` on failure. New test `[TST-09] an archived project is 409 M5_PROJECT_ARCHIVED (Permission-Catalogue row 22, K6)` in `runs.controller.int.spec.ts` re-run: 17/17 passed in the file. Checked that `statusFor()` (`apps/api/src/platform/errors/problem-details.ts:82`) resolves the HTTP status from the error catalogue entry for the code first, so passing a fixed `"conflict"` category through for a hypothetical `M5_PROJECT_NOT_FOUND` (deleted project) result would still correctly produce 404, not 409 - no new defect there. |
| R241-02 | CONFIRMED - Open | Fixed and verified | `runs-screen.tsx:299-306`: the footer's `<div className={styles.views}>` wrapper is replaced with a plain fragment, relying on `Dialog`'s own `.actions` footer wrapper. Web DOM suite re-run: 17/17 passed; `tsc --noEmit` clean. |
- New findings: none. Reviewed the full delta (`cancel-run.service.ts`, `runs.controller.int.spec.ts`, `runs-screen.tsx`) line by line; no other behavior changed.
- Commands re-run: `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m1-pipeline/http/runs.controller.int.spec.ts` (17 passed); `pnpm --filter @chainops/api exec vitest run --project unit src/modules/m1-pipeline` (335 passed, 1 pre-existing unrelated fail, 2 skipped); `pnpm --filter @chainops/api exec tsc --noEmit -p tsconfig.json` (clean); `node --test src/features/m1-pipeline/runs/*.spec.mjs` in `apps/web` (17 passed); `pnpm exec tsc --noEmit -p tsconfig.json` in `apps/web` (clean).
- Decision: **PASS** - both findings from round 1 are fixed and verified; no findings above Low were ever open, and the one Low finding is also fixed.
