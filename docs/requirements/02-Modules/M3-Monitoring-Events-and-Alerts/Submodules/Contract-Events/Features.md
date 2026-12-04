# M3.4 — Contract events

[Module index](../../README.md)

Find, export and explain indexed events with raw/decoded evidence and release provenance.

## Boundaries and ownership

M3 owns this business capability. It is a logical capability inside the shared backend/worker architecture, not an independently confirmed deployed service. Data responsibilities: contract_events read capability; event storage owned by M3.2. Dependencies: M2 Registry for release context; M1 artifacts for ABI. Primary workflow: FLOW-M3-004.

## M3.4.F01 — Search, filter, freeze display and export events

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.4.F01 — Search, filter, freeze display and export events

### 2. Purpose

Help users find and export indexed contract events without stopping background monitoring.

### 3. User problem solved

An investigation needs a stable visible list while ingestion continues.

### 4. Intended actor or role

Project-authorized view/export; no separate export role is specified.

### 5. Entry point

Contract Events search, filters, Live toggle and Export CSV.

### 6. Preconditions

Authorized project event records exist or an empty result is returned.

### 7. Trigger

Search/filter change, Live toggle or Export CSV.

### 8. Inputs

- Search event name or transaction hash
- Contract, event type, network, date-range filters
- Selected or filtered event records
- Live display preference

### 9. Validation

- Exact date-range, matching and export-selection precedence are undefined.
- DERIVED: export must obey the same project access as the event view.

### 10. Business rules

- Search by event name or transaction hash.
- Filter by contract, event type, network and date range.
- Live controls automatic display updates only; it does not stop the watcher.
- CSV export supports selected or filtered records.

### 11. Main execution flow

- Fetch the authorized indexed-event dataset.
- Apply requested search/filter scope.
- Render automatic updates while Live is enabled.
- When Live is disabled, stop automatic list updates while background indexing continues.
- Export the requested selected/filtered records as CSV.

### 12. Alternative flows

- Search may return no matches.
- A frozen display may be stale while newly indexed events continue to exist in the backend.

### 13. Failure conditions

- Event query/export failure; exact error/loading UI unspecified.
- CSV schema, quoting, limits and sensitive-field treatment not finalized.

### 14. Outputs

- Filtered event list
- Live display preference
- CSV export

### 15. Data created or modified

Reads event data and produces a CSV file on export. Live changes display preference only; it does not mutate watcher/background state. Preference persistence is undefined.

### 16. UI behavior

- Keep Live and watcher monitoring controls separate.
- Do not invent row selection/pagination details beyond specified selected/filtered export.

### 17. Backend responsibility

- Query/export authorized event data; keep background watcher independent of UI state.

### 18. Required authorization

Project-authorized view/export; no separate export role is specified.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- contract_events
- watchers

### 22. Cross-module interactions

- M5 access checks
- M3 indexed-event read/export

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [63 · M3 · events (`5266:44437`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44437)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.3, pp. 11, 12

### 25. Acceptance criteria

- Search and all four filters work against indexed events.
- After Live is disabled, new backend events can still be indexed.
- CSV contains the selected/filtered records within authorized scope.

### 26. Unresolved details

- Search matching semantics and default ordering.
- Pagination/page size and selection model.
- CSV columns, selected-versus-filtered precedence and limits.
- Live update transport and resume refresh behavior.

## M3.4.F02 — Inspect event evidence and release context

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.4.F02 — Inspect event evidence and release context

### 2. Purpose

Explain an indexed event using blockchain identity, decoded parameters, raw log, ABI and Registry provenance.

### 3. User problem solved

A decoded label alone is insufficient to trace an event to its deployed code and original chain record.

### 4. Intended actor or role

Project-authorized read access.

### 5. Entry point

Contract Events event-detail view.

### 6. Preconditions

An indexed event is accessible within the project.

### 7. Trigger

Select/inspect an event; exact row click prototype is separate evidence.

### 8. Inputs

- Event record
- Original raw log
- Decoding ABI
- Registry contract version/deployment/release context

### 9. Validation

- Detailed event identity must refer to the selected record.
- Exact tab labels/navigation and explorer-link behavior need observed evidence.

### 10. Business rules

- Overview: contract name/address, network, event name, tx hash, block number/hash/timestamp, log index and transaction index.
- Decoded data is human-readable contract-specific parameters.
- Raw log includes address, topics and encoded data.
- ABI shows the ABI used for decoding.
- Release context is obtained from Contract Registry.

### 11. Main execution flow

- Authorize selected event and target Registry contract.
- Load complete event overview.
- Expose decoded parameters and raw log evidence.
- Show the relevant decoding ABI.
- Resolve contract version, deployment and release provenance from M2 Registry.

### 12. Alternative flows

- Different events expose different parameter names/types; Escrow examples are not universal fixed columns.
- Unavailable provenance is an error/unknown to identify, not permission to invent a version.

### 13. Failure conditions

- Missing ABI or Registry reference; exact UI fallback undefined.
- Reorg-invalidated record representation unresolved.

### 14. Outputs

- Inspectable event evidence with release trace

### 15. Data created or modified

Read-only event/ABI/Registry/deployment evidence inspection. No record mutation.

### 16. UI behavior

- Support all specified event evidence groups.
- Do not invent a transaction-detail endpoint or clickable row unless verified.

### 17. Backend responsibility

- Join/resolve event metadata and M2/M1 provenance while preserving project isolation.

### 18. Required authorization

Project-authorized read access.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- contract_events
- registry_entries
- deployments
- artifacts

### 22. Cross-module interactions

- M2 Registry/release context/read
- M1 artifact ABI/read

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [64 · M3 · decoded (`5266:44494`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44494)
- [Released · Decoded — ABI (`5861:51092`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5861-51092)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.3, pp. 12

### 25. Acceptance criteria

- Event detail contains every required identity field.
- Raw log and decoding ABI correspond to the displayed decoded event.
- Release context traces to the event’s Registry contract version and deployment.

### 26. Unresolved details

- Precise release-context identifier contract.
- Missing/invalidated evidence presentation.
- Numeric/unit formatting for decoded values.

