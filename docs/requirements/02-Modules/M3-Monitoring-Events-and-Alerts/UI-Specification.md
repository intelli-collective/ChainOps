# M3 UI behavior specification

> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](../../03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).


Source scope: Figma file WS4Vdr0VXtoBYKx1FatKyX, page **ChainOps-Final-Nov-18** (`5266:40942`) only. Structural/text/prototype evidence comes from the stable 19,959-node export. Ancestor visibility is respected: a child marked visible under a hidden ancestor is not treated as a visible state. Frame rendering was checked by the primary agent; no source-code implementation is verified.

## Feature-to-frame evidence

| Figma frame/component | Capability features | Observed state / purpose |
|---|---|---|
| 68 · M3 · addContract `5266:44742` | M3.1.F01 | Observed sample; exact runtime state varies by nested element |
| 69 · M3 · subscription `5266:44779` | M3.1.F01, M3.1.F02 | Observed sample; exact runtime state varies by nested element |
| 65 · M3 · watchers `5266:44568` | M3.1.F01, M3.1.F03, M3.1.F04, M3.3.F02 | Observed sample; exact runtime state varies by nested element |
| 66 · M3 · watcherDetail `5266:44638` | M3.1.F02, M3.1.F03, M3.1.F04 | Observed sample; exact runtime state varies by nested element |
| Watcher · Escrow — ABI Source `5840:12849` | M3.1.F02 | Observed sample; exact runtime state varies by nested element |
| Watcher · Escrow — Confirmations `5852:73950` | M3.1.F02, M3.2.F01 | Observed sample; exact runtime state varies by nested element |
| Watcher · Escrow — Advanced `5852:205133` | M3.1.F02, M3.2.F01 | Observed sample; exact runtime state varies by nested element |
| 67 · M3 · watcherSaved `5266:44710` | M3.1.F02 | Success / watcher settings saved |
| 62 · M3 · monitor `5266:44244` | M3.1.F04, M3.2.F01, M3.2.F03, M3.3.F01, M3.3.F02 | Observed sample; exact runtime state varies by nested element |
| 64 · M3 · decoded `5266:44494` | M3.2.F02, M3.4.F02 | Observed sample; exact runtime state varies by nested element |
| Released · Decoded — ABI `5861:51092` | M3.2.F02, M3.4.F02 | ABI unavailable |
| 76 · M3 · watcherFailures `5266:45989` | M3.2.F03, M3.2.F04, M3.5.F01, M3.5.F02 | Observed sample; exact runtime state varies by nested element |
| Watcher Failure — Escrow — Log Decode Failed `5869:13365` | M3.2.F04, M3.5.F01, M3.5.F02 | Error failure incident |
| 63 · M3 · events `5266:44437` | M3.4.F01 | Observed sample; exact runtime state varies by nested element |
| 71 · M3 · rules `5266:44860` | M3.6.F01, M3.6.F02 | Observed sample; exact runtime state varies by nested element |
| 72 · M3 · createRule `5266:44937` | M3.6.F01, M3.6.F02 | Observed sample; exact runtime state varies by nested element |
| Alert Rule Details — High failed transaction rate `5266:46127` | M3.6.F01, M3.6.F03 | Observed sample; exact runtime state varies by nested element |
| Alert Rule Edit — High failed transaction rate `5266:46208` | M3.6.F01, M3.6.F03 | Observed sample; exact runtime state varies by nested element |
| Create Alert Rule — Similar — High failed transaction rate `5883:13520` | M3.6.F01, M3.6.F03 | Observed sample; exact runtime state varies by nested element |
| 70 · M3 · alerts `5266:44816` | M3.7.F01, M3.7.F02, M3.7.F04 | Observed sample; exact runtime state varies by nested element |
| 73 · M3 · alert `5266:45010` | M3.7.F01, M3.7.F03, M3.7.F04 | Acknowledged alert (visible status) |
| ChainOps / Alerts status filters `5993:738` | M3.7.F02 | Observed sample; exact runtime state varies by nested element |
| 74 · M3 · ack `5266:45092` | M3.7.F03 | Acknowledged alert (visible status) |
| 75 · M3 · resolved `5266:45174` | M3.7.F03 | Resolved alert |
| ChainOps / Rules category filters `5993:1003` | M3.6.F01 | Observed sample; exact runtime state varies by nested element |

## Distinct tables

