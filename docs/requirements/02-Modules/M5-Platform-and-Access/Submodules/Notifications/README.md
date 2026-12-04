# M5.7 — In-app notifications

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. Infrastructure/storage failure cases are DERIVED engineering implications unless the source names them; exact error messages and recovery contracts remain UNRESOLVED. Ordered backend steps restate required behavior and do not finalize transport/schema. No implementation code was inspected. Figma is design evidence only.

Turn module events into recipient-specific inbox records.

## Functional boundary and dependencies

This capability remains under M5 ownership. Owned records: notifications. Inputs and module dependencies are specified per feature; consumers use shared authorized contracts rather than duplicating persistence.

## Features

- M5.7.F01 — Route module events to in-app notifications: PARTIALLY DEFINED
- M5.7.F02 — Notification bell, popup and inbox: PARTIALLY DEFINED

## M5.7.F01 — Route module events to in-app notifications

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.7.F01 — Route module events to in-app notifications |
| 2. Purpose | Deliver each specified domain event to its defined recipients. |
| 3. User problem solved | People responsible for failed runs, approvals, deployments or alerts need the right event in their inbox. |
| 4. Intended actor / role | Modules1–4 event producers; M5 notification worker |
| 5. Entry point | Internal module notification event |
| 6. Preconditions | Source event and resource context available |
| 7. Trigger | Specified event is published |
| 8. Inputs | Event type; resource/project; actor/author/deployer as applicable; rule recipients as applicable |
| 9. Validation | Resolve recipients from §10.4; retain organization/project scope; exact payload schemas open |
| 10. Business rules | M5 decides recipients; stores per-recipient read/unread state; email later; notification jobs use M1 PostgreSQL queue |
| 11. Main execution flow | Receive source event; determine recipients; schedule/process background notification job; persist recipient-specific notification and resource link |
| 12. Alternative flows | Rule defines named members; otherwise alert defaults PMs and Developers |
| 13. Failure conditions | Malformed event; missing/removed recipient; inaccessible/deleted resource; worker crash |
| 14. Outputs | In-app notifications |
| 15. Data created / modified | notifications |
| 16. UI behavior | Bell unread indicator and inbox consume records; producer does not own inbox; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Implement event ingestion/routing/storage using shared queue; exact idempotency keys unresolved |
| 18. Required authorization | Internal event-source authorization undefined; recipients must remain within allowed organization/project scope |
| 19. Notifications | Run failed→pusher/starter; low balance→PMs; waiting approval→PMs; approved/rejected→author; deployment confirmed/failed→deployer+PMs; alert→rule members/default PMs+Developers |
| 20. Audit implications | Notification delivery audit not listed |
| 21. Related entities | notifications |
| 22. Cross-module interactions | All modules publish; M1 queue delivers; M5 owns recipients/read state |
| 23. Related Figma frames/components | No dedicated UI frame: internal service; downstream read UI is mapped separately.; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §5.7, §9.7, §10.2, §10.4, §11; PDF pp. 8, 18, 19, 20; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Each six event categories reaches specified recipients.; A deployment actor who is also PM is not unnecessarily duplicated (PROPOSED distinct-recipient acceptance).; Alert default recipients are PMs/Developers.; Failure retries use shared queue; recipient isolation is preserved. |
| 26. Unresolved details | Exact payloads, producer trust, duplicate suppression and recipient deduplication policy, retry/dead-letter behavior, resource access on delivery versus click. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-016`. Required capability contracts: `IF-M5-017`.

## M5.7.F02 — Notification bell, popup and inbox

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.7.F02 — Notification bell, popup and inbox |
| 2. Purpose | Expose unread notifications and authorized resource links. |
| 3. User problem solved | A recipient needs to distinguish unread work and reach the evidence behind a notification. |
| 4. Intended actor / role | Authenticated notification recipient |
| 5. Entry point | Bell; notification popup; full inbox |
| 6. Preconditions | Recipient identity |
| 7. Trigger | Open latest items; filter All/Unread; Mark all read; open related page |
| 8. Inputs | Recipient notifications; selected item/filter |
| 9. Validation | Read-state changes apply to recipient records; resource target access checked separately |
| 10. Business rules | Unread dot/count, latest-items popup and full inbox are required; each notification links to related page |
| 11. Main execution flow | Load unread count/latest items; open popup or inbox; select All/Unread; mark all read; follow item link after resource authorization |
| 12. Alternative flows | No notifications or no unread items; exact empty presentation unspecified |
| 13. Failure conditions | Notification fetch failure; invalid/deleted target; unauthorized read-state mutation |
| 14. Outputs | Inbox view; updated read_at |
| 15. Data created / modified | notifications |
| 16. UI behavior | Bell with unread dot/count, popup latest items, All/Unread inbox, Mark all read and resource links; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Query only recipient notifications; update own read state; do not bypass resource authorization on deep link |
| 18. Required authorization | Own notifications only (DERIVED from recipient-specific model and isolation) |
| 19. Notifications | Consumes delivery records; creates no extra domain notification |
| 20. Audit implications | No read/view notification audit explicitly listed |
| 21. Related entities | notifications |
| 22. Cross-module interactions | Deep links target M1/M2/M3/M4/M5 resources governed by shared authorization |
| 23. Related Figma frames/components | `5266:41784` 18 · M5 · notifications; `5266:46307` ChainOps / Notifications / Popup; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §9.7, §11; PDF pp. 18, 20; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Recipient sees only their own inbox records.; Mark all read changes own unread state.; Unread filter reflects updated state.; Notification link cannot expose an unauthorized resource. |
| 26. Unresolved details | When opening a single item marks read, bulk scope, count consistency, pagination, ordering, empty/error/loading states. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-017`. Required capability contracts: `IF-M5-018`.
