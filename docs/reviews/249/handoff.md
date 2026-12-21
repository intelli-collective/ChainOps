# Review Handoff - #249 raise alerts and notify

## 1. Phase
- Ticket: #249 / F-15 - raise alerts and notify; absorbs #270 and #260; TM8.
- Module: M3 Monitoring & Alerts.
- Developer: Achintha (@achinthailusha).
- Development tool: Codex (evaluator, reads and screens), Claude Code (integration with #206 and #230).
- Date: 2026-12-21.

## 2. Objective
When a watched contract's confirmed events exceed an enabled #206 rule in a closed UTC window,
raise one alert and one notification. Replays add nothing. Members see alerts in an inbox.

## 3. Implemented
- Module-private `monitor.alerts` / `monitor.alert_windows`, with FKs to the #206 rule,
  the project and the Registry entry. Migrations are 0034/0035, after #206's 0032/0033.
- A rule source adapter reads the real #206 rule under `FOR UPDATE`, so disable and evaluation
  are serialised. Default recipients pass no named hint, and M5 applies its project default.
- Closed-window evaluation, with late-event refresh, open/acknowledged grouping and a new alert after resolved.
  `alert.triggered` is published in the same transaction (R11).
- Indexer integration (#230): each poll evaluates up to the confirmed chain time.
  - With new events, evaluation runs inside the event/checkpoint transaction.
  - On empty polls it runs in a separate transaction, so alerts do not wait for the checkpoint flush.
- Project-scoped alert list/detail API (`project.view`), regenerated OpenAPI/client, inbox and detail screens.

## 4. Changed files
Diff `9ceab4d...fd97f8b` (stacked on #206 + #230, see §9).
- A apps/api/db/migrations/0034_m3_add_alerts.sql, 0035_m3_alerts_integrity.sql, meta/0034_snapshot.json, meta/0035_snapshot.json
- M apps/api/db/migrations/meta/_journal.json
- A apps/api/src/modules/m3-monitoring/infra/tables/alerts.table.ts
- A apps/api/src/modules/m3-monitoring/domain/alert-occurrence.ts, alert-occurrence.spec.ts
- A apps/api/src/modules/m3-monitoring/application/alert-rule-source.ts
- A apps/api/src/modules/m3-monitoring/infra/alert-rule-source.adapter.ts, alert-rule-source.adapter.int.spec.ts
- M apps/api/src/modules/m3-monitoring/infra/alert-rules.repository.ts
- A apps/api/src/modules/m3-monitoring/application/alert-evaluation.service.ts, alert-evaluation.int.spec.ts
- A apps/api/src/modules/m3-monitoring/infra/alerts.repository.ts
- M apps/api/src/modules/m3-monitoring/application/event-indexer.service.ts, event-indexer.int.spec.ts
- M apps/api/src/modules/m3-monitoring/monitoring.jobs.module.ts, monitoring.http.module.ts
- A apps/api/src/modules/m3-monitoring/application/alerts-query.service.ts
- A apps/api/src/modules/m3-monitoring/http/alerts.controller.ts, alerts.schema.ts, alerts.controller.int.spec.ts
- A apps/api/test/support/m3/alerts-http.module.ts
- M apps/api/openapi.json, packages/api-client/src/schema.ts
- A apps/web/src/features/m3-monitoring/alerts/{alerts.ts,use-alerts.ts,alerts-screen.tsx,alerts.module.css,alerts-dom.spec.mjs}
- A apps/web/public/figma/m3-alerts/{back.svg,search.svg,timeline.svg}
- M apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/alerts/page.tsx, alerts/[alertId]/page.tsx
- M apps/web/package.json, apps/web/src/features/m3-monitoring/index.ts

## 5. Approved references
- docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Demo-Tickets.md - F-15.
- docs/predev/01-Decisions/ADR/ADR-023-monitoring-runtime.md - r7 replay/grouping, single loop host.
- docs/predev/01-Decisions/ADR/ADR-028-audit-and-notification-catalogue.md - `alert.triggered`, recipient hints.
- docs/predev/04-Contracts/Jobs-and-Events.md - `alert.triggered`.
- docs/predev/07-Development-Plan/Deferred-Decisions/M3.md - LATER-M3-010, LATER-M3-015 (approved 20 Dec).
- docs/reviews/249/scope.md - developer-approved plan; Figma 6290:43049, 6290:43323.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| A matching event raises one alert and one notification | Met | `a Local Hardhat event raises one alert and one notification through the watcher` (real Hardhat), `a confirmed matching event raises one alert and one notification` |
| Replaying the event raises nothing new | Met | Re-index/restart assertions in the same tests; `creates once, replays inertly…` |
| Second matching window on an Open alert groups, no new notification | Met | `next matching window groups into open/acknowledged without notifying` |
| Disabled rule raises nothing | Met | `a disabled rule raises nothing while events are still indexed`, adapter enabled-only test |
| Notification failure leaves no alert or replay marker | Met | `notification enqueue failure rolls back alert and replay marker together` |
| Tenant access and archive | Met | Alerts HTTP int spec (401/404, ETag 304, archived read); archived evaluation skip |
| Match Figma alert frames | Partially met | DOM tests 26/26; non-author visual comparison pending |
| Bell delivery seen by a real member on the stack | Not verified | Non-author steps in integration-and-acceptance.md |

## 7. Verification
| Command | Scope | Result | Key output |
|---|---|---|---|
| `vitest run --project unit src/modules/m3-monitoring` | M3 unit | PASS | 70 tests |
| `CHAINOPS_LOCAL_RPC_URL=<LOCAL_HARDHAT_URL> vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring` | M3 integration, Docker PostgreSQL + Local Hardhat | PASS | 89 tests, both Hardhat tests ran |
| `pnpm --filter @chainops/web test:m3` | M3 UI | PASS | 26 tests |
| `pnpm lint && pnpm typecheck` | workspace (pre-commit hook on every commit) | PASS | 8/8, 7/7 |
- Coverage: UNAVAILABLE - not enabled.
- Not run: full repository suite, Sepolia, non-author acceptance.

## 8. Known limitations and unfinished items
- Stacked on #206 (PR #477) and #230 (PR #505); merge those first, then rebase this branch onto main.
  The combined base needed one integration fix, recorded in §9.
- ASSUMPTION: notification link uses `links.notifications()` (existing worker fallback: no org slug in job context).
  If an approved facade later provides the slug, switch to the alert link.
- Status actions (acknowledge/resolve) are #275; reorg invalidation producer is #251.
- Open questions for owners: none.

## 9. Git
- Base branch: main; base commit SHA: 6c63af8f70c01e5ea51477ef0bd40d9d2f8f2599.
- Stack: origin/206-create-alert-rules (4d64139), then the #230 commits re-applied on top (to 9ceab4d).
  In the #230 indexer commit, OpenAPI/client are regenerated so both #206 and #230 routes exist.
- Implementation branch: 249-raise-alerts-and-notify.
- Reviewed implementation commit SHA: fd97f8bb4fbe19522655a6184ce954f2670d4b5e.
- PR: https://github.com/intelli-collective/ChainOps/pull/507

## 10. Instructions for Claude's review
- Review range: `9ceab4d...fd97f8b`.
- Focus: rule lock and evaluation order inside the indexer transaction, window watermark (chain time),
  late refresh, notification rollback, tenant reads.
- Security surfaces: scoped HTTP reads, system evaluation, notification publication. No shared contract change.
- Out of scope: #275 actions, #251 reorg producer, #206/#230 internals (reviewed in their PRs).

## Fix round 1 - rebase after #505 merged (2026-12-21)
- No review finding fixed; the branch was rebased only.
- #505 (#230) merged to main, and M4 took migrations 0034/0035. The 10 #249 commits were moved
  onto main b44176827e2f00b7d7f3949223d3af9960863060 with `git rebase --onto origin/main 29d1d86`.
- The alert migrations were regenerated as `0036_m3_add_alerts.sql` and the custom
  `0037_m3_alerts_integrity.sql`. The SQL is identical to the earlier 0034/0035.
- Old base/head: 29d1d86...9c64c1f. New base/head: b441768...02cc5a4.
  `git range-diff` shows commit 1 (migration number) and commit 7 (only the `apps/web/package.json`
  context from main) changed; the rest are identical.
- New reviewed implementation commit SHA: 02cc5a4bd14ee0f43d771c2c02ca1960be5010f6.
- Re-run on the new head:
  - lint 8/8, typecheck 7/7, no schema or OpenAPI drift;
  - M3 unit 70 PASS;
  - M3 integration with Local Hardhat PASS;
  - web test:m3 26 PASS.
  - PR #507 CI: 14/14 checks pass.