| Table | Source / entity / purpose | Exact visible columns | Controls observed | Required behavior and undefined details |
|---|---|---|---|---|
| Monitored contracts | Overview `5266:44244`; Watchers `5266:44568`; Registry + watcher/subscriptions | Contract, Events, Address, Network, Last indexed block, Status, Action | Configure →; Watchers has Search contracts or addresses…, All networks, All statuses; sample page size 15 | Three sample rows Active/Active/Lagging. Search/filter and pagination appearance are FIGMA-OBSERVED; matching/sort/default/selection/export contract undefined. Required Configure capability is §7.2. |
| Recent/full failures | Overview `5266:44244`; history `5266:45989`; watcher_failures | Contract, Failure, Status, Last seen (UTC), Action | View, View all →; full list Search failures or contracts…, All contracts, All statuses, Last 24 hours; sample page size 15 | Required types/statuses and UTC §7.4. History search/filter/page sizes are observed design additions; sorting/selection/export not specified. |
| Events | `5266:44437`; contract_events | Time (UTC), Event, Contract, Transaction Hash, Block, Details | Search events or transactions…, All contracts, All events, From/To; Export CSV; ● Live; sample page size 10, Page 1 of 25 | Required network filter is not visibly represented. Export selected/filtered records is required, but selection controls/CSV schema are undefined. Ten distinct sample rows all navigate to Released detail `5266:44494`; selected-record identity is incomplete prototype coverage. |
| Alert inbox | `5266:44816`; alerts/rules/Registry target | Severity, Alert, Source, Contract / target, Last triggered, Status | All/Open/Acknowledged/Resolved; Search alerts…, All severities, All types, Last 24 hours; sample page size 15 | Occurrences column required by §7.6 is missing in visible headers. Contract filtering not visibly distinct. No export/sort/selection semantics defined. |
| Alert rules | `5266:44860`; alert_rules | Type, Name, Condition, Target, Channel, Status | All rules, Transaction, Event, Infrastructure, Policy; Search rules, conditions or targets…, All statuses, All channels; sample page size 15 | Only Event/Transaction rule types confirmed. Infrastructure/Policy tabs are unsupported design scope; Email current channels conflict with future email. Rules can create/view/edit/enable/disable. Deletion/clone only observed. |

All tables: record identity and authorization belong to backend contracts. Numeric sample counts, addresses, dates, page sizes and chart scales are design fixtures, not fixed business values. No sort behavior, selectable-row semantics or empty/loading/error state is claimed merely from resemblance to a table. Relevant read operations must return clear failure/empty outcomes; their exact components remain design gaps.

## Forms and fields

| Form/source | Field / exact observed input | Purpose/type/default/allowed values | Required/validation/dependencies | Submit / cancel and backend implications |
|---|---|---|---|---|
| Add Monitored Contract `5266:44742` | Registered contract; Network | Registry selector; sample Escrow v1.1 and Sepolia Testnet. Registry target derives network; exact input restrictions undefined. | Selection of accessible Registry contract required by purpose; no free external address import confirmed. | Add contract → `5266:44778` and Cancel `5266:44777` both navigate to Watchers; prototype does not prove persistence/validation. |
| Add Event Subscription `5266:44779` | Contract; Event | Target contract and ABI event selector; sample TimeoutExtended(uint256). | Must select applicable ABI event; exact duplicates/conditional validation undefined. | Add event → `5266:44815` and Cancel `5266:44814` navigate to watcher detail; persistence/effective timing undefined. |
| Watcher events `5266:44638` | ☑ Deposited; ☑ Released; ☑ Refunded; + Add Event; Remove | Subscription identity/enabled state; observed selected fixtures, not global defaults. | ABI compatibility needed; exact enable/disable event-click behavior not defined by source labels alone. | Save Changes `5266:44663` navigates to saved screen `5266:44710`; required save failure/loading UI not established. |
| ABI Source `5840:12849` | ABI source; Build artifact · Escrow.json · Escrow v1.4 | Observed artifact reference ties decoder to revision a3f9c2e/run #128/deployed address. | Supported replacement options/validation undefined. | View complete ABI exists; destination/available content must be checked in global interaction ledger. |
| Confirmations `5852:73950` | Required confirmations; Not configured | Confirmation count; no numeric default established in this sample. | Wait for configured confirmations is required; allowed range, inheritance and required validation unresolved. | Save Changes exists; prototype save does not establish valid unconfigured runtime behavior. |
| Advanced `5852:205133` | Polling interval (seconds): 2; Starting block: Not configured; Retry policy: Not configured | Interval 2 seconds is specification-confirmed. Starting block/retry configuration only partially defined. | Initial range and retry policy require decisions; numeric ranges unspecified. | Save Changes exists; no invented complete advanced schema. |
| Create/Edit/Similar rule `5266:44937`, `5266:46208`, `5883:13520` | Rule type *, Severity *, Name *, Description, Contract *, Condition type *, Event * where applicable, Threshold *, Time window *, In-app notification, Email notification, Enabled | Text/selector/condition/window/channel/toggle fields. Observed fixtures Event/Warning/>500 events/1 hour and Transaction/Critical/>5%/5 minutes are not defaults. Allowed confirmed type Event/Transaction; severity Critical/Warning/Info. | Asterisks establish design-required appearance; the specification requires validating contract/ABI member/condition/threshold/other required parameters before enabling. Exact field rules/operators/ranges/window units are unresolved. Email is future scope despite visible control. | Save rule/Save changes and Cancel have navigation prototypes. Backend validation/permission/audit still required; exact error/loading components unverified. Similar creates proposed clone behavior, not a confirmed baseline feature. |

