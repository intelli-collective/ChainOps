# Claude Review - #135 feat(m5): add session and idempotency cleanup jobs

## 1. Phase and reviewed revision
- Handoff: none. Size S ticket (T-M5-042), not a handoff-required ticket (AGENTS §9). Reviewed from the ticket, the PR body and the real diff.
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code
- Review range: 686f6ef...2549671 (branch 135-session-idempotency-cleanup-jobs, PR https://github.com/intelli-collective/ChainOps/pull/405)
- Revision check: base is `git merge-base origin/main HEAD`; 12 files, +590/-2, all under `apps/api/src/modules/m5-platform/`; two commits, both Conventional with `Refs #135`; no `Co-authored-by` or generated-with trailers; no contract, shared-table, enum, migration or other-module change.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-09. **Not independent:** the same model session wrote the code, so this review has the author's blind spots (see section 9).
- Skills applied: code-review. Not applied: security-deployment-review (no auth, signer, wallet, webhook, sandbox or deploy surface; the sessions table is only read for expiry deletion and `forJob` is the existing permission path); documentation-consistency (phase mode, folded into section 6).

## 2. Overall decision
**PASS WITH WARNINGS** - the acceptance criterion is met and verified, CI is green on the head commit, and no Critical or High finding is open; two Medium findings need an owner.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R135-01 | Medium | `application/cleanup.service.ts:54`, `:69` | The delete cutoff is `new Date(payload.sweepAt)` with no upper bound. The payload schema (`sweep`, `isoUtc`) only checks the format, and the producer-side actor check (`assertPeriodicActor`) runs only in the periodic dispatcher, not on `sendInTx`. A payload with a `sweepAt` in the future (producer bug, manual insert, clock skew on the scheduler host) deletes every live session and every idempotency row, signing all users out. The actor must still pass `forJob`, so this is an availability and robustness risk, not a privilege bypass. | Clamp: `new Date(Math.min(Date.parse(payload.sweepAt), Date.now()))` in both methods, and add a unit test with a future `sweepAt` that keeps live rows. | CONFIRMED (behaviour traced; no clamp exists) | Open - owner M5 |
| R135-02 | Medium | `application/cleanup.service.ts` (whole job) | Jobs-and-Events §2.4 describes `m5.cleanup-sessions` as deleting "expired sessions and used/expired reset & verification tokens", and the ticket goal says "sessions, tokens and old idempotency keys". Only sessions and idempotency keys are deleted. The token tables (T-M5-021, T-M5-022) do not exist yet, so this was not possible in this PR; it is declared as OPEN in the PR body. No follow-up issue is referenced. | Open a follow-up ticket now, blocked by T-M5-021 and T-M5-022, so tokens are not left to grow unbounded once those tables ship. | CONFIRMED | Open - owner M5 |
| R135-03 | Low | `application/cleanup.service.ts:41-48` | One payload per live organization means N identical global deletes per tick (2N queue rows per day plus N `forJob` fact loads per run). It follows C-006 and is documented as an ASSUMPTION, but it scales with organization count for no benefit. | Ask the lead whether C-006 allows one payload for global maintenance queues; until then keep as is. | CONFIRMED | Open - owner lead (platform) |
| R135-04 | Low | `infra/organizations.repository.ts:2-4`, `:66` | The file header says every function takes the `OrgScope` and puts it in every WHERE (DB-27). `listLiveIds` is deliberately unscoped, so the header is now inaccurate. The method's own comment explains why. | Add "except `listLiveIds`, which feeds the periodic payload provider" to the header. | CONFIRMED | Open - owner M5 |
| R135-05 | Low | `jobs/cleanup.handlers.spec.ts` | No test sends a job through the real `QueueService` (provider -> dispatch -> handler -> delete). The handler spec checks registration order and intervals with fakes, and the service is tested directly. `worker-wiring.int.spec.ts` boots `WorkerModule`, which runs both `onModuleInit` calls without error, but asserts nothing about them. | Optional: one integration test with the real worker that dispatches a window and checks the rows are gone. | CONFIRMED | Open - owner M5 |
| R135-06 | Low | `application/cleanup.service.spec.ts`, `*.int.spec.ts`, `jobs/cleanup.handlers.spec.ts` | The ticket has one acceptance criterion and no AC IDs. Tests use `[AC-T-M5-042-01]` for it (correct) and `-02` to `-05` for sub-criteria the author made up (delivered twice, refused actor, payload provider, intervals). TST-02 expects IDs from the ticket. | State in the PR body that `-02..-05` are test-local labels, or fold them under `-01`. | CONFIRMED | Open - owner M5 |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| T-M5-042 AC: rows older than the limits are deleted; younger rows kept | none (no handoff); PR body says met | **Met** | `cleanup.repositories.int.spec.ts` (idle-, absolute- and both-expired sessions deleted, live kept; 1 ms-later edge kept; expired idempotency rows incl. `in_progress` deleted, young kept) and `cleanup.service.int.spec.ts`; both pass. Session cutoff matches `SessionService.lookup` (`now >= idle` or `>= absolute`, `session.service.ts:80`) because the delete uses `<=`. Idempotency cutoff is `expires_at` = created + 24 h (ADR-007 r12). |
| T-M5-042 scope: two periodic jobs per Jobs-and-Events §2.4 | none | **Met** (sessions part partial, see R135-02) | Queue names, intervals 86 400 s and 3 600 s, actor `platform.maintenance`, action `system.maintenance.cleanup`, `retryLimit 0` (existing in `queue-registry.ts:35-36`) all match the §2.4 rows. Handlers sit in `PlatformAccessJobsModule`, imported only by `worker.module.ts:26`. |
| Jobs-and-Events §2.4: expired sessions **and tokens** | none | **Not met** for tokens (tables do not exist); not a blocker | R135-02 |
| R2 / JOB-10: handler starts with `forJob` | none | **Met** | `cleanup.service.ts:52` and `:63`, first statement of each method; refused actor deletes nothing (`cleanup.service.int.spec.ts`, `-03`). |
| R3 / R4 / R5: boundaries, contracts, names | none | **Met** | Only M5 files changed; no `packages/contracts/**`, shared-table, enum, audit-action or error-code change; queue names, action and component names are the existing catalogue values. |
| R11: no network call in a transaction | none | **Met** | Deletes are single statements on the pool; no transaction, no network call. |
| TST-08: delivered twice, one effect | none | **Met** | Second run returns 0 in both int specs; unit spec shows the same cutoff both times. |

Not counted as requirements (proposals or open questions): the `m5.cleanup-sessions` row is marked PROPOSED (ADR-019 r1, r6) in Jobs-and-Events; the one-payload-per-organization rule is a lead decision (#99) the PR follows as an ASSUMPTION.

## 7. Security observations
No security surface is changed: no route, no cookie or session creation or validation, no key, signer, webhook or sandbox code. Checked:
- Permission: both jobs call `forJob(payload, "system.maintenance.cleanup")` first; the real service allows only `platform.maintenance` (`permissions.matrix.ts:166`), and a user actor and another system component are refused in the int test.
- Deletion safety: session rows are deleted only when past idle or absolute expiry, using the same boundary as the lookup that already refuses them; a live session cannot be removed except through a future `sweepAt` (R135-01).
- Logs carry only counts (`deleted`), no tokens, hashes or user IDs.
- No secrets in tests: the user fixture uses a placeholder hash.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `vitest --project unit` + `--project integration` on the 4 cleanup spec files at `2549671` | none | PASS (4 files, 19 tests) |
| `pnpm --filter @chainops/api test` (unit suite) | none | PASS (62 files, 447 tests), run before the final lint-only fix; CI `test-unit` passes on the head commit |
| `pnpm --filter @chainops/api exec vitest run --project integration src/worker-wiring.int.spec.ts` | none | PASS (2 tests), before the lint-only fix; CI `test-integration` passes on the head commit |
| `pnpm lint` (root) | none | FAIL locally only on `apps/web/next-env.d.ts` (gitignored generated file, not in the diff); CI `lint` passes |
| CI on PR #405 (`gh pr checks 405`) | none | PASS: build, commit-hygiene, commitlint, contract-names, e2e, install, lint, migrations-check, openapi-drift, pr-body, pr-title, test-integration, test-unit, typecheck |

- Coverage and quality: tests exercise real PostgreSQL for the deletes and the real permission service for the actor check, with negative cases (refused actor, boundary 1 ms, second run). No `.skip` or `.only`. The unit spec's call-order assertion proves `forJob` runs before the delete.
- Missing tests: future `sweepAt` (R135-01); real `QueueService` dispatch path (R135-05); no-organization case is covered at unit level only.

## 9. Unverified items
- Independence: the author and the reviewer are the same model session; a second reviewer (the M5 owner or backup, per ADR-030 r5) should confirm R135-01 and the one-payload-per-organization behaviour.
- Behaviour on `DB_PROFILE=neon` (hourly aligned sweep) was not exercised; `PeriodicQueue` is existing platform code with its own tests. Would be verified by an integration run with `neon` profile.
- A scale check for R135-03 (many organizations) was not run.

---

## Review round 2 - 2026-12-09
- Previous reviewed SHA: 2549671; new reviewed SHA: ebb1cd0 (branch head, PR #405). The branch was fixup-squashed and rebased onto the latest `origin/main`, so the delta was checked with `git range-diff 686f6ef..2549671 origin/main..HEAD`: commit 1 is unchanged (`=`), commit 2 changed only in `cleanup.service.ts` and the three cleanup spec files. Range is still 12 files under `apps/api/src/modules/m5-platform/`; no contract, shared-table or other-module change; no AI trailers.
- Reviewer: Claude (claude-sonnet-5-5). **Still not independent:** the same session wrote the fix and this round.
- Note on history: the remote branch had a GitHub "Update branch" merge commit (`926ab52`, merge of `main`) that the `--force-with-lease` push replaced. The branch is now `main` plus the two commits; the diff against `main` is unchanged apart from the fix.

| ID | Previous status | Outcome (Fixed and verified / Partially fixed / Not fixed / Accepted by <owner, date>) | Evidence |
|---|---|---|---|
| R135-01 | Open | **Fixed and verified** | `cleanup.service.ts` `cutoffOf()` returns `min(Date.parse(sweepAt), Date.now())` and both methods use it. Tests `[AC-T-M5-042-06]`: two unit tests (future `sweepAt` deletes as of now) and one integration test (future `sweepAt` removes only the 1 expired row of each kind, live session kept). 22 tests pass locally; CI `ci` and `e2e` succeeded on ebb1cd0 (a second `ci` run was still queued when checked). An invalid-date `sweepAt` (right format, impossible date) makes the Date invalid and the query throw, so the job dead-letters instead of deleting. |
| R135-02 | Open | **Partially fixed** | Token deletion itself still cannot be built (tables do not exist). Follow-up issue #406 is open, labelled `blocked`, depends on #165 (T-M5-021) and #166 (T-M5-022), and the PR body now links it. The deferral still needs the M5 owner's acceptance, which only a human can give. |
| R135-03 | Open | Not fixed (not requested; waits for the lead's answer on C-006) | `cleanup.service.ts` `payloadsFor` unchanged. |
| R135-04 | Open | Not fixed (not requested) | `infra/organizations.repository.ts` header unchanged. |
| R135-05 | Open | Not fixed (not requested; optional) | No new end-to-end queue test. |
| R135-06 | Open | **Fixed and verified** | PR body now says the ticket has one AC (`-01`) and that `-02..-06` are test-local labels. |

- New findings: none
- Decision: **PASS WITH WARNINGS** - no Critical or High finding; R135-01 is fixed; R135-02 stays Medium until the M5 owner accepts the deferral to #406 (owner: M5 owner or backup, date to be recorded); R135-03, -04 and -05 are Low and open.
