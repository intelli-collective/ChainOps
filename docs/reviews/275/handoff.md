# Review Handoff - #275 acknowledge, resolve and reopen an alert

## 1. Phase
- Ticket: #275 / P-34 - acknowledge, resolve and reopen an alert (also replaces #285); TM16; size L.
- Module: M3 Monitoring & Alerts.
- Developer: Achintha (@achinthailusha).
- Development tool: Claude Code.
- Date: 2026-12-21.

## 2. Objective
A PM or Developer can acknowledge, resolve and reopen an alert with an optional note. Each step
is a compare-and-set, is kept in the alert's status history with who did it, and is audited.
The alert page shows only the steps that are allowed, and shows the history (ADR-023 r7).

## 3. Implemented
- Data: `monitor.alert_status_history` (M3-private). One row for each change: from/to state,
  note (1–1000 characters or null), actor and time. Migration 0038 creates the table; custom
  0039 adds FKs to `platform.projects` / `platform.users` and grants `SELECT, INSERT` only.
- Domain: `alertTransition(from, command)` and `allowedAlertCommands(state)` allow only
  Open→Acknowledged, Open→Resolved, Acknowledged→Resolved and Resolved→Open. There are guard
  tests for every pair.
- Service `AlertHandlingService.handle`, in this order:
  - `alert.handle` check, then one transaction;
  - active-project check, then the alert row is locked;
  - `expectedState` mismatch → `M3_ALERT_STALE`;
  - step not allowed → `M3_ALERT_TRANSITION_NOT_ALLOWED`;
  - CAS update, then the history row, then the audit `m3.alert.<acknowledged|resolved|reopened>`;
  - on reopen only, `alert.triggered` is published in the same transaction (R11).
- API: `POST /api/v1/projects/{projectId}/alerts/{alertId}/{acknowledge|resolve|reopen}`.
  - Each route has `@Requires("alert.handle")`.
  - Body: `{ expectedState, note }`.
  - Returns the alert detail (API-07).
  - The alert detail adds `allowedCommands` (empty when the user cannot handle the alert or the
    project is archived), `history` (newest 50, display name only) and `historyLimited`.
- Screen (Figma 6290:43323 / 43357 / 43391):
  - next-step panel with only the allowed buttons and an optional note;
  - errors shown by code, with "Reload alert" on STALE;
  - "Status history" panel;
  - "Alert resolved" confirmation with the resolver.

