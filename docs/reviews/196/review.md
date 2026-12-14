# Claude Review - #196 F-01a, part A: stage logs

## 1. Phase and reviewed revision
- Handoff: docs/reviews/196/handoff.md
- Module / developer / tool: M1 / Trishan / Claude Code
- Review range: `cda177f9...3168dd14` (branch `196-checkout-stage-masked-logs`, PR #464, draft)
- Revision check: matches. `merge-base` is `cda177f9`; only docs changed after `3168dd14`. The handoff has no changed-file list, AC table or approved references (R196-08); Trishan chose on 2026-12-14 to review anyway, with criteria taken from the F-01a ticket and files from git.
- Reviewer: Claude (Sonnet 5.5), 2026-12-14
- Skills applied: code-review. The security and documentation checklists were not loaded as separate skills; the touched surfaces and documents were checked directly.

## 2. Overall decision
**FAIL** - the PR claims #197, whose fixture-echo criterion is not verified and whose deferral is not recorded where it will be checked. No security hole is reachable today.
Blocking items: R196-01. To clear it: the owner records the deferral to F-01b (name and date, and the criterion added to #210), or moves the #197 claim to part B; then ask for a re-review.

## 3. Critical findings
None.

## 4. High findings
### R196-01 The PR claims #197 but its fixture-echo criterion is not verified
- File: apps/api/src/modules/m1-pipeline/domain/stage-log.ts:43
- Evidence: PR #464 says `Closes #197`. "Secret echoed by fixture is masked in stored logs" is proved only by writer tests; `git grep addSecret` finds no production caller, and no repository code runs yet. The PR defers it to F-01b (#210), but #210's text does not contain it.
- Impact: the criterion can be ticked off without ever being run, and F-01b could stream build output without registering any secret.
- Recommended fix: see section 2.
- Status: CONFIRMED - Open. Owner: Trishan.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R196-02 | Medium | apps/api/src/modules/m1-pipeline/domain/stage-log.ts:13,57-63 | An unfinished `ESC [` code is held without limit. A probe held 13 MB (2.8 s, rescanned on each write). `finish()` then drops it, so later output is lost with `truncated: false` and no marker. Not reachable while stages are stubs. **Fix before F-01b streams container output.** | Cap the held code (as the OSC branch does at 256), release it as text past the cap, add a test. | CONFIRMED | Open (Trishan) |
| R196-03 | Medium | run-log-store.fs.ts; execute-run.handler.ts:52,110-124; runs-query.service.ts:88-92 | No test for key-pattern or symlink refusal, the run-total budget, a failed log write leaving the result unchanged, or a read failure returning 503. | Add a store spec and these three cases. | CONFIRMED | Open (Trishan) |
| R196-04 | Low | domain/stage-log.ts:11 | `ESC 7` and `ESC ( B` are not stripped (ADR-015 rule 10.1). A value split by one is stored unmasked; code that does this on purpose is the limit rule 9.3 accepts. | Also match `ESC [ -/]* [0-~]`. | CONFIRMED | Open (Trishan) |
| R196-05 | Low | jobs/execute-run.handler.ts:24,123; runs-query.service.ts:91 | The new error log has data in the message, no `event` field and no `err` (LOG-02, LOG-03, LOG-07); the read path discards its cause. | `logger.error({ event, runId, stage, err })`; pass the cause or log it. | CONFIRMED | Open (Trishan) |
| R196-06 | Low | Logging-and-Health.md LOG-10; Deferred-Decisions/M1.md:91; platform/logging/mask-secrets.ts:14 | These still say run logs use `maskSecrets()`; the LATER-M1-008 decision says the streaming masker. | Amend LOG-10 (lead path), the constraints line and the comment. | CONFIRMED | Open (Trishan) |
| R196-07 | Low | jobs/execute-run.handler.ts:91-101 | If `completeStageInTx` returns false (run cancelled meanwhile), the written log file is never referenced. | Accept and note for the cleanup/retention ticket, or delete the file. | CONFIRMED | Open (Trishan) |
| R196-08 | Low | docs/reviews/196/handoff.md | Template sections are missing: changed files, AC table, approved references, objective, parts of Git and review instructions. | Fill them in the fix round. | CONFIRMED | Open (Trishan) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| #197 Secret echoed by fixture is masked in stored logs | writer tests only | Not verified | `stream-mask.spec.ts`, `stage-log.spec.ts`; no fixture, no `addSecret` caller (R196-01) |
| #197 Log over budget is truncated with a marker | not listed | Met for the stage cap; run cap untested | `stage-log.spec.ts` "stops at the size limit" (R196-02, R196-03) |
| Visible result: run page shows a stage and its log | author run passed | Met for the screen with stub stages | `runs-dom.spec.mjs`, `runs.controller.int.spec.ts`; the real Checkout stage is part B |
| #196 Fixture repo checked out at the exact SHA | part B | Outside part A, still open | - |
| #196 Token absent from stored logs | part B | Outside part A, still open | - |
| F-01a test step: a deleted commit ends as Execution error | part B | Outside part A, still open | - |

Not counted as requirements (proposals or open questions): the ASSUMPTION that a truncated or unstorable log does not change the run's result.

## 7. Security observations
- New route: `@Requires('project.view')`; a denied caller, another project or a missing run gets 404; strict Zod query. Covered by `[TST-09]`.
- Storage keys are built from IDs and a stage enum and checked against a pattern before use; symlinks are refused (untested, R196-03).
- The web page renders log text as React text.
- Masking: split chunks, base64 and URL forms are handled. See R196-04.
- No migration, contract, table or enum change. No signer, sandbox or webhook code touched.
- Commits carry `Refs #196` and no AI trailers.

## 8. Testing assessment
Re-runs used the working tree at `6416fbf4`, whose `apps/` and `packages/` equal `3168dd14` (a separate worktree could not install: pnpm was missing from the corepack cache). The only uncommitted file is a local Postgres port change.

| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| Masker and stage-log unit specs | part of 592 passed | PASS (10) |
| Run controller and execute-run integration specs | part of 200 passed | PASS (20) |
| Web runs specs | part of the web halves | PASS (14) |
| API `tsc --noEmit` | typecheck passed | PASS |
| lint, unit, integration, e2e, openapi drift | partly run locally; e2e not run | not re-run; CI on PR #464 (`6416fbf4`) passes all checks |

- Coverage and the quality of the tests: the masker and writer tests are good (every split position). The file store and handler limits are thin.
- Missing tests: see R196-02 and R196-03.

## 9. Unverified items
- DoD A19: no non-author run of the test steps yet. Owner: Trishan to arrange.
- Figma frame `6290:40863` not compared (stated in the PR). Owner: Trishan.
- The handoff says the LOG-10 deviation was approved in the F-01a plan; that plan is not in the repository. The LATER-M1-008 entry records the masker choice.

## Review round 2 (2026-12-14, Claude, Sonnet 5.5)
- Reviewed SHA: `9905bf72` (previous `3168dd14`). Base `cda177f9` unchanged. Only review documents follow it, up to branch head `424bcce6`.
- Scope: `git diff 3168dd14..9905bf72`.

| Finding | Outcome | Evidence |
|---|---|---|
| R196-01 | Accepted by @Trishan0 (2026-12-14): the fixture-echo criterion moves to F-01b | #210 lists it; PR #464 records the deferral |
| R196-02 | Fixed and verified | `ANSI_PARTIAL` is bounded; spec "does not hold an unfinished code without limit" |
| R196-03 | Fixed and verified | store spec (key pattern, symlinks), run-total, failed-write and 503 cases; M1 integration passes |
| R196-04 | Fixed and verified | spec "removes short escape sequences, also when split" |
| R196-05 | Fixed and verified | `event`, `runId`, `stage`, `err` logged; the problem filter logs the 503 cause |
| R196-06 | Fixed and verified | LOG-10, LATER-M1-008 and the `maskSecrets()` comment name the streaming masker |
| R196-07 | Fixed and verified | the unused log is removed. Only the delivery that claimed the run writes its logs, so no saved row can point at the removed file |
| R196-08 | Fixed | sections added to the handoff; changed files are given as a git command, not a list |

New findings: none.

| Command | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | PASS |
| Unit tests, all workspaces (`turbo run test --continue --force`) | API, contracts, api-client and config PASS; web: 1 failure, `#91 drift check` (known on a path with spaces) |
| M1 integration | PASS: 207 passed, 1 skipped (the earlier rate-limit failure did not recur) |
| CI on PR #464 at `424bcce6` | all 14 checks pass |

### Decision
**PASS WITH WARNINGS.** Replaces the FAIL of round 1. Open items, owner Trishan:
- DoD A19: no non-author run of the test steps yet.
- Figma frame `6290:40863` not compared.
- #197 fixture-echo criterion not verified; deferred to F-01b (#210).
