# Claude Review - #249 feat(m3): raise alerts and notify

## 1. Phase and reviewed revision
- **Handoff:** docs/reviews/249/handoff.md, plus scope.md and integration-and-acceptance.md.
- **Module / developer / tool:** M3 / achinthailusha / Codex + Claude Code.
- **Review range:** 9ceab4d...fd97f8b (branch 249-raise-alerts-and-notify).
- **Revision check:**
  - The branch is stacked on #206 (4d64139) and #230 (re-applied, 9ceab4d), as handoff §9 states.
  - The changed files match handoff §4.
- **Reviewer:** Claude (Opus 5.5), 2026-12-21.
- **Skills applied:**
  - code-review;
  - security-deployment-review (B tenancy/archive, J audit/notifications, K replay);
  - documentation-consistency (ADR-023 r7, ADR-028, LATER-M3-010/015).

## 2. Overall decision
**PASS WITH WARNINGS** - F-15 behaviour is met and tested against real PostgreSQL and a real Local Hardhat chain. The warnings are about merge order and acceptance steps.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R249-01 | Medium | (branch) | The branch contains the #206 and #230 commits. It cannot merge before PR #477 and PR #505. The #230 commits here also carry the OpenAPI/client regeneration that #230 needs once #206 is on `main`. | Merge #477, then rebase #505 and run `pnpm openapi:generate`, then merge it. Then rebase this branch onto `main` and re-run the tests. | CONFIRMED | Open - merge order |
| R249-02 | Low | apps/api/src/modules/m3-monitoring/application/event-indexer.service.ts | Every poll that advances confirmed blocks runs a rule lookup, even when nothing is enabled: one indexed query per watcher per poll interval. | Acceptable at demo scale. If watcher count grows, cache enabled-rule IDs per watcher with a short TTL. | CONFIRMED | Accepted |
| R249-03 | Low | apps/api/src/modules/m3-monitoring/application/alert-evaluation.service.ts | The notification link uses `links.notifications()`, not the alert page, because the job context has no org slug. This is marked ASSUMPTION in handoff §8. | Switch to the alert link when an approved facade gives the slug. | CONFIRMED | Accepted |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| A matching event raises one alert and one notification | Met | Met | The real Hardhat test passed in the reviewer's run. Evaluation runs in the event/checkpoint transaction (R11). Windows close on confirmed chain time, not wall clock (LATER-M3-015). |
| Replay raises nothing new | Met | Met | The `alert_windows` primary key is (rule, version, windowStart). Restart and re-index tests show 1 alert and 1 notification. |
| Grouping on Open/Acknowledged, no extra notification | Met | Met | `occurrenceEffect` + tests (ADR-023 r7). |
| Disabled rule raises nothing | Met | Met | `enabledForTargetInTx` + `findLockedInTx` (`FOR UPDATE`). Disable takes the same row lock, so it cannot race an alert. |
| Notification failure rolls back | Met | Met | Rollback test: no alert and no window marker remain. |
| Recipients | - | Met | Named hints come from #206 recipients. M5 filters to current members (`notification-recipients.ts:54`), so removed members are not notified. |
| Tenant reads / archive | Met | Met | HTTP int spec (401/404/304). An archived project skips evaluation, and existing alerts stay readable. |
| Figma frames / bell seen on stack | Partially met / Not verified | Not verified | Non-author steps (DoD A19). |

## 7. Security observations
- **No network call inside a transaction (BE-12):**
  - RPC reads (`getBlock`, `getLogs`, saved checkpoint time) all finish before `withTransaction`.
  - Evaluation uses only the database and the M5 in-transaction publish.
- **Cross-module access:**
  - No other module's table is imported.
  - FKs target primary keys only (DB-15).
  - The migration `GRANT`s only to `chainops_app`.
- **Audit:** no audit action is added. Alerts are system evidence, and notifications follow ADR-028.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `vitest run --project unit src/modules/m3-monitoring` | PASS 70 | PASS 70/70 |
| `CHAINOPS_LOCAL_RPC_URL=<LOCAL_HARDHAT_URL> vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring` | PASS 89 | PASS 89/89 (throwaway Hardhat node; nothing skipped) |
| `pnpm --filter @chainops/web test:m3` | PASS 26 | PASS 26/26 |
| `pnpm lint && pnpm typecheck` | PASS | PASS (pre-commit hook on each commit) |

- **Test quality:** good. Real rules, real lifecycle and a real chain. The NotificationStandIn records publications, and the rollback path is covered.
- **Missing tests:** a concurrent disable racing evaluation in two connections (the row lock is relied on, not proven by a test).

## 9. Unverified items and warnings (owners)
- **Merge order #477 → #505 → #249** (R249-01). Owner: achinthailusha, with Trishan0 approvals.
- **Lead paths:** migrations 0034/0035, `openapi.json`, `api-client`. Owner: Trishan0.
- **Non-author acceptance:** integration-and-acceptance.md steps 1-10 on Local Hardhat. Owner: the TM8 tester.

## Review round 2 - 2026-12-21
- Previous reviewed SHA: 9c64c1f; new reviewed SHA: 02cc5a4. Delta checked with
  `git range-diff 29d1d86..9c64c1f origin/main..02cc5a4`:
  - Commits 2-6 and 8-10 are identical.
  - Commit 1 changed only the migration numbers (0034/0035 → 0036/0037, same SQL).
  - Commit 7 differs only in `apps/web/package.json` context lines that came from main (M4 findings specs). The `test:m3` script itself is unchanged.
- Verified: the base is origin/main b441768. The branch no longer contains #206/#230 commits.
  drizzle-kit reports no drift. PR #507 CI: 14/14 checks pass.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R249-01 | Open - merge order | Fixed and verified | #477 and #505 merged; branch rebased onto main; CI 14/14 |
| R249-02 | Accepted | Accepted (unchanged) | Unchanged code |
| R249-03 | Accepted | Accepted (unchanged) | Unchanged code |
- New findings: none
- Decision: **PASS WITH WARNINGS** - Merge order is resolved. Only the accepted Low items remain.
