# Review Handoff - #251 mark events removed by a chain reorganization

## 1. Phase
- Ticket: #251 / P-37 - mark events removed by a chain reorganization; TM14; size M.
- Module: M3 Monitoring & Alerts.
- Developer: Achintha (@achinthailusha).
- Development tool: Claude Code.
- Date: 2026-12-21.

## 2. Objective
When the chain replaces blocks the watcher already indexed, mark the events of those blocks
invalid (never delete), re-index the new chain so the new event appears once, and show on the
alert detail that its evidence is invalid (ADR-023 r5).

## 3. Implemented
- `domain/reorg.ts`: `findReorgAnchor` picks the newest stored event block that still matches the
  chain, inside a 64-block window (r5.2), and lists the stored blocks whose hash changed.
- Indexer: a changed checkpoint hash no longer throws. RPC reads first (BE-12), then one
  transaction (lifecycle check, watcher row lock, CAS on the checkpoint) marks events of
  replaced blocks `is_invalidated`, moves the checkpoint back to the anchor (or null) and
  recounts affected alert windows (R11). The next poll re-indexes the range.
- If only unsaved in-memory progress changed, the indexer restarts from the saved checkpoint
  without writing.
- Alerts (r5.3): a window whose valid evidence no longer meets its rule gets `invalidated_at`;
  its alert loses one occurrence, keeps its state, and no notification is sent or withdrawn.
  Re-indexed evidence counts the same window again, silently.
- Migration 0036 (M3-private tables): `alert_windows.invalidated_at`; `alerts.occurrences >= 0`.
- Alert detail API returns `invalidatedAt` per window; the screen marks such windows invalid
  with a note. The events list/detail already showed the #230 invalid mark.

