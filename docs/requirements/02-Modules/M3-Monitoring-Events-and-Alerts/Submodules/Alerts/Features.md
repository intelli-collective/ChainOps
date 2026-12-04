# M3.7 — Alert evaluation and handling

[Module index](../../README.md)

Raise, group and investigate activity alerts while delegating notification delivery and audit storage to shared services.

## Boundaries and ownership

M3 owns this business capability. It is a logical capability inside the shared backend/worker architecture, not an independently confirmed deployed service. Data responsibilities: alerts; alert_notes; alert status-history storage unresolved. Dependencies: M3 event and transaction evidence; M1 queue; M5 recipients, notifications and audit. Primary workflow: FLOW-M3-007.

## M3.7.F01 — Evaluate enabled rules, create and group alerts

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.7.F01 — Evaluate enabled rules, create and group alerts

### 2. Purpose

Turn satisfied activity conditions into traceable alerts without redundant duplicates.

### 3. User problem solved

Repeated polling must not flood the inbox with equivalent alerts for the same occurrence.

### 4. Intended actor or role

Internal queue worker under authorized project/rule scope.

### 5. Entry point

Internal background alert-evaluation job.

### 6. Preconditions

Enabled valid rules and indexed events/collected transaction evidence exist.

### 7. Trigger

An alert-evaluation job processes enabled rules.

### 8. Inputs

- Enabled rule configuration
- Indexed valid events
- Collected transaction data
- Evaluation window
- Alert grouping policy

### 9. Validation

- Only enabled rules participate.
- Grouping policy and evaluation semantics are unresolved; do not invent a key/window algorithm.

### 10. Business rules

- A matching condition creates severity, reason, source rule, affected contract/target, occurrence count and trigger timestamp.
- Repeated evaluation must avoid unnecessary duplicates.
- Related occurrences may group into an existing alert according to window/grouping policy.
- Alert generation publishes a notification event to M5.

### 11. Main execution flow

- Schedule evaluation using M1 shared queue.
- Evaluate enabled rules against the required evidence dataset.
- When a condition is satisfied, create or group the occurrence according to the agreed policy.
- Retain source rule, affected target, severity/reason, occurrence count and timing.
- Create the newly generated alert in Open and publish the M5 notification event.

### 12. Alternative flows

- Unsatisfied condition creates no required alert.
- Related repeat occurrence may update an existing alert; notification behavior on grouped updates is unresolved.
- Reorg reconciliation may require alert/evidence correction.

### 13. Failure conditions

- Missing transaction evidence or indexing lag can affect correctness; behavior must be decided.
- Concurrent evaluations may race unless idempotency is defined.

### 14. Outputs

- Alert or grouped occurrence update
- Notification event

### 15. Data created or modified

Creates/updates M3 alerts and occurrence evidence under agreed grouping; reads rules/events/transaction evidence; publishes a notification event for M5 to create its own notification records.

### 16. UI behavior

- Alert display distinguishes occurrence count and last-triggered time from acknowledgement/resolution state.

### 17. Backend responsibility

- Evaluate conditions asynchronously, prevent duplicates/group appropriately and hand notification generation to M5.

### 18. Required authorization

Internal queue worker under authorized project/rule scope.

### 19. Notifications

SPEC-CONFIRMED: Alert triggered → M5; rule-named members, default project PMs/Developers (§10.4 p20).

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- alert_rules
- alerts
- contract_events

### 22. Cross-module interactions

