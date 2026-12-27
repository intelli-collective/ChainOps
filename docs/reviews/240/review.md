# Claude Review - #240 A crashed run ends clearly

## 1. Phase and reviewed revision
- Handoff: docs/reviews/240/handoff.md
- Module / developer / tool: M1 / Trishan / Claude Code (Opus 5.6)
- Review range: 0ddbf319dfd3c207fd0a90e5e308072af185c974...2036aa3d289df4e4d4b8cd91731562d6936aecb5 (branch `240-recover-crashed-runs`, PR #569, draft)
- Revision check: handoff matches the code. The base is the merge-base with `origin/main` (now 5 commits ahead, none in M1 or platform code). The 23 changed files match. After the reviewed SHA there is only the handoff commit `98315355`, so CI on that head covers the reviewed code. The PR was opened after the handoff was written.
- Reviewer: Claude (claude-opus-5-6), 2026-12-27
- Skills applied: code-review + security-deployment-review (B, G, K) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - the recovery logic is correct, the acceptance criterion passes on a real queue and database, and CI is green; three Medium and four Low findings remain.
Blocking items: none. This is not a merge approval: the lead-path review and the non-author run (DoD A19) are still needed. R240-02 should be settled before merge, because stored reasons cannot be changed later.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R240-01 | Medium | `apps/api/test/support/m1/demo-runs.ts:151`; `docs/predev/02-Platform/Local-Setup-and-CI-Outline.md:118-140` | With a worker running, the first sweep ends demo run #130, which breaks the documented C-05 check. **(a)** From steps 0 and 1, `db:demo:runs:advance` only reports "already seeded", so "a running run updates without refresh" can no longer be shown. **(b)** From step 2 (Cleanup running, outcome Passed), the sweep keeps `passed` but writes a new `finishedAt`. `isEndedBySweeper` accepts only `execution_error`, so both reseed and advance then fail with "Partial or conflicting…". The finished run is immutable, so only a database reset clears it. A probe test in a throwaway worktree reproduced both; the committed test covers step 0 only. §2.2 still describes the old behaviour. | Owner (Trishan, M1; tell Achintha, C-05): accept a swept `passed` run too and test steps 0-2. In §2.2, say to stop the worker during this check, or seed #130 with a recent start time. | CONFIRMED | Open |
| R240-02 | Medium | `apps/api/src/modules/m1-pipeline/application/run-recovery.service.ts:12` | The stored reason is "Worker interrupted". Shared-Enums SM-1 (line 422, a Rule-0 file) and Shared-Tables T-17 (line 422) name the code `worker_interrupted`. Older code already stores prose here ("Cancelled", stage summaries) and nothing parses it, so nothing breaks today. But this PR is the first to return the field from the API, and the trigger in migration 0011 freezes it once the outcome is set. | Owner (Trishan, M1 and lead): store `worker_interrupted` and map it to a label on the run page, showing other values as they are. Or record a decision that the column holds display text and correct both documents. | CONFIRMED | Open |
| R240-03 | Medium | `apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.int.spec.ts:803` | The usual recovery path (missed heartbeat → redelivery with `retryCount` 1 → recovery) has no committed test on the real queue. The specs pass `retryCount` by hand and call the dead-letter callback directly. The `kill -9` script is not committed. A pg-boss or queue-option change could break this path unnoticed; the sweeper would still end the run, but only 5 minutes past its limit. | Owner (Trishan): add one integration test with the real `QueueService` for the dead letter, and for the redelivery if its run time is acceptable. | CONFIRMED | Open |
| R240-04 | Low | `apps/api/src/modules/m1-pipeline/application/run-recovery.service.ts:31` | A live run ended by the sweeper for passing its limit also shows "Worker interrupted". T-17 has `limit_exceeded:<limit>` for that. The handoff discloses this. | Owner (Trishan): accept, or decide it together with R240-02. | CONFIRMED | Open |
| R240-05 | Low | `docs/predev/07-Development-Plan/Deferred-Decisions/M1.md:137` | "About a minute after the last heartbeat" holds only for `standard`. On `neon`, pg-boss supervision runs hourly (`queue-profile.ts`, `queueTimers`), so redelivery can take up to about an hour. | Owner (Trishan): limit the sentence to `standard`. | CONFIRMED | Open |
| R240-06 | Low | `docs/predev/04-Contracts/Jobs-and-Events.md:20,32`; `docs/predev/02-Platform/Jobs-Queue-and-Outbox.md:169` | These say dead-letter queues have no handler, and row 32 does not mention the new one. C-006 allows `onDeadLetter` and M2 already uses it, so the code is fine and the text is out of date. | Lead: reconcile the text. This also answers the handoff's open question: yes, row 32 should describe the handler. | CONFIRMED | Open |
| R240-07 | Low | `apps/api/src/modules/m1-pipeline/infra/run-execution.repository.ts` (`finishInterruptedInTx`) | A recovered Cleanup stage gets no `durationMs`; a normal Cleanup does. | Owner (Trishan): set it from the stage's `startedAt`. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| [#240] Killed worker mid-run → run finalized by sweeper (integration) | Met | Met | `sweep-orphan-containers.handler.int.spec.ts`, re-run: direct call, and at worker start with the real queue, database and permission rules (Docker client mocked) |
| Visible result: run page shows Execution error with a reason | Met | Met on test evidence | API test in `runs.controller.int.spec.ts` (CI); DOM test in `runs-dom.spec.mjs` (re-run). Not viewed in a browser, see section 9 |
| Step 1: kill the worker, the run ends | Not verified (manual) | Met on test evidence; manual run pending | sweeper and redelivery specs, re-run |
| Step 2: no left-over container | Not verified (manual) | Met on test evidence; manual run pending | `run-docker.client.int.spec.ts` with real Docker and the Compose proxy rules, re-run |
| Step 3: push again, the new run works | Not verified (manual) | Met by code trace; manual run pending | `m1.execute-run` uses the `standard` policy keyed by `runId`, so an ended run holds nothing that blocks the next one |
| AC-M1.7.F02 / FR-M1-046: no run stays Running | Met | Met | redelivery, dead letter and sweeper traced; one bad run does not stop the others |
| AC-M1.7.F02: settled outcome not rewritten | Met | Met | `interruptInTx` writes only when `outcome` is null, under a row lock; database trigger; Cleanup pending and running both tested |
| FR-M1-076: orphan cleanup through the shared queue | Met | Met | `QueueService.every`, 600 s and at start |
| ADR-026 r8.1-8.6, ADR-015 r10.3 | - | Met | never resumed; late result dropped; `run.failed` sent once; limit + 5 min. Reason wording: R240-02 |

Not counted as requirements (proposals or open questions): ending a run that is still Queued when its job dead-letters (OPEN / PROPOSED in Jobs-and-Events row 32). Not built, and disclosed.

## 7. Security observations
Surfaces checked: B (authorization), G (sandbox), K (retries). No finding.
- B1, K3: the job, dead-letter and sweep handlers all call `forJob` first. The sweeper may act on archived projects, as the Permission-Catalogue says, so it can end the runs that the other two paths are refused.
- B2: runs are ended only within the payload's organization (tested). `listOrganizationIdsInTx` and `findStatusesInTx` read across organizations on purpose: IDs and status only, never returned by a route.
- G1, G2: the container spec and proxy rules are unchanged. Removal needs the managed, install and run labels, and re-checks ownership per container and volume. A live run's container is kept until its deadline + 5 min, including while Cleanup runs.
- K1: no stage runs again. pg-boss raises `retryCount` only when a job that had started is claimed again (checked in its source), so a plain duplicate changes nothing. If a live worker loses its heartbeat, its run is ended and its late result dropped, as ADR-026 r8.1 and r8.3 require.
- K2, R11: the outcome, M4 handoff and notification job share one transaction. Docker calls are outside transactions.
- No secret-like strings in the diff.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `vitest run --project integration`: `execute-run.handler`, `sweep-orphan-containers.handler`, `run-docker.client` | PASS | PASS (60 tests, worktree at 2036aa3d) |
| `vitest run --project unit`: `run-docker.client.spec.ts` | PASS (within all unit tests) | PASS (18) |
| `node --test` with the repo loader: `runs.spec.mjs`, `runs-dom.spec.mjs` | PASS (within web tests) | PASS (19) |
| All unit, integration, e2e, lint, typecheck, openapi-drift, build | PASS / not run | not re-run; CI PASS on `98315355` (integration: 1285 passed, 16 skipped) |
| `tokens.spec.mjs` drift check | FAIL (local path has spaces) | not re-run; CI `test-unit` PASS |
| One-off `kill -9` script | PASS | UNVERIFIED (not committed) |

- Coverage and the quality of the tests: coverage not collected. The tests are strong on negative cases: decided outcome, pending cancel, half-finished recovery, late result, Docker down, refused job, wrong organization, delivered twice.
- Missing tests: R240-03; a demo seed swept at steps 1-2 (R240-01); a sweep of an archived project's run (correct by code trace only).

## 9. Unverified items
- Non-author run of the three test steps in the running app (DoD A19). Owner: Trishan to arrange. Screenshots are also pending in the PR.
- The run page against Figma `6290:46120`: not compared. Owner: Trishan.
- Real recovery time after `kill -9`: reported as 91 s including setup, not reproduced. The manual run of step 1 will show it.

## Decisions needed
- M1 owner / lead: is `outcome_reason` a code or display text (R240-02)?
- Lead: wording for dead-letter handlers (R240-06).
