# Claude Review - #99 add transactional queue service

## 1. Phase and reviewed revision
- Handoff: docs/reviews/99/handoff.md
- Module / developer / tool: platform (M1-owned) / Trishan / Codex
- Review range: **scoped by the developer to commit `f614969`** (parent `ab43868`). Handoff range is `b58fd0a...f614969` (branch `99-add-transactional-queue-service`, PR #317, draft). `21d6baf` was not reviewed, see section 9.
- Revision check: handoff matches the code (merge-base, changed files; only the handoff changed after the reviewed SHA; no AI co-author trailers)
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-05
- Skills applied: code-review + security-deployment-review + documentation-consistency

## 2. Overall decision
**FAIL** - the "at worker start" run of periodic work is silently dropped after a restart inside the same window.
Blocking items: R99-01

## 3. Critical findings
None.

## 4. High findings
### R99-01 Start-up periodic run is deduplicated away after a restart
- File: apps/api/src/platform/queue/queue.service.ts:236 (with periodic-queue.ts:54-55, 94-100)
- Evidence: the job ID is `(queue, orgId, slot*cadence)`, and the start-up dispatch uses the current slot. A restarted worker rebuilds the same ID, and the retained row (7 days) swallows the insert. Probe against PostgreSQL 18 with `m1.sweep-orphan-containers`, 2 orgs, 3600 s: first start handled 2 jobs, restart in the same window handled **0**.
- Impact: ADR-023 r1.5 and Jobs-and-Events §2 require `m3.recover-watchers` and `m1.sweep-orphan-containers` to run at worker start. After a crash or redeploy, watchers are not recovered and orphan containers not swept until the next window (up to the interval on `standard`, up to 1 h on `neon`).
- Recommended fix: give the `onStart` dispatch an ID that is unique per worker start (for example add a boot nonce to the hash for that dispatch only). Keep the stable ID for timer ticks; handlers must already be idempotent (JOB-09). Add a stop/start test in one window.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R99-02 | Medium | queue.service.ts:232-238; periodic-queue.ts:83-90 | One invalid payload (or failed send) aborts the loop, so later orgs get nothing; the slot is already marked done (24 h for session cleanup), the nudge is skipped and the error cause is discarded. Probe: invalid first tenant, valid second: 0 jobs handled. | Handle errors per tenant, log queue + safe error code, nudge for what was sent, leave the slot retryable when the provider fails. | CONFIRMED | Open |
| R99-03 | Medium | periodic-queue.ts:53-60 | `onStart: false` cleanups on `standard` first fire after a full interval of uptime. A worker restarted more often than every 24 h never runs `m5.cleanup-sessions`. | Dispatch the current slot at start (the stable ID already dedupes), or schedule on wall-clock slot boundaries. | CONFIRMED (traced) | Open |
| R99-04 | Medium | periodic-queue.ts:71-76; queue.service.ts:283-290 | Shutdown awaits running providers with no time limit before `boss.stop`. A slow or hung provider keeps workers claiming new jobs and can exceed the 45 s Compose grace (ADR-008 r6), so SIGKILL replaces graceful stop. | Stop pg-boss and the periodic work concurrently, or bound the wait. | CONFIRMED (traced) | Open |
| R99-05 | Medium | queue.service.ts:199-216; contracts.d.ts §8 | `every()` now requires `providePeriodicPayloads()`, which is not in C-006. A consumer using the `QUEUE_SERVICE` token cannot call it. The handoff cites a lead approval; I found no record in the issue or PR comments. | Lead records the decision and either adds it to C-006 (contract change, R4) or documents it as platform-only API. | CONFIRMED (gap); approval UNVERIFIED | Open - owner: lead |
| R99-06 | Low | database.service.ts:48-49; queue-nudge.client.ts:16 | Nudge failures vanish in `allSettled` with no log. A wrong `CHAINOPS_WORKER_INTERNAL_URL` is invisible (on `neon`, up to 1 h delays). The caller also waits up to 750 ms when the worker is down. No test covers a failed nudge. | Log one warning without the URL; add a test that commit still resolves with an unreachable worker. | CONFIRMED | Open |
| R99-07 | Low | database.service.ts:33-35 | `afterCommit` silently does nothing for a transaction not opened by `withTransaction` (`db.transaction`, or a nested savepoint `tx`). The job is kept but never nudged. | Document `withTransaction` as the only path, or warn when no callback map exists. | CONFIRMED (traced); no such caller yet | Open |
| R99-08 | Low | ADR-008 r8; Backend-Conventions BE-26 | Docs not updated: r8 says `schedule: true` on `standard` (code disables cron), and BE-26 says the worker loads no controllers (ADR-008 r9 needs this one). | Lead notes both exceptions. | CONFIRMED | Open - owner: lead |
| R99-09 | Low | periodic-queue.ts:54-68, 80-82 | Timers start at an arbitrary offset while slots are wall-clock. If the worker starts very close to a slot boundary, timer jitter or a clock step could make a tick see the old slot and skip a window. | Compute each delay to the next boundary. | POSSIBLE - a fake-clock test with a few ms of wall-clock step would confirm | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| #99 AC1 rollback / commit | Met | Met | `pnpm test:int`, 13 passed |
| #99 AC2 queue names | Met | Met | same run; unit tests pass |
| #99 AC3 SIGTERM | Met | Met | same run. R99-04 covers the periodic-provider case |
| #99 AC4 app role | Met | Met | same run |
| Periodic scope (JOB-14) | Met | Met for fan-out and dedupe; **Not met** for "at worker start" | R99-01 |
| Post-commit wake-up (JOB-08, ADR-008 r9) | Met | Met | int test `[JOB-08]`; api 404 test |
| ADR-008 r10 aligned `neon` sweep | Met | Met (unit level) | periodic-queue.spec.ts; see R99-09 |

Not counted as requirements (proposals or open questions): reconcile retry cap (Jobs-and-Events §2.2, PROPOSED), interval defaults marked PROPOSED.

## 7. Security observations
- Surfaces B, I, J, K. No Critical or High security finding.
- B: the nudge route is unauthenticated by design (ADR-008 r9), mounted only on the worker, accepts one registered primary queue name and cannot create jobs. ADR-015 r7.4 requires run containers to be blocked from the worker. Isolation of port 3002 depends on #86 (UNVERIFIED). The listener binds `0.0.0.0`.
- J: no secrets seen in the diff; periodic and nudge errors log nothing sensitive.
- K: K2 holds (nudge runs after commit and is not the delivery). K3 stays with the future business handlers; no permission guard exists yet, and `@Public` is only a marker.
- Decisions needed: R99-05 and R99-08 (lead).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm lint` | PASS | PASS |
| `pnpm typecheck` | PASS | PASS |
| `pnpm test` | PASS (648) | PASS (607 contracts + 17 API + 24 config) |
| `pnpm test:int` | PASS (13) | PASS (13) on three runs; the very first run in the fresh worktree failed at suite level with all 13 skipped |
| `drizzle-kit check` | PASS | PASS |
| `pnpm db:generate` | PASS | PASS, no changes |
| `git diff --check` | PASS | not re-run |

- Runs used a temporary worktree at `f614969`. Two throwaway probe tests produced the R99-01 and R99-02 evidence and were removed. No CI checks are reported on the branch.
- Coverage and quality: happy paths are well covered with a real database and real HTTP.
- Missing tests: restart in the same window; provider or payload failure; wrong periodic actor; nudge failure; shutdown with a pending provider.

## 9. Unverified items
- Commit `21d6baf` (QueueService core, grants migration, registry, pool changes) was outside the requested scope; it needs a review before the phase can be approved.
- Cause of the single first-run integration suite failure: the output was not captured, and it did not recur.
- Lead approval of tenant payload providers: needs a written record.
- Worker port 3002 unpublished and unrouted: verify in #86.
- Neon behaviour (SP-04b) and CI results.

---

## Review round 2 - 2026-12-05
- Previous reviewed SHA: `f614969` (now `758f47e`); new reviewed SHA: `98ab974474a75dedeae60c589ec67006bea0b62e`; base `169ec0f092208a33a1a43ce5458e0a305e5d45eb`.
- Delta reviewed: `git range-diff b58fd0a..27c77b2 169ec0f..0b962a4`, the fix round, the rebase cast in `test/support/db/test-database.ts` and the `turbo.json` fix. The core commit `36c8123` (was `21d6baf`), skipped in round 1, is now reviewed too.
- Revision check: handoff matches the code (merge-base, changed files; only the handoff changed after the reviewed SHA; no AI co-author trailers). PR #317 head `23fbb90`, draft.
- Reviewer: Claude (claude-sonnet-5-5), fresh session. Skills applied: code-review; the security and documentation checks were done inline against the listed references.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R99-01 | Open (High) | Fixed and verified | `periodic-queue.ts:52-55`; int `[JOB-14] runs at every start and isolates a failing tenant` passed |
| R99-02 | Open | Fixed and verified | `queue.service.ts:239-254`; same int test and unit retry test passed |
| R99-03 | Open | Fixed and verified | `periodic-queue.ts:55`; unit `[JOB-14] runs a daily task at start ...` passed |
| R99-04 | Open | Fixed and verified | `queue.service.ts:299-305`, `periodic-queue.ts:70-85`; unit test covers the scheduler, the concurrent `boss.stop` is traced |
| R99-05 | Open (lead) | Fixed and verified | C-006 updated in `queue.ts`, `contracts.d.ts` and the catalogue; typecheck passed. Lead approval is recorded in the handoff. PR text: see R99-12 |
| R99-06 | Open | Fixed and verified | `queue.service.ts:177`; int `[JOB-08] keeps the commit and warns ...` passed |
| R99-07 | Open | Fixed and verified | `database.service.ts:37-41`, `queue.service.ts:179`; same int test |
| R99-08 | Open (lead) | Fixed and verified | ADR-008 rules 7 and 8, JOB table, BE-26 |
| R99-09 | Open (Possible) | Fixed and verified | `periodic-queue.ts:87-104`; unit early-timer test passed |

### New findings
No new Critical or High findings.

| ID | Severity | File | Issue and evidence | Recommended fix | CONFIRMED/POSSIBLE | Status / owner |
|---|---|---|---|---|---|---|
| R99-10 | Medium | queue.service.ts:286-294, :127 | Only `NonRetryableJobError` is logged. A job that exhausts its retries reaches the dead letter with no `job.dead_lettered` warning (ADR-008 r18, Jobs-and-Events §1), and the error is dropped. Probe: `m5.cleanup-sessions` handler throwing `TypeError`: job `failed`, present in `.dead`, **no console output at all**. For `m2.submit-deployment` (`retryLimit 0`) any unexpected error is silent. The pg-boss `error` handler also drops the cause. | Log every handler failure with queue, job ID and a safe code or error name; log `job.dead_lettered` when `retryCount` has reached the queue's limit. Expiry and lost heartbeats do not pass through `handle`; cover or record them. | CONFIRMED | Open - Trishan |
| R99-11 | Medium | queue.service.ts:298-310; main.ts:25 | The API stops its queue in `beforeApplicationShutdown`, before Nest closes the HTTP server (ADR-008 r6: stop intake first). Probe: a request in flight during `app.close()` got `Queue service has not started` from `sendInTx`. Its transaction rolls back, so the caller gets an error on every deploy that hits this window. No API route sends yet. | For the `api` runtime, stop the queue after HTTP has closed (`onApplicationShutdown`); keep the worker as is. Add a test. | CONFIRMED | Open - Trishan |
| R99-12 | Medium | PR #317 body | The body says "No shared contract or business module changes", but C-006 and ADR-008 changed. Test counts and the "one job per organization, queue and window" claim are stale. No C-006 consumer (M2, M3, M5) is tagged or requested. | Update the body, name the C-006 change and the doc amendments, tag the consumer owners before marking ready. | CONFIRMED | Open - Trishan |
| R99-13 | Low | migrate.ts:15-20; Configuration-List lines 30, 93 | The migrate step now reads `CHAINOPS_INSTALL_PROFILE` and `CHAINOPS_RUN_TIMEOUT_MINUTES` to set the `m1.execute-run` expiry, but neither is listed for it. If #86 passes them only to the worker, the expiry comes from the default and can be shorter than a raised run limit. | Add the migrate step to the Configuration List and pass both in #86. | CONFIRMED (doc gap); effect POSSIBLE until #86 | Open - lead / #86 |

### Requirements compliance
| AC | Result | Evidence |
|---|---|---|
| #99 AC1 rollback / commit | Met | `pnpm test:int` |
| #99 AC2 queue names | Met | same run; unit `[JOB-03]` |
| #99 AC3 SIGTERM mid-job | Met | same run (worker). The API ordering is R99-11 |
| #99 AC4 app role and grants | Met | same run |
| Periodic scope (JOB-14), including "at worker start" | Met | R99-01 to R99-03, R99-09 |
| Post-commit wake-up (JOB-08, ADR-008 r9) | Met | int `[JOB-08]`; API 404 unit test |

### Security observations
- Core commit: the grants in `0002_platform_queue_grants.sql` match SP-04a's narrower set (no `create_queue`, no insert or delete on `pgboss.queue`). The app role keeps `UPDATE` on `pgboss.queue`, as in the spike.
- Queue pools verify the database role; pool size 5 matches ADR-006 r10. The signer, sandbox and permissions are not touched. K3 (`permissions.forJob`) stays with the business handlers.
- No secrets seen in the diff.

### Testing assessment
| Command (worktree at `98ab974`) | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm lint --force` | PASS | PASS (7 tasks) |
| `pnpm typecheck --force` | PASS | PASS (6 tasks) |
| `pnpm test --force` | PASS (611 + 29) | PASS (611 + 29) |
| `pnpm --filter @chainops/config test` | PASS | PASS |
| `pnpm test:int` | PASS (20) | PASS (20) |
| `drizzle-kit check`, `pnpm db:generate` | PASS | PASS, no changes |
| `git diff --check 169ec0f...98ab974` | PASS | PASS |

- CI on PR #317: build, lint, typecheck, test-unit, commitlint, commit-hygiene, install, pr-title and pr-body pass.
- Two throwaway probes produced the R99-10 and R99-11 evidence; the worktree was removed.
- Missing tests: API shutdown with a request in flight; logging on retry exhaustion; whole-service shutdown with a hung provider; `m2.submit-deployment` `key_strict_fifo` behaviour; `m1.execute-run` heartbeat and expiry.

### Unverified items
- Not re-run: Docker image build, CI script tests (reviewer), `consistency.py` (reported FAIL, said to be pre-existing).
- Worker port 3002 unpublished and unrouted: verify in #86.
- Neon behaviour (SP-04b).
- Grants after a later pg-boss upgrade: new objects are not covered by `0002`; SP-04a did not test upgrades. Check when the pin changes.
- Cause of the single first-run integration failure in round 1: not reproduced.

- Decision: **PASS WITH WARNINGS** - R99-01 and the other round 1 findings are fixed, every acceptance criterion is met and verified; R99-10 to R99-13 stay open until fixed or accepted by a named owner.

---

## Review round 3 - 2026-12-05
- Previous reviewed SHA: `98ab974` (now `b7b5c17`); new reviewed SHA: `00d1124324afcc5dcf88f5121c6d327ae37629cc`; base `2a06a58ef6b4cb4a331cfed737b0ce9f1b19abd4`.
- Delta reviewed: `git range-diff 169ec0f..23fbb90 2a06a58..c7bd30e` (commits 1-13 identical), `c7bd30e` and `00d1124`.
- Revision check: handoff matches the code (merge-base, changed files; only the handoff changed after the reviewed SHA; 17 commits, all `Refs #99`; no AI co-author trailers). The handoff says "Not pushed"; origin and PR #317 are now at `76dedb6`, draft, mergeable.
- Reviewer: Claude (claude-sonnet-5-5), session started after `/clear`. Skills applied: code-review; security and documentation checks done inline on the delta.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R99-10 | Open (Medium) | Fixed and verified for handler failures; the expiry/heartbeat remainder is now R99-14 | `queue.service.ts` `handle()` and the pg-boss `error` listener; int `[ADR-008 rule 18]` passes, and fails when the new log lines are disabled |
| R99-11 | Open (Medium) | Fixed and verified | `queue.service.ts` `beforeApplicationShutdown` / `onApplicationShutdown`; int `[ADR-008 rule 6]` passes, and fails when the API stops the queue early again |
| R99-12 | Open (Medium) | Fixed and verified | PR #317 body names the C-006 change and doc amendments and tags the M2, M3 and M5 owners (match CODEOWNERS) |
| R99-13 | Open (Low) | Fixed and verified (docs) | `Configuration-List.md` lists `migrate` for both variables; passing them in Compose stays with #86 |

### New findings
No new Critical, High or Medium findings.

| ID | Severity | File | Issue and evidence | Recommended fix | CONFIRMED/POSSIBLE | Status / owner |
|---|---|---|---|---|---|---|
| R99-14 | Low | queue.service.ts `handle()` | A job dead-lettered by expiry or a lost heartbeat never passes through the wrapper, so no `job.dead_lettered` warning is written (ADR-008 r18). Disclosed in the handoff and PR body. | Open a follow-up ticket (for example with the structured logger or `pnpm jobs:dead`). | CONFIRMED (traced) | Open - Trishan |

Note, not a finding: on the worker, `stop()` now runs from both shutdown hooks. With a hung periodic provider the second call can wait another 5 s; the worst case (30 s + 5 s) stays inside the 45 s grace.

### Requirements compliance
| AC | Result | Evidence |
|---|---|---|
| #99 AC1 rollback / commit | Met | `pnpm test:int` (22) |
| #99 AC2 queue names | Met | same run; unit tests |
| #99 AC3 SIGTERM mid-job | Met | same run |
| #99 AC4 app role | Met | same run |
| Periodic scope (JOB-14) | Met | same run; unit tests |
| Post-commit wake-up (JOB-08, ADR-008 r9) | Met | same run |

### Security observations
- The delta touches no grants, routes, permissions, signer or sandbox.
- New log lines carry queue, job ID and an error code or name; the int test asserts the error message is absent.

### Testing assessment
| Command (worktree at `00d1124`) | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm lint --force` | PASS | PASS (7 tasks) |
| `pnpm typecheck --force` | PASS | PASS (6 tasks) |
| `pnpm test --force` | PASS (611 + 29) | PASS (611 + 29) |
| `pnpm --filter @chainops/config test` | PASS | PASS (24) |
| `pnpm test:int` | PASS (22) | PASS (22) |
| `drizzle-kit check`, `pnpm db:generate` | PASS | PASS, no changes |
| `pnpm build` | PASS | PASS (4 tasks) |
| CI script tests | PASS (34) | PASS (34) |
| `git diff --check 2a06a58...00d1124` | not reported | PASS |

- CI on PR #317 (head `76dedb6`): build, lint, typecheck, test-unit, commitlint, commit-hygiene, install, pr-title and pr-body pass. CI does not run `test:int`.
- Two temporary mutations confirmed that the new tests detect R99-10 and R99-11; the worktree was removed.

### Warnings and unverified items
| Item | Owner |
|---|---|
| R99-14 (Low) | Trishan |
| Worker port 3002 unpublished and unrouted; both timeout variables passed to `migrate` | #86 |
| Neon behaviour (SP-04b) | Trishan |
| Grants after a later pg-boss upgrade are not covered by `0002` | Trishan, at the next pin change |
| Docker image build at `00d1124`, coverage and `consistency.py`: not re-run | Trishan |
| Cause of the single round 1 integration failure: not reproduced | Trishan |

- The PR body still says the round 2 fixes are not re-reviewed; update it when this report is committed.
- Decision: **PASS WITH WARNINGS** - no open Critical, High or Medium finding; every acceptance criterion is met and verified; R99-14 and the items above are tracked.