## 4. Changed files
Diff `d65498c...fdea836` (stacked on #249, see §9).
- A apps/api/db/migrations/0041_m3_add_alert_status_history.sql, 0042_m3_alert_status_history_integrity.sql, meta/0041_snapshot.json, meta/0042_snapshot.json
- M apps/api/db/migrations/meta/_journal.json
- M apps/api/src/modules/m3-monitoring/infra/tables/alerts.table.ts, infra/alerts.repository.ts
- A apps/api/src/modules/m3-monitoring/domain/alert-transition.ts, alert-transition.spec.ts
- A apps/api/src/modules/m3-monitoring/application/alert-handling.service.ts, alert-handling.int.spec.ts
- M apps/api/src/modules/m3-monitoring/application/alerts-query.service.ts
- M apps/api/src/modules/m3-monitoring/http/alerts.controller.ts, alerts.schema.ts, alerts.controller.int.spec.ts
- M apps/api/src/modules/m3-monitoring/monitoring.http.module.ts
- M apps/api/openapi.json, packages/api-client/src/schema.ts
- A apps/web/public/figma/m3-alerts/{acknowledge,resolve-now,resolve,reopen,resolved}.svg
- M apps/web/src/features/m3-monitoring/alerts/{alerts.ts,alerts-screen.tsx,alerts.module.css,alerts-dom.spec.mjs}
- M apps/web/src/features/m3-monitoring/watchers/test-stubs.mjs (POST added to the shared stub)

## 5. Approved references
- docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Post-Demo-Tickets.md - P-34.
- docs/predev/01-Decisions/ADR/ADR-023-monitoring-runtime.md - r7.
- docs/predev/04-Contracts/Permission-Catalogue.md - `alert.handle`.
- docs/predev/04-Contracts/Error-Codes.md - `M3_ALERT_TRANSITION_NOT_ALLOWED`, `M3_ALERT_STALE`.
- docs/predev/04-Contracts/Jobs-and-Events.md - `m3.alert.acknowledged|resolved|reopened`, `alert.triggered`.
- docs/predev/02-Platform/API-Conventions.md - API-07 (command sub-resources), API-18 (idempotency list).

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Acknowledge, resolve with a note, reopen: each step shows in the history | Met | int `acknowledge, resolve with a note, then reopen: each step is in the history`; HTTP `acknowledge, resolve with a note, then reopen over HTTP`; DOM `status history lists changes newest first…` |
| A step that is not allowed has no button and the API refuses | Met | `alert-transition.spec.ts` (every pair); HTTP 409 `M3_ALERT_TRANSITION_NOT_ALLOWED`; DOM `a resolved alert offers reopen…`, `without alert.handle or on an archived project…` |
| Two people act at once: one wins | Met | int `two people act at once: one wins, the other gets a stale refusal`; HTTP 409 STALE in the over-HTTP test; DOM `a stale alert shows the catalogue message and reloads` |
| [#275] Guard tests per transition | Met | `alert-transition.spec.ts`, 14 tests |
| Audit through the shared service (AC-M3.7.F03-04) | Met | int `each step writes its catalogue audit action in the same transaction` |
| Notify on reopen only | Met | int `only reopen notifies, once per reopen, to the rule's recipients` |
| Permissions: no `alert.handle` 403, outsider 404, archived 409 | Met | int `a member without alert.handle, an outsider and an archived project are refused`; HTTP `command routes require alert.handle and strict bodies`, `an archived project refuses alert commands` |
| [#285] Match Figma | Not verified | Kaveesha / non-author check |

## 7. Verification
| Command | Scope | Result | Key output |
|---|---|---|---|
| `vitest run --project unit src/modules/m3-monitoring` | M3 unit | PASS | 84 tests |
| `vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring` | M3 integration, Docker PostgreSQL | PASS | 100 passed, 2 Hardhat tests skipped (no RPC in that run, unrelated to #275) |
| `pnpm --filter @chainops/web test:m3` | M3 UI | PASS | 33 tests |
| `pnpm lint && pnpm typecheck` | workspace (pre-commit hook on every commit) | PASS | |
| `drizzle-kit generate`, `pnpm openapi:generate` | drift | PASS | no schema change, no diff |
- Coverage: UNAVAILABLE - not enabled.
- Not run: full repository integration suite, e2e, non-author acceptance.

## 8. Known limitations and unfinished items
- Stacked on #249 (PR #507). Merge that first, then rebase. Migrations 0038/0039 clash with
  #251's 0038; whichever PR merges second renumbers (same SQL).
- ASSUMPTION A: reopen is refused (`M3_ALERT_TRANSITION_NOT_ALLOWED`) while another unresolved
  alert exists for the same rule and contract, because #249 keeps one unresolved alert per rule.
  If wrong, the alerts unique index must change (M3 only).
- ASSUMPTION B: the note is optional for all three steps, 1–1000 characters after trimming.
- ASSUMPTION: no `Idempotency-Key` on these routes; they are not in the API-18 list, and the
  CAS on `expectedState` makes a retried command fail with STALE rather than act twice.
- The history shows the actor's display name only, never an email. A deleted user shows
  "Unknown user".
- Follow-up from #251 (R251-01): the reorg status-history note can now use this table; not part of
  this PR.

## 9. Git
- Base branch: main (b441768); stack base: origin/249-raise-alerts-and-notify at
  d65498c4d500e37e7fd30df24e3f1dd32d469140.
- Implementation branch: 275-handle-alerts.
- Reviewed implementation commit SHA: fdea836de433ee6f8bd0dbbb3d775e78398a6f30.
- PR: https://github.com/intelli-collective/ChainOps/pull/513

## 10. Instructions for Claude's review
- Review range: `d65498c...fdea836`.
- Focus:
  - lock and CAS order;
  - STALE vs NOT_ALLOWED precedence;
  - history, audit and notification in one transaction;
  - reopen uniqueness;
  - `allowedCommands` empty for no permission / archived;
  - no email in history;
  - note rendered as text.
- Security surfaces: a new permission-guarded write route (`alert.handle`). No shared contract,
  shared table or enum change.
- Out of scope: #249 / #251 internals.

## Fix round 1 - review findings (2026-12-21)
- R275-01: `0039_m3_alert_status_history_integrity.sql` now revokes UPDATE, DELETE and TRUNCATE
  from `chainops_app` (default privileges from 0001 had granted them). Test:
  `the status history is append-only for the app role` (42501 for each statement).
- R275-02: reopen locks the rule before the alert, the same order as the evaluator.
  `alert-handling.service.ts` reads the alert's rule, locks it, then locks the alert. Test:
  `two reopens of the same rule at once: one wins, the other is refused` (real HTTP, two
  connections).
- R275-03: the alert detail leaves out `reopen` while a newer alert of the same rule and contract is
  unresolved. This is covered by the same HTTP test (`allowedCommands: []` on the refused alert).
- Before the fix, both new tests failed on the old code (checked by restoring the old files): 2
  failed, 18 passed. R275-02 is therefore reproduced, not only traced.
- The fixes went in as `--fixup` commits and were autosquashed onto the stack base d65498c (the
  branch was not pushed yet). `git range-diff d65498c..fdea836 d65498c..d502faf5` shows only
  commits 1, 3 and 5 changed.
- New reviewed implementation commit SHA: d502faf5d53184f8e7849bc0317fb26f829e84f6.
- Re-run on the new head:
  - M3 unit 84 PASS;
  - M3 integration 102 passed, 2 Hardhat skipped (no RPC);
  - web test:m3 33 PASS (no web change);
  - lint 8/8, typecheck 7/7.

## Fix round 2 - rebase after #507 merged (2026-12-21)
- No review finding fixed; the branch was rebased only.
- #507 (#249) merged to main with new SHAs. This branch moved with
  `git rebase --onto origin/main d65498c` to main d03b9715. There were no conflicts.
- The only tree change is main's own `apps/api/src/platform/config/*` fix (#509).
- Main's newest migration is 0037, so 0038/0039 keep their numbers and SQL. `drizzle-kit generate`
  shows no change.
- New reviewed implementation commit SHA: 70f582d29acbe54977e04bc5361b4bcf17b68950.
- Re-run on the new head:
  - lint 8/8, typecheck 7/7;
  - handling + HTTP integration 20 PASS.

## Fix round 3 - rebase after #165 merged (2026-12-22)
- No review finding fixed; the branch was rebased onto main 2488d3cb only.
- Main took migration 0038 (`0038_m5_add_email_verification_tokens`). Following DB-31, this
  branch's migrations were regenerated as `0039_m3_add_alert_status_history.sql` and
  `0040_m3_alert_status_history_integrity.sql` (same SQL).
- #251 (PR #512) also adds a 0039; whichever merges second regenerates again.
- New reviewed implementation commit SHA: 1ab4d7acfc03bbbbd5e4f3eb8d8498e1952151ae.
- Re-run on the new head:
  - typecheck and lint pass; no schema or OpenAPI drift;
  - M3 unit 192 PASS, 2 skipped;
  - M3 integration 108 PASS, 2 skipped;
  - web test:m3 38 PASS.

## Fix round 4 - rebase after #251 merged (2026-12-22)
- No review finding fixed; the branch was rebased onto main 201d242a only.
- #251 (PR #512) merged and took `0039_m3_alert_window_invalidation`. Following DB-31, this
  branch's migrations were regenerated as `0040_m3_add_alert_status_history.sql` and
  `0041_m3_alert_status_history_integrity.sql` (same SQL).
- Three files conflicted with #251's reorg work and were merged by hand, keeping both sides:
  `infra/alerts.repository.ts` (imports and types), `application/alerts-query.service.ts`
  (the alert detail now returns `invalidatedAt` per window and the history), and
  `alerts.module.css` (both rule sets). `openapi.json` and `schema.ts` were regenerated.
  The #251 reorg screen test now replies with `allowedCommands` and `history` too.
- New reviewed implementation commit SHA: fc97849fbb2adf363589f5494d69e4d52f957c6f.
- Re-run on the new head:
  - typecheck and lint pass; no schema or OpenAPI drift;
  - M3 unit 206 PASS, 3 skipped;
  - M3 integration 117 PASS, 3 skipped;
  - web test:m3 39 PASS.

## Fix round 5 - rebase after #524 and the password reset migration (2026-12-22)
- No review finding fixed; the branch was rebased onto main d273abad only.
- Main took `0040_m5_add_password_reset_tokens`. Following DB-31, this branch's migrations were
  regenerated as `0041_m3_add_alert_status_history.sql` and
  `0042_m3_alert_status_history_integrity.sql` (same SQL). No code conflicts.
- The CI `test-unit` failure on the earlier head was `run-sandbox.service.spec.ts` (M1, "docker
  unavailable"). It passes 3 of 3 runs locally and this branch does not touch M1.
- New reviewed implementation commit SHA: a37b183d7006d2c9accd63d2b0b9d71906c74111.
- Re-run on the new head:
  - typecheck and lint pass; no schema or OpenAPI drift;
  - API unit 1079 PASS, 2 skipped; 1 M1 symlink test fails on Windows only (not in this change);
  - M3 integration 117 PASS, 3 skipped;
  - web test:m3 39 PASS.

## Fix round 6 - rebase after #272 merged (2026-12-22)
- No review finding fixed; the branch was rebased onto main 039b10f4 only.
- #272 merged and changed `watchers/test-stubs.mjs`. That one conflict was resolved by taking
  main's version (it already has the `method` and `canManage` fields this branch needs).
  The migrations keep their numbers (0041, 0042).
- New reviewed implementation commit SHA: 6fd2d2590f545d66eeeae17cb181c468f91f6f4b.
- Re-run on the new head: typecheck and lint pass; no schema or OpenAPI drift; M3 unit 91 PASS;
  M3 integration 123 PASS, 3 skipped; web test:m3 44 PASS.
