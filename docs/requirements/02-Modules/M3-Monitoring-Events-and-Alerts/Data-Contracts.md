# M3 data contracts and ownership

The table list in PDF §11 p22 is a preliminary logical baseline, not final SQL DDL. No SQL types, indexes, foreign-key actions or unconditional required columns are established here.

| Entity | Confirmed key fields in §11 | Creation/update event | Readers and relationships | Deletion/retention |
|---|---|---|---|---|
| watchers | id, registry_entry_id, status, last_indexed_block, poll_interval, confirmations | Manual/conditional automatic creation; settings/control/progress changes | One Registry contract/network; owns subscriptions/events/failure relationship; M2/M5 consume health | Watcher removal audit is listed; data retention/cascade behavior undefined |
| watcher_subscriptions | id, watcher_id, event_signature, enabled | Add/enable/disable/remove event subscription | Watcher polling uses configured event signature; ABI from artifact | Historical event effects undefined |
| contract_events | id, watcher_id, event_name, tx_hash, block_number, log_index, block_time, decoded_data, raw_log | Confirmed log retrieval/decoding; reorg reconciliation | Event list/detail, overview, event rules, alert evidence | Reorg reconciliation required; invalidation/deletion storage strategy and retention undefined |
| watcher_failures | id, watcher_id, type, status, last_seen_at, details | Failure detection; retry/recovery/reconciliation | Watcher failure history and overview | Incident grouping/retention/history policy undefined |
| alert_rules | id, project_id, registry_entry_id, type, severity, name, condition_type, params, window, channels, enabled | Rule creation/edit/enable/disable | Alert evaluation; M5 recipient context | Rule deletion appears in Figma but baseline does not confirm its semantics |
| alerts | id, rule_id, severity, reason, occurrences, status, first_triggered, last_triggered | Satisfied enabled rule, grouped occurrence, acknowledge/resolve/reopen, reorg adjustment where necessary | Inbox/detail; notification events; associated event/transaction evidence | Retention/immutable history policy undefined |
| alert_notes | id, alert_id, author_id, note, created_at | Authorized investigation note | Alert investigation/history | Edit/delete/retention not specified |

## Behavioral data obligations beyond the preliminary list

§7.1 p10 explicitly requires stored contract, network, event name, transaction hash, block number, **block hash**, log index, **transaction index**, and timestamp. Dedicated field names for contract/network/block hash/transaction index are not provided in §11. The logical model must retain this information; introducing exact SQL columns is a separate proposal. Event detail also needs relevant decoding ABI and M2 release context (§7.3 p12).

§7.6 pp14–15 requires affected target, associated event/transaction records and reviewable alert status history. The preliminary tables omit explicit history/evidence-link schema. Recipient names/defaults are required in §10.4 p20 but their rule-storage representation is not specified. §7.5 requires transaction data/receipts/function evidence; M2 `transactions` in §11 describes deployment transactions and must not silently be repurposed as confirmed general transaction storage.

## Traceability

Confirmed relationship chain: GitHub commit → M1 run → M1 artifact/ABI → M2 deployment → M2 Registry contract/version/address/network → M3 watcher → indexed event → rule evaluation → alert → M5 notification/audit/release report evidence. Entity reference names supplied by §11 are retained. Alert-to-event/transaction linkage is behaviorally required but physical representation is unresolved.

## Constraints and security classification

SPEC-CONFIRMED: duplicate prevention uses blockchain identifiers including network/tx hash/log index; a watcher retains successful processing position; reorgs reconcile invalidated records; only valid indexed events count in the 24-hour metric. DERIVED: tenant/project scope must survive all cross-module references. Public chain addresses/logs can be public data, but project membership, configuration, investigation notes and notification routing are application-controlled information; no public disclosure permission is implied. M3 consumes RPC configuration through M1 boundaries and does not expose secret RPC credentials in event exports. Exact data-classification policy is PROPOSED, not a finalized requirement.

## Mandatory deployment handoff (agreed 2026-11-19)

Every M2 deployment that reaches Registry status `Registered` produces an asynchronous watcher handoff when the environment's watcher setting is on (default on; C-04). The handoff must identify the registered deployment/contract/network and be idempotent so repeated delivery does not create duplicate watchers. M3 owns watcher status (`Starting`, `Active`, `Lagging`, `Paused`, `Disconnected`, `Error`) and retry/recovery. This handoff does not alter M2 deployment status (`Confirmed`) or Registry status (`Registered`). Exact transport and payload schema remain unresolved. (Updated Dec 2026 — RC-11/RC-12, E-0380; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) (Updated Dec 2026 — RC-12, E-0381; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
