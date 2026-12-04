# M3 workflows

## FLOW-M3-001 — Configure monitoring

Objective: establish/update an authorized watcher for a Registry contract. Actor: PM/Developer, or internal M2 handoff after Registry registration when the environment's watcher setting is on (default). Preconditions: Registry contract/environment/ABI available; M5 authorizes manual changes. Trigger: + Add Contract for manual configuration, or automatic handoff from M2 after Registry registration when the environment's watcher setting is on. (Updated Dec 2026 — RC-11, E-0239; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) (Updated Dec 2026 — RC-11, E-0240; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))

1. M2 supplies Registry contract/version/address/network and stable deployment identity after Registry registration; M1 supplies environment RPC/ABI references.
2. M3 receives selected events and creates watcher/subscriptions. Initialization has Starting meaning; exact full transition graph is unresolved.
3. M3 settings allow event add/enable/disable/remove, ABI source, confirmations, advanced settings and Test Connection.
4. Intentional Disconnect → Paused. Unexpected RPC communication loss → Disconnected. Resume Monitoring is supported; intermediate state path is undefined.
5. M3 uses M5 recordAudit for watcher added/removed. Polling proceeds through M1 queue.

Success: scoped watcher configuration and scheduled monitoring exist. Alternatives: watcher initialization may fail and enter M3 recovery; M2 deployment remains Confirmed and Registry remains Registered. M2 completes without waiting for watcher activation. Failure: invalid target/ABI/RPC configuration; intervention may be required. Data: watcher/subscription references, not a new deployment. Evidence: §7.1 pp9–11, §10.2–10.3 p19. UI observation: Add contract `5266:44778` navigates to Watchers `5266:44568`; this prototype transition alone does not prove record creation.

## FLOW-M3-002 — Poll, index and recover

Objective: preserve a confirmed event history despite interruptions/reorgs. Actor: M1 shared queue worker executing M3 logic. Trigger: configured 2-second poll. Preconditions: persisted watcher and successful cursor.

1. Read watcher target/subscriptions/confirmations and environment RPC.
2. Determine eligible confirmed range from current network data and saved watcher progress; exact boundary convention remains open.
3. Retrieve relevant logs and decode with the applicable ABI.
4. Store raw/decoded evidence and required blockchain identity. Prevent duplicates using network/transaction/log identity. Retain last successfully processed block.
5. On temporary failure, record the separate operational incident and retry with backoff; use configured alternative RPC where applicable. Catch up missed blocks after recovery.
6. On reorg, identify invalidated records, reconcile and reprocess affected range, correct related statistics and alerts where necessary.

Success: valid confirmed events and durable progress. Failure/recovery: decode, RPC timeout/connection, rate limit, database/processing fault or reorg; each has separate incident status. Do not mark unpersisted work as successful. Evidence: §7.1 p10, §7.4 pp12–13. Transaction atomicity/batch size/backoff/deep-reorg strategy are decisions.

## FLOW-M3-003 — Read monitoring overview

Objective: understand operational coverage/activity for selected network. Actor: project-authorized viewer. Trigger: overview/network selection. M3 reads watchers/events/failures, counts healthy/total watchers, counts valid indexed events over past 24 hours, shows network indexed position and individual progress, computes lag against expected confirmed height and groups hourly event throughput by type. No watchers → No watchers configured. Current height unavailable → unavailable or last-known lag. Configure enters watcher settings; View All recent failures opens history. Evidence: §7.2 p11. Exact aggregation/bucket/lag threshold and freshness decisions remain open.

## FLOW-M3-004 — Investigate/export events

Actor: project-authorized viewer. Trigger: events search, filters, selection, Live or Export CSV. Search event name/tx hash; filter contract/event type/network/date range. Turning Live off freezes only displayed updates. Inspect overview, decoded parameters, raw address/topics/data, decoding ABI and Registry release context. Export selected/filtered records to CSV. Query/export failures require explicit presentation; exact schema and UI states are undefined. Evidence: §7.3 pp11–12. Observed event rows all navigate to one Released detail sample; do not claim dynamic record routing is complete.

## FLOW-M3-005 — Review monitoring failure

Actor: authorized viewer; worker owns recovery. Trigger: recent failure/history View. Show contract, failure type, Error/Retrying/Recovered and last seen UTC; inspect incident evidence. Retryable failures recover automatically and process missed data where needed; non-retryable configuration errors may require intervention. Recovery updates the incident independently of watcher current status and activity-alert handling. Evidence: §7.4 pp12–13.

## FLOW-M3-006 — Configure an Event/Transaction rule

Actor: PM/Developer. Trigger: create/view/edit/enable/disable. Select Registry target, type/severity/condition and ABI event/function where applicable; configure operator/threshold/window/in-app method/state. Validate target/ABI/condition/threshold/required parameters before enabling; audit rule change via M5. Event conditions read valid indexed events. Transaction conditions require transactions/receipts/decoded function calls; internal calls may require traces. Exact acquisition and persistence must be decided before declaring that path ready. Evidence: §7.5 pp13–14, §10.3 p19. Invalid rule cannot enable; draft save semantics undefined.

## FLOW-M3-007 — Evaluate and handle an alert

Actor: evaluation worker then authorized project PM/Developer. Trigger: enabled rule evaluation; later user management action.

1. M3 evaluates enabled rule against its indexed-event/transaction evidence.
2. Satisfied condition creates an Open alert with source, target, severity/reason, occurrence count and timestamp, or groups related occurrences under agreed policy; repeated evaluations avoid unnecessary duplicates.
3. M3 publishes notification event; M5 resolves rule-named recipients, default project PMs/Developers, and delivers in-app/read state through shared queue.
4. Authorized user acknowledges awareness, reviews evidence/notes/history, resolves after handling, or reopens a resolved alert to Open under defined policy.
5. M3 records acknowledge/resolve audit evidence through M5. Watcher recovery does not itself resolve activity alerts.

Success: traceable alert handling and recipient delivery. Alternatives: condition not met → no required alert; disabled rule excluded; grouped occurrences; recurrence/reopen policy unresolved. Failure/recovery: evaluator/data/provider faults, concurrent duplicate evaluations, failed notification/audit handoffs. Evidence: §7.6 pp14–15, §10.3–10.4 pp19–20.


Current agreed M2/M3 decisions in [confirmed shared invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern this document: watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); M3 owns watcher status and recovery; watcher failure does not change M2 deployment or Registry success. (Updated Dec 2026 — RC-11, E-0241; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
