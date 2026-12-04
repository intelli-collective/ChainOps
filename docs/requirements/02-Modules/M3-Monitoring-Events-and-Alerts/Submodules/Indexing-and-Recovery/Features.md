# M3.2 — Confirmed indexing and recovery

[Module index](../../README.md)

Retrieve confirmed logs, retain processing progress, reconcile reorgs and recover interruptions without duplicate events.

## Boundaries and ownership

M3 owns this business capability. It is a logical capability inside the shared backend/worker architecture, not an independently confirmed deployed service. Data responsibilities: watchers; contract_events; watcher_failures. Dependencies: M1 shared PostgreSQL job queue and environment RPC; M2 Registry; M1 artifact ABI. Primary workflow: FLOW-M3-002.

## M3.2.F01 — Poll confirmed blockchain ranges and retain progress

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.2.F01 — Poll confirmed blockchain ranges and retain progress

### 2. Purpose

Continuously retrieve eligible blockchain logs and retain a durable restart position.

### 3. User problem solved

Transient outages and worker restarts must not silently lose historical activity.

### 4. Intended actor or role

Internal background worker under persisted project/watch scope; user configuration is authorized through M5.

### 5. Entry point

Internal scheduled polling job; progress appears in Monitoring.

### 6. Preconditions

Watcher configuration, Registry target, ABI and environment RPC exist.

### 7. Trigger

Shared queue schedules polling at the configured 2-second interval.

### 8. Inputs

- Watcher target and subscriptions
- Environment RPC
- Configured confirmations
- Last successfully processed block

### 9. Validation

- DERIVED: avoid indexing unconfirmed blocks because §7.1 explicitly requires waiting for configured confirmations.
- Exact genesis/start-block handling and RPC range limits are undefined.

### 10. Business rules

- Polling uses M1 shared background queue, not a new queue service.
- Configured interval is 2 seconds.
- Only after configured confirmations are event logs indexed.
- Each watcher retains its own last successfully processed block.

### 11. Main execution flow

- Read saved watcher progress and current network position from environment RPC.
- Determine the eligible confirmed block range (exact boundary arithmetic unresolved).
- Retrieve relevant logs for the watcher target and enabled subscriptions.
- Pass logs to decoding/persistence.
- Retain the last successfully processed block so continuation resumes correctly.

### 12. Alternative flows

- When no eligible new blocks exist, maintain progress and wait for later polling.
- After restart or restored connection, resume from saved progress and retrieve missed blocks.

### 13. Failure conditions

- RPC failures, rate limits, decoding failures and database/processing failures.
- Cursor advancement when partial processing fails needs an explicit transaction/recovery contract.

### 14. Outputs

- Eligible log range
- Durable per-watcher processing progress

### 15. Data created or modified

Updates M3 last-successful-block progress and supplies logs for event writes. Reads M1 environment and M2 Registry. Cursor/event atomicity requires decision.

### 16. UI behavior

- Expose last indexed block and lag as separate values.
- Show unavailable/last-known lag when current height cannot be retrieved.

### 17. Backend responsibility

- Schedule polling, respect confirmation depth, fetch logs, persist safe progress and recover interruptions.

### 18. Required authorization

Internal background worker under persisted project/watch scope; user configuration is authorized through M5.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- watchers
- contract_events
- watcher_failures
- environments

### 22. Cross-module interactions

