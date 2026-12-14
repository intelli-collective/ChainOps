# Review handoff - #196 F-01a, part A: stage logs

## Phase
- Ticket: F-01a (#196), part A of two. Module: M1 (TM4). Developer: Trishan. Tool: Claude Code. Date: 2026-12-14.
- Base: `cda177f9`. Reviewed implementation: `3168dd14`. Branch: `196-checkout-stage-masked-logs`.

## Implemented
- Streaming secret masker (`platform/logging/stream-mask.ts`); `maskSecrets` is unchanged.
- `StageLog` (ANSI removed, masked, 4 KB lines, stage and run size caps) and `RunLogStore`
  (`logs/<projectId>/<runId>/<stage>.log`).
- The executor writes one log per stage that runs. Stages are still stubs.
- `GET /projects/{projectId}/runs/{runNumber}/log?stage=` (`project.view`) and the log on the run page.
- No migration, contract, table or enum change.

## Verification
- API unit: 592 passed. M1 integration: 200 passed, 4 skipped, 1 suite failed:
  `run-docker.client.int.spec.ts` timed out in its setup hook (file not changed here).
- Web: second test half 79 passed. First half 71 of 72; `#91 drift check` fails because the checkout
  path has spaces. `pnpm typecheck` passed; eslint passed on `apps/api` and `apps/web`.
- Rerun alone: `run-docker.client.int.spec.ts` passed (3 tests), so the timeout came from load.
- Local stack on this branch: worker boots healthy and can write the storage volume.
- Not run: `pnpm test:e2e`, full `pnpm test:int`.
- Author run on 2026-12-14 (local stack, push to `chainvault-demo`): reported as passed. Not a
  non-author run, so DoD A19 is still open.

## Assumptions and limits
- ASSUMPTION: a truncated log, or a log that cannot be stored, does not change the run's result.
- A log appears when its stage finishes, not while it runs.
- LOG-10 names `maskSecrets()`; run logs follow ADR-015 rule 9.2 instead (streaming, 4 characters,
  base64 and URL forms, `***`), as approved in the F-01a plan.
- Nothing adds secrets to the masker yet: build variables do not exist and checkout is part B.
  "A secret echoed by a fixture is masked" is proved only by the writer tests.

## Review focus
`stream-mask.ts`, `run-log-store.fs.ts` (key pattern, symlinks), the order of file write and stage row
in `execute-run.handler.ts`, and the permission check in `runs-query.service.ts`.

## Fix round 1 (2026-12-14, Claude Code)
- Previous reviewed SHA: `3168dd14`. New reviewed SHA: `9905bf72`. Base unchanged: `cda177f9`; no rebase.

| Finding | What changed | Paths | Test evidence |
|---|---|---|---|
| R196-01 | Owner deferral to F-01b: @Trishan0, 2026-12-14. Criterion added to #210 and noted on PR #464. | issue #210, PR #464 | none; still not run with a fixture |
| R196-02 | An unfinished escape code is held only up to a bound, then kept as text. | `m1-pipeline/domain/stage-log.ts` | `stage-log.spec.ts` "without limit" |
| R196-03 | Added the store spec, run-total, failed-write and 503 cases. | `infra/logs/run-log-store.fs.spec.ts`, `jobs/execute-run.handler.int.spec.ts`, `http/runs.controller.int.spec.ts` | the named specs |
| R196-04 | Short escape sequences are stripped. | `domain/stage-log.ts` | `stage-log.spec.ts` "short escape sequences" |
| R196-05 | Structured log with `event` and `err`; the store error keeps the system error code; the 503 keeps its cause. | `jobs/execute-run.handler.ts`, `infra/logs/run-log-store.fs.ts`, `application/runs-query.service.ts` | typecheck; log output seen in the handler spec |
| R196-06 | LOG-10 and two other mentions now name the streaming masker (lead path). | `docs/predev/02-Platform/Logging-and-Health.md`, `Deferred-Decisions/M1.md`, `platform/logging/mask-secrets.ts` | - |
| R196-07 | A log whose stage row was not saved is deleted. | `jobs/execute-run.handler.ts`, `run-log-store.fs.ts` | `execute-run.handler.int.spec.ts` "ended meanwhile" |
| R196-08 | Missing sections are added below. | this file | - |

### Commands re-run
| Command | Result |
|---|---|
| API unit project (`vitest run --project unit`) | PASS, 597 tests |
| M1 integration (`vitest run --project integration src/modules/m1-pipeline`) | 206 passed, 1 failed, 1 skipped. The failure is the rate-limit case in `webhook.controller.int.spec.ts` (file not changed here); that file alone passes 17 of 17. |
| API `tsc --noEmit`; eslint on `m1-pipeline` and `platform/logging`; prettier check | PASS |
| `pnpm typecheck` (commit hook) | PASS (turbo cache) |
| Web tests, e2e | NOT RUN: no web file changed in this round |

### Sections missing from the first handoff
- Objective: each stage keeps a masked, capped log that a member reads on the run page. Checkout itself is part B.
- Changed files: `git diff --name-status cda177f9...9905bf72`.
- Approved references: ADR-015 rules 6, 9, 10.1; ADR-012 rule 11; Shared-Tables T-18; LOG-02, LOG-03, LOG-07, LOG-10; LATER-M1-008, LATER-M1-012.
- Acceptance: "secret echoed by fixture" deferred to F-01b (above); "log over budget is truncated with a marker" Met (`stage-log.spec.ts`, run-total case in `execute-run.handler.int.spec.ts`); exact-SHA checkout, token absent and deleted commit are part B.
- Git: base `main` at `cda177f9`; PR #464 (draft); uncommitted and not part of this work: `infra/compose/compose.dev.yaml` (local port).
- Review focus: the delta `3168dd14..9905bf72`. Security surfaces: log masking and log storage.

---

# Review Handoff - #196 part B, real checkout

## 1. Phase
- Ticket: #196 / F-01a, part B · Module: M1 Pipeline & Execution · Developer: Trishan · Tool: Claude Code · Date: 2026-12-14

## 2. Objective
Checkout puts the exact pushed commit into a run container without the installation token reaching it or any log.

## 3. Implemented
- Per-run token: one repository, `contents: read`, never cached, revoked after download.
- Source download by SHA, repacked (top folder stripped, runner-owned, links refused), uploaded into `/workspace`.
- Cleanup removes the container, also when the run stops early.
- Setting `CHAINOPS_RUNNER_IMAGE_DIGEST`.

## 4. Changed files
`git diff --name-status 53720db3...23c8a07a` (24 files).

## 5. Approved references
- ADR-015 rules 3, 4.1, 5, 8; ADR-018 rules 4.1, 4.4; LOG-10.
- Decided by the lead on 2026-12-14: the digest is a setting; the branch is stacked on #464.
- Not approved / open: the assumptions in section 8.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Fixture repo checked out at the exact SHA | Not verified | `checkout-stage.service.spec.ts`, `source-archive.client.spec.ts`; no run against GitHub yet |
| Token absent from stored logs | Met | `checkout-stage.service.spec.ts` "keeps the token out of the stage log and the logger" |
| A deleted commit ends as Execution error | Partially met | service spec (404) and handler spec; not run against GitHub |
| Secret echoed by fixture is masked | Deferred to F-01b (#210) | accepted by the M1 owner, 2026-12-14 |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint`, `pnpm typecheck` | all | PASS | |
| `turbo run test --continue --force` | unit | FAIL (1) | web `#91 drift check`, path with spaces; API 77 files pass |
| `pnpm test:int` | integration | FAIL (2), then PASS alone | 676 pass, 1 skipped; `database.int.spec.ts` and `cleanup.repositories.int.spec.ts` pass 22/22 alone |
- Coverage: UNAVAILABLE - not collected
- Not run, and why: e2e (CI); the manual test steps (the runner image was still building)
- Test limitations: GitHub is faked; the upload is proved on real Docker with a fixture image, not the runner image

## 8. Known limitations and unfinished items
- ASSUMPTION: no symlinks or executable bits needed; 100 MB cap applies packed and unpacked; at most 20,000 files; signed archives come from `codeload.github.com`.
- A crashed worker, or a container create that fails after the volume exists, leaves resources for the sweeper (not built).
- `repository@<local digest>` with the runner image is not yet proved.

## 9. Git
- Base branch: main · Base commit SHA: `cda177f9` (stacked on #464; part B starts after `53720db3`)
- Branch: `196-checkout-real-source` · Reviewed SHA: `23c8a07a` · Pushed: yes
- Working tree at handoff: `infra/compose/compose.dev.yaml` (local port, not part of this work)
- PR: https://github.com/intelli-collective/ChainOps/pull/466 (draft)

## 10. Instructions for Claude's review
- Review range: `53720db3...23c8a07a`
- Focus first on: `checkout-stage.service.ts`, `source-archive.client.ts`, `source-tar.ts`, `execute-run.handler.ts`
- Security surfaces: GitHub token, sandbox container, untrusted archive
- Documentation consistency check needed: yes, the digest setting
- Commands to re-run: M1 integration and unit specs
- Out of scope: part A (`cda177f9...53720db3`)
