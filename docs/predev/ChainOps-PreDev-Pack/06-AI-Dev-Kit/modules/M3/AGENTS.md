<!-- Repo path: apps/api/src/modules/m3-monitoring/AGENTS.md -->
# M3 Monitoring & Alerts — agent instructions

Owner: Member 3 `<GITHUB_USER_M3>` · Backup: `<GITHUB_USER_BACKUP_M3>` · Nest module `MonitoringModule` · DB schema `monitor`.
UI code: `apps/web/src/features/m3-monitoring/` (its `AGENTS.md` points here). Root rules in `/AGENTS.md` always apply. Paths are from the repo root.

## Scope
Watchers for registered contracts (start, pause, resume, remove, recover); event indexing with confirmations and reorg handling; monitoring overview and event explorer (incl. CSV export); watcher failure incidents; alert rules (Event / Transaction) and alerts (acknowledge, resolve, reopen).

## Owned shared tables (Shared-Tables §8)
`monitor.watchers` (T-31, watcher link and state — the shared part).
Module-private (yours, still in schema `monitor`): events, checkpoints, failure incidents, alert rules, alerts, status history, notes, alert evidence links (LATER-M3-004).

## Interfaces (Contract-Catalogue §2; types in `packages/contracts/src/m3/`)
Provides:
- C-023 Registered-deployment handoff — you **handle** `m3.init-watcher` (M2 produces it).
- C-024 Supersession / Local-reset watcher pause (with M2) · C-025 Watcher state reads + DEC-M2-013 display mapping · C-034 dashboard summary reads (M3 part).
Consumes:
- M1: C-006 queue, C-017 artifact ABI, C-018 environment reads, C-019 RPC client factory.
- M2: C-026 Registry reads.
- M5: C-001, C-002, C-003, C-004, C-005, C-027 archive/restore, C-030 member-removal hook (recipients). C-036 helpers (confirmations, watcher display).

## Queues and events it produces (Jobs-and-Events — exact names)
- Queues (M3 handles): `m3.init-watcher`, `m3.start-watcher`, `m3.stop-watcher`, `m3.recover-watchers`, `m3.pause-watchers-for-archive`, `m3.resume-watchers-for-restore`.
- The watcher poll is **a loop in the worker, not a queue** (ADR-023 rule 1.4); alert-rule evaluation runs inside that loop. The loop sends `m2.check-local-reset` when chain height falls below its checkpoint on Local.
- Audit (6): `m3.watcher.added`, `m3.watcher.removed`, `m3.alert_rule.changed`, `m3.alert.acknowledged`, `m3.alert.resolved`, `m3.alert.reopened`.
- Notifications: `alert.triggered` (new alert or reopen — never per occurrence).

## Requirements (S-REQ, `docs/requirements/`)
- FR-M3-001 … FR-M3-070. BR-013, BR-014, BR-015, BR-016, BR-018, BR-023.
- Features: M3.1.F01–F04 watchers · M3.2.F01–F04 indexing, recovery · M3.3.F01–F02 overview · M3.4.F01–F02 events · M3.5.F01–F02 watcher failures · M3.6.F01–F03 alert rules · M3.7.F01–F04 alerts.
- ACs: AC-M3.1.F01-01 … AC-M3.7.F04-03. Folder: `docs/requirements/02-Modules/M3-Monitoring-Events-and-Alerts/`.
- Main ADRs: 023 (monitoring runtime), 008 (polling budget), 021 (untrusted input, CSV), 014.

## State machines and enums (names only — Shared-Enums-and-States)
SM-10 Watcher state, SM-11 Watcher failure incident, SM-12 Alert. Enums: `WatcherState`, `WatcherPauseReason`, `WatcherFailureStatus`, `AlertState`, `AlertSeverity`, `AlertRuleType`.
Keep the watcher state "Error" and the incident machine apart (separate columns and enums).

## Permission actions you enforce
`watcher.manage`, `alertRule.manage`, `alert.handle`. System actions per Permission-Catalogue §5 (e.g. `system.watcher.lifecycle`).

## Deferred decisions
`docs/predev/07-Development-Plan/Deferred-Decisions/M3.md`.

## Tests expected
- Every route: permission denied + archived project (TST-09). Every handler: delivered twice → one effect (TST-08) — e.g. `m3.init-watcher` twice → one watcher.
- Contract suite for C-025 against real + stand-in `apps/api/test/support/stand-ins/m3/` (TST-11).
- Event and checkpoint written atomically; a reorg on `hardhat-node` invalidates events (ADR-023). Resume after archive/restore continues from the checkpoint.
- CSV export: formula-injection cells escaped with the shared `toCsvCell()` (ADR-021 rule 5).

## Module rules and pitfalls
1. Intervals come from config: `CHAINOPS_WATCHER_POLL_LOCAL_SECONDS` (2), `CHAINOPS_WATCHER_POLL_SEPOLIA_SECONDS` (12), checkpoint flush ≤ `CHAINOPS_WATCHER_CHECKPOINT_MAX_MINUTES`. Only the worker with `CHAINOPS_WATCHERS_ENABLED=true` runs loops.
2. With `DB_PROFILE=neon`, do not leave watchers running for days (JOB-19); recovery runs hourly aligned there, every 300 s on `standard` (ADR-029 R-18).
3. Use one confirmation rule shared with M2 (C-036 helper); never write your own.
4. Event data, ABIs and decoded values are untrusted: strict schemas; big numbers as decimal strings.
5. Rule recipients are re-validated as current members at send time (M5 resolves recipients).
6. No network call inside a transaction: read RPC, then write events + checkpoint in one short transaction.
7. Watcher pause/resume is not audited in MVP (ADR-028 rule 4.3).

## Stop and ask (in addition to root §8)
- A new watcher state, pause reason or alert state, or a change to the reorg/confirmation approach.
- Making the watcher poll a queue job, or adding a second watcher-running worker.
- Any change that raises database polling on the `neon` profile.
- Building Infrastructure/Policy rule categories (GAP-M3-008, post-MVP).