- M1 shared queue
- M1 environment RPC/read
- M2 Registry/read

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [62 · M3 · monitor (`5266:44244`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44244)
- [Watcher · Escrow — Confirmations (`5852:73950`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5852-73950)
- [Watcher · Escrow — Advanced (`5852:205133`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5852-205133)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.1, §7.2, pp. 10, 11

### 25. Acceptance criteria

- Polling uses the M1 queue and configured 2-second cadence.
- An unconfirmed event is not indexed early.
- After an interruption, missed blocks are processed from the saved successful position.

### 26. Unresolved details

- Confirmation boundary arithmetic and finality interpretation.
- Start block and empty-block progress behavior.
- Atomicity of event writes and cursor advancement.
- RPC batch size, maximum catch-up range, concurrency/lease policy.

## M3.2.F02 — Decode, persist and deduplicate events

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.2.F02 — Decode, persist and deduplicate events

### 2. Purpose

Store verifiable raw and decoded event evidence with blockchain identity and release context.

### 3. User problem solved

Retries and reprocessing must not multiply the apparent activity or hide decoding problems.

### 4. Intended actor or role

Internal worker writes; project-authorized users read via M5 access checks.

### 5. Entry point

Internal log-processing stage; Events detail is its reader.

### 6. Preconditions

Relevant confirmed logs and the contract ABI are available.

### 7. Trigger

Polling retrieves a blockchain log.

### 8. Inputs

- Raw address/topics/data log
- Contract ABI
- Contract/network identity
- Block and transaction identity

### 9. Validation

- Decode using the configured contract ABI.
- Deduplicate using blockchain identifiers including network, transaction hash and log index.
- Incorrect ABI must surface as a decoding failure, not a clean empty event.

### 10. Business rules

- Persist contract, network, event name, tx hash, block number, block hash, log index, transaction index and timestamp.
- Retain decoded parameters and original raw log.
- The preliminary §11 event table is not the final field list; §7.1 behavior still applies.

### 11. Main execution flow

- Resolve the ABI associated with the monitored Registry contract.
- Decode the retrieved log.
- Check event blockchain identity to prevent duplicates.
- Persist decoded parameters plus raw evidence and the required block/transaction/contract metadata.
- Make valid indexed events available to Events, overview aggregations and rule evaluation.

### 12. Alternative flows

- A repeated log from retry or block reprocessing does not create another event record.
- Reorg-invalidated data follows M3.2.F03 rather than ordinary duplicate suppression.

### 13. Failure conditions

- Log cannot be decoded; database or processing failure.
- Precise duplicate conflict/reorg replacement semantics are unresolved.

### 14. Outputs

- Valid raw/decoded event record
- Reusable event identity

### 15. Data created or modified

Creates/deduplicates M3 event records with raw/decoded/block/transaction evidence; operational failures create failure records. Reads immutable ABI/Registry provenance.

### 16. UI behavior

- Event detail exposes raw and decoded views and identifying metadata.
- Do not represent a decode failure as a valid zero-activity result.

### 17. Backend responsibility

- Decode ABI data, persist required evidence and prevent duplicate records.

### 18. Required authorization

Internal worker writes; project-authorized users read via M5 access checks.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- contract_events
- watcher_subscriptions
- watchers
- registry_entries
- artifacts

### 22. Cross-module interactions

- M1 artifact ABI/read
- M2 Registry/read
- M3 alert evaluation/read

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [64 · M3 · decoded (`5266:44494`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44494)
- [Released · Decoded — ABI (`5861:51092`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5861-51092)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.1, §7.3, §11, pp. 10, 12, 22

### 25. Acceptance criteria

- Retrying the same network/transaction/log identity does not increase valid event count.
- Stored metadata includes block hash and transaction index even though the preliminary table omits their dedicated columns.
- A decode failure creates operational failure evidence.

### 26. Unresolved details

- Exact event identity constraint scope when watchers overlap.
- Reorg invalidation storage strategy.
- Additional logical fields versus physical schema.
- Raw-log serialization and decoded numeric display formats.

## M3.2.F03 — Reconcile chain reorganizations

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.2.F03 — Reconcile chain reorganizations

### 2. Purpose

Correct monitored history when previously processed blocks are replaced.

### 3. User problem solved

An event from a displaced block must not remain authoritative in monitoring totals or alerts.

### 4. Intended actor or role

Internal worker; incident/record views follow project access.

### 5. Entry point

Internal indexing/recovery process; operational incident is visible in Watcher Failures.

### 6. Preconditions

Previously indexed blocks/events exist.

### 7. Trigger

A blockchain reorganization replaces processed blocks.

### 8. Inputs

- Processed block identity
- Current chain block identity
- Affected logs/events
- Related statistics and alerts

### 9. Validation

- The source requires detecting affected records and reprocessing; the detection algorithm and comparison window are unresolved.

### 10. Business rules

- Identify affected records, reconcile invalidated events and reprocess the affected block range.
- Update related monitoring statistics and alerts where necessary.
- Reorg Detected is a supported failure type.

### 11. Main execution flow

- Detect replacement of previously processed blockchain blocks.
- Identify the invalidated monitored records.
- Reconcile those records and reprocess affected blocks.
- Update dependent statistics and affected alerts where necessary.
- Track recovery of the reorg incident separately from current watcher condition.

### 12. Alternative flows

- An unaffected event remains valid.
- A reorg may require alert correction without a user acknowledgement/resolution action.

### 13. Failure conditions

- Reorg detection/reconciliation itself can fail and require retry.
- No maximum supported reorg depth or deep-reorg handling is specified.

### 14. Outputs

- Reconciled event evidence
- Corrected statistics/affected alerts
- Reorg failure/recovery evidence

### 15. Data created or modified

Reconciles invalidated M3 event data and affected progress/statistics/alerts as necessary; writes operational failure/recovery evidence. Exact invalidation persistence is unresolved.

### 16. UI behavior

- Show Reorg Detected incident and recovery status.
- Do not claim immutable event validity across reorganizations.

### 17. Backend responsibility

- Detect chain changes, reconcile invalidated events, reprocess ranges and coordinate dependent aggregates/alerts.

### 18. Required authorization

Internal worker; incident/record views follow project access.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- contract_events
- watchers
- watcher_failures
- alerts

### 22. Cross-module interactions

- M1 queue
- M3 statistics
- M3 alert evaluation/reconciliation

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [76 · M3 · watcherFailures (`5266:45989`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-45989)
- [62 · M3 · monitor (`5266:44244`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44244)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.1, §7.4, pp. 10, 12

### 25. Acceptance criteria

- A replaced indexed block triggers reconciliation and affected-range reprocessing.
- Invalidated events do not remain counted as valid 24-hour events.
- Related alerts are updated where necessary without treating recovery as user resolution.

### 26. Unresolved details

- Reorg detection mechanism/depth.
- Invalidation versus deletion/retention strategy.
- How already-notified alerts and occurrence counts are corrected.
- Atomicity across cursor, events, statistics and alert evidence.

## M3.2.F04 — Retry temporary failures and catch up missed blocks

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.2.F04 — Retry temporary failures and catch up missed blocks

### 2. Purpose

Restore indexing after temporary operational failure without losing progress.

### 3. User problem solved

An RPC outage or worker interruption must not require abandoning the watcher or creating duplicate events.

### 4. Intended actor or role

Internal worker; manual settings actions require PM/Developer.

### 5. Entry point

Internal queue retry and watcher recovery.

### 6. Preconditions

Watcher has persisted target, subscriptions and last successful position.

### 7. Trigger

Temporary failure occurs or a failed connection becomes available again.

### 8. Inputs

- Failure classification
- Saved successful block
- RPC configuration including alternatives when configured

### 9. Validation

- Retryability and backoff configuration are unspecified.
- Non-retryable configuration issues may require manual intervention.

### 10. Business rules

- Retry temporary failures automatically with appropriate backoff.
- After recovery, process missed blocks/events where necessary.
- Configured alternative RPC endpoints may be used.
- M1 queue supplies retries, leases and unique job keys.

### 11. Main execution flow

- Record the operational failure.
- Use an automatic retry/backoff path when retryable.
- Optionally use an alternative endpoint if configured.
- Restore log retrieval and process missed blocks using persisted progress.
- Mark the individual failure Recovered only after successful recovery/reconciliation.

### 12. Alternative flows

- A non-retryable configuration error remains unresolved pending intervention.
- A failure may recover automatically while an activity alert still requires investigation.

### 13. Failure conditions

- Exhausted retry policy is not defined.
- Database write failure must not lead to an invented successful cursor advance.

### 14. Outputs

- Recovered or still-unresolved incident
- Caught-up event records

### 15. Data created or modified

Updates M3 watcher progress and incident recovery state; creates missed event records after recovery. Does not resolve activity alerts merely because the watcher recovered.

### 16. UI behavior

- Represent Error/Retrying/Recovered incident status separately from watcher status.
- Surface current progress after recovery.

### 17. Backend responsibility

- Classify temporary failures, retry safely through queue, resume progress and retain incident evidence.

### 18. Required authorization

Internal worker; manual settings actions require PM/Developer.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- watchers
- watcher_failures
- contract_events

### 22. Cross-module interactions

- M1 queue/retry/lease
- M1 environment RPC
- M3 failure records

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [76 · M3 · watcherFailures (`5266:45989`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-45989)
- [Watcher Failure — Escrow — Log Decode Failed (`5869:13365`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5869-13365)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.1, §7.4, pp. 10, 12

### 25. Acceptance criteria

- A temporary RPC outage retries automatically and later processes missed blocks.
- Worker restart/lease recovery does not duplicate events.
- Recovering a watcher does not auto-resolve an activity alert.

### 26. Unresolved details

- Backoff/retry count and endpoint failover policy.
- RPC alternative field schema and source.
- Manual recovery operations for non-retryable faults.