## 4. Changed files
Diff `9c64c1f...c24ab54` (stacked on #249, see §9).
- A apps/api/src/modules/m3-monitoring/domain/reorg.ts, reorg.spec.ts
- M apps/api/src/modules/m3-monitoring/application/event-indexer.service.ts, event-indexer.int.spec.ts
- M apps/api/src/modules/m3-monitoring/infra/events.repository.ts
- A apps/api/db/migrations/0039_m3_alert_window_invalidation.sql, meta/0039_snapshot.json
- M apps/api/db/migrations/meta/_journal.json
- M apps/api/src/modules/m3-monitoring/infra/tables/alerts.table.ts
- M apps/api/src/modules/m3-monitoring/infra/alerts.repository.ts
- M apps/api/src/modules/m3-monitoring/application/alert-evaluation.service.ts
- M apps/api/src/modules/m3-monitoring/application/alerts-query.service.ts
- M apps/api/src/modules/m3-monitoring/http/alerts.schema.ts
- M apps/api/openapi.json, packages/api-client/src/schema.ts
- M apps/web/src/features/m3-monitoring/alerts/{alerts.ts,alerts-screen.tsx,alerts.module.css,alerts-dom.spec.mjs}

## 5. Approved references
- docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Post-Demo-Tickets.md - P-37.
- docs/predev/01-Decisions/ADR/ADR-023-monitoring-runtime.md - r5.1-r5.4.
- docs/predev/03-Shared-Data/Shared-Tables.md - `monitor.watchers.last_indexed_block_hash`.
- docs/predev/07-Development-Plan/Deferred-Decisions/M3.md - LATER-M3-014 (rule versions), invalidated flag.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Simulated reorg on hardhat-node handled | Met | `a simulated Local Hardhat reorg invalidates the old event and indexes the new one once` (real Hardhat) |
| The event is marked invalid, never deleted | Met | `a reorg invalidates replaced events, rewinds, and re-indexes the new event once` |
| The new event appears once | Met | Same two tests: one valid row after repeated polls |
| Unchanged events stay valid | Met | `a reorg above the last event keeps it valid and rewinds to its block`; `reorg.spec.ts` |
| Paused watcher / archived project are not rewound | Met | `an archived project or paused watcher is not rewound` |
| Alert says its evidence is invalid; occurrences drop; never auto-resolved; no notification change | Met | `a reorg takes back the alert window…`, `the same window counts again…`, DOM `a window taken back by a reorg is marked invalid` |
| Status-history note on the alert (r5.3) | Not met | Needs #275's status-history table; see §8 |
| Readers outside M3 see only valid events (r5.4) | Met for M3 counts | Alert counts read valid events only (#249); no M2/M5 reader exists yet |
| Badge checked against Figma 6290:42510 | Not verified | Non-author/Kaveesha check |

## 7. Verification
| Command | Scope | Result | Key output |
|---|---|---|---|
| `vitest run --project unit src/modules/m3-monitoring` | M3 unit | PASS | 75 tests |
| `CHAINOPS_LOCAL_RPC_URL=<LOCAL_HARDHAT_URL> vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring/application/event-indexer.int.spec.ts` | indexer, Docker PostgreSQL + Local Hardhat | PASS | 18 tests, all three Hardhat tests ran |
| `vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring` | M3 integration | PASS | 91 passed, 2 Hardhat skipped (no RPC in that run) |
| `vitest run --project unit` | API unit | 1 FAIL | 877 pass; the fail is the known Windows-only M1 symlink test, unrelated |
| `pnpm --filter @chainops/web test:m3` | M3 UI | PASS | 27 tests |
| `pnpm lint && pnpm typecheck` | workspace (pre-commit hook on every commit) | PASS | 8/8, 7/7 |
| `drizzle-kit generate`, `pnpm openapi:generate` | drift | PASS | no schema change, no diff |
- Coverage: UNAVAILABLE - not enabled.
- Not run: full repository integration suite, Sepolia, non-author acceptance.

## 8. Known limitations and unfinished items
- Stacked on #249 (PR #507), which is stacked on #230 (PR #505). Merge those first, then rebase.
- r5.3 status-history note: no alert status-history table exists until #275. ASSUMPTION: #275 adds
  the note for windows with `invalidated_at`; until then the alert detail shows the invalid mark.
- ASSUMPTION: an edited rule keeps no older threshold (LATER-M3-014 bumps the version in place), so
  a window of an older rule version still counts while any valid event remains in it.
- ASSUMPTION: a reorg deeper than 64 blocks is out of scope (r5.2); older events stay valid.
- ASSUMPTION: the invalid mark reuses the M3 caution style from #230, not the shared
  `StatusBadge`: its domains come from Shared-Enums and "invalidated" is not an enum value.
  Changing the shared badge is a lead path. Kaveesha checks the mark (ticket note).
- OPEN (lead): the ticket's "reorganization script". This PR adds no root/infra script (lead path);
  the manual steps use Hardhat JSON-RPC directly (integration-and-acceptance.md).

## 9. Git
- Base branch: main (caba795); stack base: origin/249-raise-alerts-and-notify at
  9c64c1f7d1ee1bb4de67cb504915e90b7be52190.
- Implementation branch: 251-mark-reorged-events.
- Reviewed implementation commit SHA: c24ab54cc31298a173888a527aec4e426b440323.
- PR: https://github.com/intelli-collective/ChainOps/pull/512

## 10. Instructions for Claude's review
- Review range: `9c64c1f...c24ab54`.
- Focus: anchor choice and window floor, CAS and lock in `rewindInTx`, no RPC inside the
  transaction, re-index uniqueness after invalidation, window recount and revalidation, no
  notification on recount.
- Security surfaces: system indexer writes only; read API adds one field. No shared contract change.
- Out of scope: #275 status history and actions, #249/#230 internals (reviewed in their PRs).

## Fix round 1 - rebase after #505 merged (2026-12-21)
- No review finding fixed; the stack was rebased only.
- #505 merged to main, and M4 took migrations 0034/0035. #249 (PR #507) was rebased onto main
  b44176827e2f00b7d7f3949223d3af9960863060 and its migrations renumbered to 0036/0037 (same SQL).
- This branch was rebased onto origin/249-raise-alerts-and-notify at
  02cc5a4bd14ee0f43d771c2c02ca1960be5010f6. Its migration is regenerated as
  `0038_m3_alert_window_invalidation.sql` (same SQL as the earlier 0036).
- Old base/head: 9c64c1f...c24ab54. New base/head: 02cc5a4...58357c31.
  `git range-diff` shows only the migration commit changed.
- New reviewed implementation commit SHA: 58357c31 (`git rev-parse 58357c31`).
- Re-run on the new head:
  - lint 8/8, typecheck 7/7, no schema or OpenAPI drift;
  - M3 unit 75 PASS;
  - M3 integration with Local Hardhat 94/94 PASS;
  - web test:m3 27 PASS.

## Fix round 2 - rebase after #507 merged (2026-12-21)
- No review finding fixed; the branch was rebased only.
- #507 (#249) merged to main with new SHAs. This branch moved with
  `git rebase --onto origin/main 02cc5a4b` to main d03b9715. There were no conflicts.
- The tree gained only main's own changes: the #249 review docs and the `platform/config` fix (#509).
- Main's newest migration is 0037, so `0038_m3_alert_window_invalidation.sql` keeps its number.
  `drizzle-kit generate` shows no change. #275 (PR #513) also adds a 0038; whichever merges second
  renumbers.
- New reviewed implementation commit SHA: e41cabc8f0e9edc8ed3d3d94396edd2ba19c4b1c.
- Re-run on the new head:
  - lint 8/8, typecheck 7/7;
  - indexer + alert evaluation integration 24 passed, 3 Hardhat skipped (no RPC in this run).

## Fix round 3 - rebase after #165 merged (2026-12-22)
- No review finding fixed; the branch was rebased onto main 2488d3cb only.
- Main took migration 0038 (`0038_m5_add_email_verification_tokens`). Following DB-31, this
  branch's migration was deleted and regenerated as
  `0039_m3_alert_window_invalidation.sql` (same SQL).
- New reviewed implementation commit SHA: 402740430fcfacc7dc78ab35d139289a181a7b23.
- Re-run on the new head:
  - typecheck and lint pass; no schema or OpenAPI drift;
  - M3 unit 172 PASS, 3 skipped;
  - M3 integration 97 PASS, 3 Hardhat skipped (no RPC in this run).
