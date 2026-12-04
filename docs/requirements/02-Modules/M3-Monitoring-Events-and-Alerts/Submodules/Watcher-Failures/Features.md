# M3.5 — Watcher failure incidents

[Module index](../../README.md)

Keep a specific operational incident and its recovery history distinct from the current watcher condition and activity alerts.

## Boundaries and ownership

M3 owns this business capability. It is a logical capability inside the shared backend/worker architecture, not an independently confirmed deployed service. Data responsibilities: watcher_failures. Dependencies: M3.2 indexing/recovery; M3.1 watcher state. Primary workflow: FLOW-M3-005.

## M3.5.F01 — Record operational failure types and recovery status

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.5.F01 — Record operational failure types and recovery status

### 2. Purpose

Retain individual monitoring incidents independently of current watcher status.

### 3. User problem solved

A currently Active watcher may still have a past failure worth investigating.

### 4. Intended actor or role

Internal workers write; authorized project users read.

### 5. Entry point

Internal indexing/recovery failure reporting; Watcher Failures UI.

### 6. Preconditions

An operation is associated with a watcher.

### 7. Trigger

A supported monitoring failure occurs or a recovery attempt changes its state.

### 8. Inputs

- Watcher
- Failure type
- Failure detail
- Last-seen timestamp
- Recovery result

### 9. Validation

- Classify the incident using the specified supported types.
- Exact grouping/deduplication of recurring incidents is undefined.

### 10. Business rules

- Types: Log Decode Failed; RPC Timeout; Reorg Detected; Rate Limit Exceeded; RPC Connection Failed; Database or Processing Failure.
- Failure states: Error (unresolved), Retrying (recovery attempt), Recovered (operation recovered/data reconciled).
- Watcher current status and failure-record status are separate models.

### 11. Main execution flow

- Associate the failed operation with its watcher.
- Record type, detail and last-seen evidence.
- Represent an unresolved failure as Error.
- Represent an active recovery attempt as Retrying.
- After successful operation recovery/data reconciliation, represent the incident as Recovered.

### 12. Alternative flows

- Non-retryable issues may remain Error until configuration intervention.
- Past Recovered records need not disappear when watcher is Active.

### 13. Failure conditions

- Failure-record persistence itself may fail; durable fallback unspecified.
- Exhaustion/repeated recurrence transition policy undefined.

### 14. Outputs

- Operational failure incident and recovery evidence

### 15. Data created or modified

Creates/updates M3 watcher_failure type/status/last-seen/details. Watcher condition and alert lifecycle remain separate.

### 16. UI behavior

- Label failure status independently from watcher status.
- Recovered refers to an incident, not an activity alert or contract security.

### 17. Backend responsibility

- Record failure incidents and update their recovery status consistently with indexing results.

### 18. Required authorization

Internal workers write; authorized project users read.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- watcher_failures
- watchers

### 22. Cross-module interactions

- M3 indexing/recovery
- M1 queue

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [76 · M3 · watcherFailures (`5266:45989`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-45989)
- [Watcher Failure — Escrow — Log Decode Failed (`5869:13365`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5869-13365)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.4, pp. 12, 13

### 25. Acceptance criteria

- All six supported failure types can be distinguished.
- Error, Retrying and Recovered preserve specified meanings.
- An incident can be Recovered without overwriting the watcher’s independent state or an alert’s status.

### 26. Unresolved details

- Failure recurrence/grouping key and retention.
- When an incident returns from Retrying to Error.
- Failure details schema, actor attribution and history persistence.

## M3.5.F02 — Inspect complete failure history

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.5.F02 — Inspect complete failure history

### 2. Purpose

Make monitoring incidents and recovery outcomes reviewable by contract and time.

### 3. User problem solved

Users need evidence of an outage beyond an aggregate recent-failure count.

### 4. Intended actor or role

Project-authorized read access.

### 5. Entry point

Monitoring Recent failures › View All; Watcher Failures history › View.

### 6. Preconditions

Project access; failure records may be empty.

### 7. Trigger

Open failure history or inspect a failure.

### 8. Inputs

- Failure records
- Associated watcher/Registry contract

### 9. Validation

- Last seen is explicitly displayed in UTC.
- Search, filtering, sorting and pagination are not specified for this table.

### 10. Business rules

- History columns are contract, failure type, failure status, last seen timestamp (UTC), View.
- Complete failure history is reachable from overview.

### 11. Main execution flow

- Authorize project history access.
- Resolve failures to monitored contracts.
- Display required columns and UTC timestamps.
- Provide View to inspect the incident; exact detail content is undefined beyond failure record evidence.

### 12. Alternative flows

- No incidents is a valid empty result; design needs verification.

### 13. Failure conditions

- History read failure or broken target reference.

### 14. Outputs

- Failure-history dataset
- Incident view capability

### 15. Data created or modified

Read-only failure/contract history inspection. No domain mutation.

### 16. UI behavior

- Show complete history independently of recent overview limit.
- Keep UTC explicit for last seen.

### 17. Backend responsibility

- Supply authorized failure history with contract linkage.

### 18. Required authorization

Project-authorized read access.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- watcher_failures
- watchers
- registry_entries

### 22. Cross-module interactions

- M2 Registry/read
- M3 failure records/read

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [76 · M3 · watcherFailures (`5266:45989`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-45989)
- [Watcher Failure — Escrow — Log Decode Failed (`5869:13365`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5869-13365)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.4, pp. 12

### 25. Acceptance criteria

- History includes all specified columns.
- View resolves the selected failure.
- Last-seen timestamps are identified as UTC.

### 26. Unresolved details

- Failure detail fields beyond preliminary details column.
- Sort/filter/pagination and history retention.

