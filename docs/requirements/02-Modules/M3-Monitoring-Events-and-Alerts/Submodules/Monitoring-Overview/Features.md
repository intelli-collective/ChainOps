# M3.3 — Monitoring overview

[Module index](../../README.md)

Explain contract activity and monitoring operations with metrics whose definitions are independent of contract security.

## Boundaries and ownership

M3 owns this business capability. It is a logical capability inside the shared backend/worker architecture, not an independently confirmed deployed service. Data responsibilities: Read models over watchers, contract_events and watcher_failures; no new confirmed table. Dependencies: M3 indexing; M1 environment/network configuration; M5 dashboard and release report consumers. Primary workflow: FLOW-M3-003.

## M3.3.F01 — Show watcher health, valid-event count and indexing progress

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.3.F01 — Show watcher health, valid-event count and indexing progress

### 2. Purpose

Present defined operational metrics for the selected network while retaining each watcher’s own progress.

### 3. User problem solved

A single latest block value can hide a lagging watcher unless the underlying per-watcher position is retained.

### 4. Intended actor or role

Project-authorized read access, including the §3 viewing matrix; do not grant unrelated project data.

### 5. Entry point

Monitoring Overview cards and network selector.

### 6. Preconditions

The viewer has project access; zero watchers is a supported condition.

### 7. Trigger

Open or update Monitoring Overview or select a network.

### 8. Inputs

- Watchers and their status/progress
- Valid indexed events in past 24 hours
- Expected confirmed height
- Current/last-known chain height

### 9. Validation

- The source defines the lag as expected confirmed height minus last successful block; confirmation arithmetic and accepted-delay threshold remain unresolved.

### 10. Business rules

- Healthy count is healthy watchers out of total configured watchers.
- No watchers displays No watchers configured.
- Events indexed counts valid successfully indexed events during past 24 hours.
- Latest indexed block is shown for selected network; individual watcher progress remains separate.
- If current chain height is unavailable, lag is unavailable or explicitly based on last-known value.

### 11. Main execution flow

- Authorize project data.
- Restrict monitoring information to selected network.
- Count healthy and total watchers using operational definition.
- Count valid indexed events in the rolling 24-hour period.
- Show indexed position, progress and lag without erasing per-watcher positions.
- Present Synced only within accepted indexing delay.

### 12. Alternative flows

- No watchers → No watchers configured.
- Height unavailable → unavailable/last-known lag, not a falsely fresh zero.

### 13. Failure conditions

- Database/RPC retrieval failure; exact read-error component unspecified.
- Cross-watcher aggregation of last indexed block is not precisely defined.

### 14. Outputs

- Operational health/progress metrics

### 15. Data created or modified

Read-only monitoring metrics. No new confirmed entity/table or domain mutation is implied.

### 16. UI behavior

- Display the specified cards and stale/unavailable distinction.
- Example values 2 of 3, 248 and Sepolia are illustrative data, not required runtime values.

### 17. Backend responsibility

- Aggregate defined metrics with project/network scope and preserve individual progress.

### 18. Required authorization

Project-authorized read access, including the §3 viewing matrix; do not grant unrelated project data.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- watchers
- contract_events
- watcher_failures

### 22. Cross-module interactions

- M1 environment/network/read
- M5 dashboard/read
- M5 release report/read

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [62 · M3 · monitor (`5266:44244`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44244)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.2, pp. 11

### 25. Acceptance criteria

- An empty watcher set shows No watchers configured.
- 24-hour count excludes invalidated events.
- A lagging watcher is not hidden by another watcher’s newer indexed block.
- Unknown height does not display an unqualified Synced value.

### 26. Unresolved details

- Accepted indexing-delay threshold and units.
- Network-level latest indexed block/progress aggregation.
- 24-hour boundary/timezone and event-time versus indexing-time choice.
- Freshness markers for last-known height.

## M3.3.F02 — Explore event throughput, monitored contracts and recent failures

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.3.F02 — Explore event throughput, monitored contracts and recent failures

### 2. Purpose

Provide operational drill-in context alongside aggregate monitoring metrics.

### 3. User problem solved

Users need to locate an affected contract or failure rather than only see an aggregate number.

### 4. Intended actor or role

Project-authorized reading; Configure requires PM/Developer.

### 5. Entry point

Monitoring Overview chart, network selector, monitored-contracts table and Recent failures.

### 6. Preconditions

Project monitoring read access.

### 7. Trigger

Open overview, select network, configure a contract or view complete failure history.

### 8. Inputs

- Valid indexed events
- Watcher/contract/network metadata
- Recent watcher failure incidents

### 9. Validation

- Chart is indexed events per hour in past 24 hours grouped by event type.
- Unspecified chart drilling, sort order or page size must not be inferred.

### 10. Business rules

- Monitored contracts columns: contract name, subscribed events, address, network, last indexed block, watcher status, Configure.
- Recent failures include recovery status and View All history access.
- Network selector changes monitoring information scope.

### 11. Main execution flow

- Read project/network monitoring data.
- Aggregate event throughput hourly by event type over past 24 hours.
- Display monitored contracts and their watcher information.
- Provide Configure and View All actions as the specified capabilities.

### 12. Alternative flows

- No activity is a valid data condition; exact chart empty-state design is undefined.
- No recent failures is distinct from inaccessible failure data.

### 13. Failure conditions

- Missing height, event-data fetch failure or unavailable configuration target.

### 14. Outputs

- Throughput chart
- Monitored contracts read model
- Recent failure list

### 15. Data created or modified

Read-only chart/table/failure summary. Configure navigation itself does not mutate records.

### 16. UI behavior

- Chart X axis: hourly buckets over past 24 hours; Y axis: number indexed; series: event type.
- No confirmed click-to-filter chart behavior.
- Configure and View All intended destinations require prototype verification.

### 17. Backend responsibility

- Supply scoped chart/table data and failure recovery state.

### 18. Required authorization

Project-authorized reading; Configure requires PM/Developer.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- contract_events
- watchers
- watcher_subscriptions
- watcher_failures
- registry_entries

### 22. Cross-module interactions

- M2 Registry/read
- M3 failure history/read

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [62 · M3 · monitor (`5266:44244`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44244)
- [65 · M3 · watchers (`5266:44568`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44568)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.2, pp. 11

### 25. Acceptance criteria

- Overview presents specified columns and hourly event series.
- Changing network scopes displayed monitoring information.
- View All exposes complete failure history capability.

### 26. Unresolved details

- Hourly bucket boundaries/timezone, missing bucket representation and chart refresh transport.
- Exact table sorting/search/pagination.
- Recent failure count/order.