- M1 shared queue
- M3 event/transaction evidence
- M5 notification events

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [70 · M3 · alerts (`5266:44816`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44816)
- [73 · M3 · alert (`5266:45010`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-45010)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.6, pp. 14, 15

### 25. Acceptance criteria

- A satisfied enabled rule produces the specified alert evidence.
- Repeated evaluation of the same occurrence does not create unnecessary duplicate alerts.
- New alert notification event is published to M5.

### 26. Unresolved details

- Grouping/deduplication key and window boundaries.
- Evaluation cadence, watermarks, lag and late-data semantics.
- Atomicity of alert creation and notification publication.
- Behavior on rule edits or recurrent condition after resolution.

## M3.7.F02 — Search and filter the alert inbox

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.7.F02 — Search and filter the alert inbox

### 2. Purpose

Provide a scoped operational inbox for generated activity alerts.

### 3. User problem solved

Users need to distinguish alerts requiring attention from investigated or resolved records.

### 4. Intended actor or role

Project-authorized read access; management requires PM/Developer.

### 5. Entry point

Alerts inbox tabs, search and filters.

### 6. Preconditions

Authorized project access.

### 7. Trigger

Open inbox, change tab/search/filter.

### 8. Inputs

- Tabs: All, Open, Acknowledged, Resolved
- Search query
- Severity, rule type, contract, status and time-range filters

### 9. Validation

- Search fields/matching, time boundaries and default sort are unspecified.

### 10. Business rules

- Table fields: severity, alert name, source, contract/target, occurrences, last triggered and current status.
- Reopened is a return to Open behavior, not a fifth required inbox tab.

### 11. Main execution flow

- Load authorized alerts.
- Apply tab/status and requested filter/search criteria.
- Show required columns with current alert state and occurrence evidence.
- Allow inspection through the defined alert-management capability; exact prototype row behavior is separate.

### 12. Alternative flows

- No matching alerts is a valid empty state.
- Grouped alerts show accumulated occurrences rather than an invented row per poll.

### 13. Failure conditions

- Inbox retrieval failure; loading/error components unresolved.

### 14. Outputs

- Filtered alert list

### 15. Data created or modified

Read-only alerts/rule/Registry inbox projection. No mutation from filtering/tab changes.

### 16. UI behavior

- Tabs and filters have the required labels/meaning.
- No specified pagination or export capability should be assumed.

### 17. Backend responsibility

- Query scoped alerts and their source/target read models.

### 18. Required authorization

Project-authorized read access; management requires PM/Developer.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- alerts
- alert_rules
- registry_entries

### 22. Cross-module interactions

- M2 Registry/read
- M3 alerts/read

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [70 · M3 · alerts (`5266:44816`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44816)
- [ChainOps / Alerts status filters (`5993:738`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5993-738)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.6, pp. 14

### 25. Acceptance criteria

- All four tabs exist.
- All five filter dimensions and search are supported.
- The required columns are provided from alert/rule/Registry data.

### 26. Unresolved details

- Search target fields, sorting, pagination and page size.
- Time-range basis: first trigger versus last trigger.
- Selected network scope and detail navigation.

## M3.7.F03 — Acknowledge, resolve, reopen and investigate alerts

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.7.F03 — Acknowledge, resolve, reopen and investigate alerts

### 2. Purpose

Record human handling of an activity alert with notes, history and linked evidence.

### 3. User problem solved

Acknowledgement communicates awareness without pretending the underlying condition is fixed.

### 4. Intended actor or role

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 5. Entry point

Alert detail actions and investigation/history views.

### 6. Preconditions

An accessible alert exists; actor is authorized to manage alerts.

### 7. Trigger

Acknowledge, resolve, reopen, add note or inspect status/evidence history.

### 8. Inputs

- Alert
- Requested management action
- Investigation note
- Associated event/transaction records

### 9. Validation

- Backend checks authorization.
- Exact note requirements, transition guards and reopen policy remain undefined.

### 10. Business rules

- Open is newly generated and requires attention.
- Acknowledged means reviewed/aware; it does not resolve the underlying condition.
- Resolved means authorized user marked handled after review/addressing issue.
- Reopened returns previously resolved alert to Open when investigation/recurrence requires it under alert policy.
- Watcher recovery and alert resolution are independent.

### 11. Main execution flow

- Load alert with source rule, target and associated evidence.
- Authorize requested operation.
- Apply acknowledge/resolve/reopen according to the specified semantics and agreed policy.
- Retain investigation notes and status history.
- Record acknowledged/resolved audit events through M5.

### 12. Alternative flows

- A watcher may recover automatically while an alert remains Open/Acknowledged.
- A previously resolved alert can return to Open; whether recurrence auto-reopens is policy-dependent.

### 13. Failure conditions

- Unauthorized mutation is refused by authoritative backend.
- Concurrent changes/invalid transition handling is unspecified.

### 14. Outputs

- Updated alert state
- Investigation note
- Reviewable status history
- Shared audit evidence for acknowledge/resolve

### 15. Data created or modified

Updates M3 alert handling status, creates M3 alert_notes and retains reviewable status-history/evidence associations (exact schema unresolved). Calls shared M5 audit for acknowledge/resolve.

### 16. UI behavior

- Expose acknowledge, resolve, reopen, notes, history and associated event/transaction records.
- Do not merge failure-recovery badges with alert state.

### 17. Backend responsibility

- Authorize and persist management operations/history/notes; delegate audit storage to M5.

### 18. Required authorization

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

SPEC-CONFIRMED: alert acknowledged/resolved → M5 recordAudit (§10.3 p19). Reopen/note audit policy UNRESOLVED.

### 21. Related entities

- alerts
- alert_notes
- contract_events
- alert_rules

### 22. Cross-module interactions

- M5 roles
- M5 recordAudit
- M3 event/transaction evidence

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [73 · M3 · alert (`5266:45010`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-45010)
- [74 · M3 · ack (`5266:45092`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-45092)
- [75 · M3 · resolved (`5266:45174`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-45174)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.6, §10.3, §11, pp. 14, 15, 19, 22

### 25. Acceptance criteria

- Acknowledgement never implies condition resolution.
- Resolve/reopen preserve defined meanings.
- Notes and status history are reviewable.
- Acknowledged/resolved audit events use shared service.
- Failure recovery does not force alert resolution.

### 26. Unresolved details

- Complete allowed transition/guard graph and direct Open→Resolved allowance.
- Reopen authorization row is not explicit in §3, although §7.6 authorizes it generally.
- Recurrence policy and automatic versus manual reopen.
- Status history persistence is not represented in preliminary §11 columns.
- Audit for reopen/notes not explicitly listed.

## M3.7.F04 — Publish alert notifications and monitoring evidence to shared services

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.7.F04 — Publish alert notifications and monitoring evidence to shared services

### 2. Purpose

Keep alert detection, recipient resolution, delivery and audit records under their authoritative owners.

### 3. User problem solved

An alert is the incident; a notification is a user delivery/read-state record, and neither is the audit log.

### 4. Intended actor or role

Internal module calls; M5 enforces recipient/read scope and role checks.

### 5. Entry point

Internal alert-generated event and shared read/audit contracts.

### 6. Preconditions

An alert has been generated; role/recipient scope is known or resolvable.

### 7. Trigger

Alert generation, audit-relevant M3 operation, or M5 dashboard/report data request.

### 8. Inputs

- Alert notification event
- Rule-named recipients or default PMs/Developers
- Audit actor/action/resource/project/details
- Monitoring health/read data

### 9. Validation

- Exact event/function payloads are explicitly open in §12.
- DERIVED: never send another organization/project’s data through shared recipients/read models.

### 10. Business rules

- M3 publishes alert-generated event to M5.
- M5 decides recipients and stores read/unread; M3 does not own notification table.
- M3 audit events use recordAudit; no M3 audit table.
- Dashboard/report consume authorized module data and monitoring health.
- Email is future support.

### 11. Main execution flow

- M3 creates/updates its domain evidence.
- For generated alerts, publish notification event to M5.
- M5 resolves rule recipients/default PMs+Developers and delivers in-app through shared queue.
- For listed M3 audit actions call recordAudit.
- Provide authorized monitoring information to platform dashboard/release report and M2 contract page.

### 12. Alternative flows

- A notification delivery retry does not require a new alert.
- Grouped alert update notification policy is undefined.

### 13. Failure conditions

- Notification handoff/delivery failure; retry/idempotency payload needs agreement.
- Audit write failure semantics unspecified.

### 14. Outputs

- Shared notification request
- Shared audit event
- Monitoring read evidence

### 15. Data created or modified

Publishes domain notification events and calls shared audit. M5 owns/writes notifications and audit_events; M3 supplies monitoring read data without taking ownership of those tables.

### 16. UI behavior

- Platform bell/inbox belongs to M5; M3 inbox remains alert investigation.
- Contract page/report health refers to monitoring operations.

### 17. Backend responsibility

- Publish domain events and shared audit/read contracts without taking ownership of M5 persistence.

### 18. Required authorization

Internal module calls; M5 enforces recipient/read scope and role checks.

### 19. Notifications

Alert triggered only is the explicit M3 notification event. Email is future scope.

### 20. Audit implications

Use M5 recordAudit(actor, action, resource, project, details) for §10.3 M3 events.

### 21. Related entities

- alerts
- alert_rules
- notifications (M5)
- audit_events (M5)
- watchers

### 22. Cross-module interactions

- M5 notification events
- M5 recordAudit
- M5 dashboard/report/read
- M2 contract page/read

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [70 · M3 · alerts (`5266:44816`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44816)
- [73 · M3 · alert (`5266:45010`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-45010)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.6, §9.6, §9.7, §9.8, §9.9, §10.2, §10.3, §10.4, pp. 14, 18, 19, 20

### 25. Acceptance criteria

- Generated alert reaches rule-named/default recipients through M5.
- M3 creates no duplicate private audit/notification store.
- Report/contract-page health can reference watcher evidence without labeling contract secure.

### 26. Unresolved details

- Exact payloads/correlation/idempotency keys.
- Failure atomicity and retry policy for audit/notification handoffs.
- Notification frequency for grouped/reopened alerts.

