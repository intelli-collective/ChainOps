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