These M3 forms do not request deployment private keys or RPC secret values. Secret storage remains M1 responsibility. Masked handling and secret editing are not invented for ordinary event/rule fields. Exact serialization, validation messages, required confirmation dialogs and default values remain UNRESOLVED unless described above.

## Charts, cards and other components

Monitoring cards show Watchers (2 of 3 healthy), Events Indexed (248 events / Past 24 hours), and Last Indexed Block · latest across watchers. Their required definitions are in M3.3.F01. `5266:44288` says “2 blocks behind head · Synced”; this is insufficient evidence of confirmed-height lag arithmetic. Event Throughput (past 24 hours) has Deposited/Released/Refunded legend, hourly time axis and “Events per hour · 0 to 20” sample scale. Required aggregation is per hour by type; drill-down interaction, missing-data rendering and exact bucket timezone are undefined.

Events detail has Overview, Decoded Event Data, Raw Log and ABI controls plus release identity. The ABI prototype `5266:44565` navigates to `5861:51092`, which displays ABI details unavailable for this deployment. Raw sample JSON lacks topics/data. Previous/Next controls are visible without establishing complete adjacent-record behavior.

Alert detail has Overview, Transactions · 27, Events · 14, Timeline, Notes · 1 component tabs. CHANGE_TO prototype destinations reference source variants `5994:1676`, `5994:1726`, `5994:1776`, `5994:1826`; these are component definitions, not additional authoritative-page screens. Owner/baseline-failure-rate statements are FIGMA-OBSERVED examples; ownership assignment/baseline calculations are not confirmed product contracts.

## UI state coverage and access

| Capability | Observed | Missing/unverified required or important state |
|---|---|---|
| Watchers | Active/Lagging list, Connected RPC bar, saved success | Visible Starting/Paused/Disconnected/Error variants; Resume Monitoring path; unauthorized, loading, save validation/failure and no-watchers state. Hidden Paused layers are not a complete visible-state demonstration. |
| Events | Populated list, decoded/raw, ABI unavailable | Empty/loading/query error, network filter, full raw topics/data/block hash, valid ABI view, Live-off display state and export failure/selection model. |
| Failures | Error/Retrying/Recovered sample records and decode-failure detail | RPC Connection Failed and Database/Processing detail cases, empty history/loading/query failure, recurrence/manual recovery policy. |
| Rules | Enabled/disabled rows, create/edit/detail/similar samples | Invalid enable, backend unauthorized, save loading/error; supported condition-specific fields beyond examples. |
| Alerts | Inbox tabs, Acknowledged/Resolved detail and resolved message | Correct Open destination after Reopen, invalid transition/concurrency/unauthorized cases, notification failure, complete occurrence/evidence handling. |

Source-confirmed permissions: PM/Developer watcher/rule and acknowledge/resolve capabilities; backend authority; organization/project isolation. Exact hide-versus-disable choice per control is not defined. PROPOSED UI treatment: withhold unavailable operations from non-managers while returning authoritative backend authorization errors if called directly. No custom role is introduced.


## Reviewed runtime behavior contracts

Use [action contracts](../../03-UI-UX/Action-Behavior-Contracts.md), [exact node bindings](../../03-UI-UX/Action-Contract-Bindings.csv), [field contracts](../../03-UI-UX/Form-Field-Inventory.csv) and [table contracts](../../03-UI-UX/Table-Specifications.md) for the completed second-pass behavior layer. Observed sample links/copy above remain evidence, not accepted conflicting requirements. [Confirmed invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern roles, eligibility, signing, confirmation, monitoring, channels and immutable history. Open details remain in [canonical decisions](../../FINAL-OPEN-DECISIONS.md).
