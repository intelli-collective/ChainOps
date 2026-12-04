# M3.1 — Watcher management

[Module index](../../README.md)

Connect a Registry contract and its subscribed ABI events to a deliberate monitoring configuration.

## Boundaries and ownership

M3 owns this business capability. It is a logical capability inside the shared backend/worker architecture, not an independently confirmed deployed service. Data responsibilities: watchers; watcher_subscriptions. Dependencies: M2 Registry; M1 environments; M5 role checks. Primary workflow: FLOW-M3-001.

## M3.1.F01 — Create a watcher for a Registry contract

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.1.F01 — Create a watcher for a Registry contract

### 2. Purpose

Establish a logical monitoring instance for one Registry contract on one blockchain network.

### 3. User problem solved

A successful deployment needs an explicit connection to monitoring; deployment alone is not evidence that monitoring has started.

### 4. Intended actor or role

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 5. Entry point

Monitoring › + Add Contract for manual configuration, or the M2 successful-deployment handoff after Registry registration when the environment's watcher setting is on. (Updated Dec 2026 — RC-11, E-0242; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md))

### 6. Preconditions

A Registry contract exists; its network/environment and ABI are available.

### 7. Trigger

A user selects a Registry contract for manual monitoring, or a deployment is successfully registered and M2 sends the mandatory initialization handoff.

### 8. Inputs

- Registry contract
- Selected event subscriptions
- Stable deployment handoff identity for idempotent automatic initialization

### 9. Validation

- The selectable target must be a Registry contract.
- DERIVED: the selected contract and event configuration must belong to the authorized project; use M5 isolation checks.

### 10. Business rules

- One logical watcher follows one Registry contract on a specific network.
- Automatic creation is conditional on the environment option; its default is explicitly undecided in §12 p22.

### 11. Main execution flow

- Manual path: display Registry contracts; user selects a contract and its events.
- Automatic path: receive a successful-deployment handoff only when the environment option is enabled.
- Create watcher and subscription records; monitoring initialization is represented by Starting.
- Arrange background polling through the M1 queue; publish watcher creation audit evidence through M5.

### 12. Alternative flows

- A deployment with the option disabled has no required automatic watcher creation.
- Manual addition can initiate monitoring after deployment.

### 13. Failure conditions

- Registry target unavailable or outside project access.
- ABI/environment unavailable; exact error contract is undefined.

### 14. Outputs

- Watcher configuration associated with Registry contract and network
- Selected subscriptions

### 15. Data created or modified

Creates M3 watcher and subscription records. Reads M2 Registry and M1 environment/ABI references; does not modify those owners. Calls M5 audit service for watcher added.

### 16. UI behavior

- Show Registry target/event selection; exact form labels and navigation remain Figma evidence-dependent.
- Show Starting as initialization; do not claim every watcher becomes Active immediately.

### 17. Backend responsibility

- Create the logical watcher and subscriptions; use shared queue for polling.

### 18. Required authorization

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

SPEC-CONFIRMED: watcher added or removed → M5 recordAudit (§10.3 p19).

### 21. Related entities

- watchers
- watcher_subscriptions
- registry_entries
- environments

### 22. Cross-module interactions

- M2 Registry/read
- M2 successful-deployment handoff
- M1 queue
- M1 environments
- M5 role checks
- M5 recordAudit

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [68 · M3 · addContract (`5266:44742`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44742)
- [69 · M3 · subscription (`5266:44779`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44779)
- [65 · M3 · watchers (`5266:44568`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44568)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.1, pp. 9, 10

### 25. Acceptance criteria

- Given every successful Registry registration, M3 initializes a watcher asynchronously; duplicate handoffs are idempotent and watcher failure is recovered by M3 without changing M2 deployment status.
- Given manual addition, the selected Registry contract and selected events define the watcher.
- Watcher creation calls the shared audit service.

### 26. Unresolved details

- Initial block/start-range policy.
- Duplicate watcher policy for the same Registry contract/network.
- Exact M2→M3 handoff payload and idempotency key.
- Environment option default remains open.

## M3.1.F02 — Configure event subscriptions and watcher settings

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.1.F02 — Configure event subscriptions and watcher settings

### 2. Purpose

Control which ABI events a watcher indexes and the connection/confirmation configuration it uses.

### 3. User problem solved

Users need to change event coverage without treating a subscription as another deployed contract.

### 4. Intended actor or role

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 5. Entry point

Watcher settings and its subscription/settings views.

### 6. Preconditions

An accessible watcher exists.

### 7. Trigger

Add Event, Enable, Disable, Remove or a settings change.

### 8. Inputs

- Subscribed events
- ABI source
- Block confirmations
- Advanced settings

### 9. Validation

- SPEC-CONFIRMED fields exist; exact per-field validation, allowed confirmation range, ABI-source options and advanced values are undefined.
- DERIVED: event identity must be compatible with the chosen contract ABI to support decoding.

### 10. Business rules

- Subscriptions have enabled state.
- Disabling an event subscription is distinct from pausing the watcher.

### 11. Main execution flow

- Load watcher target and subscriptions.
- Present event subscription and settings controls.
- Apply the requested subscription/settings operation.
- Subsequent indexing uses the resulting enabled subscriptions and configured confirmations.

### 12. Alternative flows

- An event may remain configured but disabled.
- Removing a subscription changes configuration; historical event deletion is not specified.

### 13. Failure conditions

- Invalid or unavailable ABI; decode issues are recorded as separate watcher failures.
- Exact save concurrency and validation errors are unresolved.

### 14. Outputs

- Updated subscriptions/settings

### 15. Data created or modified

Modifies M3 watcher/subscription configuration. Reads M1 artifact ABI; no artifact mutation or historical-event deletion policy is implied.

### 16. UI behavior

- Expose + Add Event, Enable, Disable, Remove, ABI source, confirmations and advanced settings.
- Exact save/cancel behavior and confirmation requirements are undefined unless observed in the prototype.

### 17. Backend responsibility

- Persist subscription enablement/event identity and watcher configuration; supply it to polling.

### 18. Required authorization

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- watchers
- watcher_subscriptions
- artifacts

### 22. Cross-module interactions

- M1 artifact ABI/read
- M1 environment RPC/read

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [66 · M3 · watcherDetail (`5266:44638`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44638)
- [Watcher · Escrow — ABI Source (`5840:12849`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5840-12849)
- [Watcher · Escrow — Confirmations (`5852:73950`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5852-73950)
- [Watcher · Escrow — Advanced (`5852:205133`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5852-205133)
- [69 · M3 · subscription (`5266:44779`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44779)
- [67 · M3 · watcherSaved (`5266:44710`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44710)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.1, pp. 10, 11

### 25. Acceptance criteria

- Watcher settings expose all specified configuration groups.
- Disabled subscriptions are distinguishable from paused monitoring.

### 26. Unresolved details

- Supported ABI sources and replacement validation.
- Confirmation-change effect on previously indexed events.
- Whether historical backfill follows adding/enabling a subscription.
- Advanced settings schema and save semantics.

## M3.1.F03 — Test connection, pause and resume monitoring

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.1.F03 — Test connection, pause and resume monitoring

### 2. Purpose

Distinguish deliberate monitoring suspension from unexpected RPC failure.

### 3. User problem solved

A user must know whether monitoring was intentionally stopped or lost connectivity.

### 4. Intended actor or role

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 5. Entry point

Watcher settings: Test Connection, Disconnect, Resume Monitoring.

### 6. Preconditions

An accessible configured watcher exists.

### 7. Trigger

A user tests, disconnects or resumes monitoring; alternatively RPC connectivity fails.

### 8. Inputs

- Watcher configuration
- Environment RPC endpoint

### 9. Validation

- Backend project permission must be checked.
- Connection-test success criteria and timeout are undefined.

### 10. Business rules

- User-initiated Disconnect places the watcher in Paused.
- Unexpected RPC communication failure places it in Disconnected.
- Resume Monitoring is supported; its exact intermediate transition is undefined.

### 11. Main execution flow

- Test Connection attempts communication using the configured environment RPC.
- Disconnect intentionally stops monitoring and sets Paused.
- Resume Monitoring requests monitoring continuation.
- A recovered/resumed indexing operation uses the saved processing position rather than discarding progress.

### 12. Alternative flows

- Unexpected RPC connection loss is represented as Disconnected, not Paused.
- A successful test is not specified to resume a paused watcher automatically.

### 13. Failure conditions

- RPC unreachable or timeout; record operational failure separately.
- Non-retryable invalid configuration may require intervention.

### 14. Outputs

- Connection result
- Paused status for intentional disconnect
- Resume request

### 15. Data created or modified

Changes M3 watcher operating condition on user disconnect/resume intent. Connection tests may yield failure evidence; exact persistence of test results is undefined.

### 16. UI behavior

- Show deliberate Paused separately from Disconnected.
- Do not use the Events Live toggle as a monitoring stop control.

### 17. Backend responsibility

- Apply connection control intent and preserve processing progress; use recovery rules for failures.

### 18. Required authorization

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- watchers
- watcher_failures

### 22. Cross-module interactions

- M1 environment RPC/read
- M1 queue
- M5 role checks

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [66 · M3 · watcherDetail (`5266:44638`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44638)
- [65 · M3 · watchers (`5266:44568`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44568)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.1, pp. 10, 11

### 25. Acceptance criteria

- Disconnect invoked by a permitted user results in Paused.
- RPC communication failure results in Disconnected.
- Turning Events Live off does not invoke Disconnect.

### 26. Unresolved details

- Resume target/intermediate status and transition timing.
- Test Connection timeout/result detail.
- Audit requirement for pause/resume is not explicitly listed.

## M3.1.F04 — Represent watcher operational status and health

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.1.F04 — Represent watcher operational status and health

### 2. Purpose

Explain the monitoring process condition without making a security claim about the smart contract.

### 3. User problem solved

A watcher may be unable to index even when the deployed contract and blockchain are functioning.

### 4. Intended actor or role

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 5. Entry point

Monitoring overview and watcher details/status badges.

### 6. Preconditions

A watcher has been configured.

### 7. Trigger

Initialization, polling progress, a user pause, connection failure or processing failure.

### 8. Inputs

- Watcher status
- Last processed block
- Expected confirmed height where available
- Operational failures

### 9. Validation

- Accepted indexing delay is unspecified; do not hardcode a threshold.

### 10. Business rules

- Statuses are Starting, Active, Lagging, Paused, Disconnected and Error.
- Health is operational, not contract security or blockchain health.
- Active watchers within accepted indexing delay count as healthy.

### 11. Main execution flow

- Use Starting while initialization prepares monitoring.
- Represent successful operation within accepted delay as Active.
- Represent operation behind the expected position as Lagging.
- Represent intentional suspension as Paused, RPC communication failure as Disconnected, unresolved configuration/indexing/decoding/processing failure as Error.
- Derive healthy-watcher counts from the accepted operational definition.

### 12. Alternative flows

- RPC current height may be unavailable while saved progress remains available.
- Several failure records may coexist with one current watcher status.

### 13. Failure conditions

- Unavailable metrics must not be presented as fresh measured health.
- Exact precedence among simultaneous failure/lag conditions is unresolved.

### 14. Outputs

- Operational watcher state
- Health presentation

### 15. Data created or modified

Maintains M3 watcher condition. Health persistence is unresolved; reading failure incidents does not overwrite their individual states.

### 16. UI behavior

- Use operational labels and explicit absence/staleness where defined.
- Do not label a contract secure because its watcher is Active.

### 17. Backend responsibility

- Maintain operational state and independently track failure incidents/progress.

### 18. Required authorization

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- watchers
- watcher_failures

### 22. Cross-module interactions

- M5 dashboard/read model
- M5 release report/read model

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [62 · M3 · monitor (`5266:44244`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44244)
- [65 · M3 · watchers (`5266:44568`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44568)
- [66 · M3 · watcherDetail (`5266:44638`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44638)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.1, §7.2, pp. 10, 11

### 25. Acceptance criteria

- All six defined statuses retain their source meanings.
- A recovered failure record does not automatically imply an activity alert is Resolved.
- Health count includes only Active watchers within the accepted delay.

### 26. Unresolved details

- Accepted delay and status precedence.
- Complete status transition graph and terminal behavior.
- Whether health has a separate persisted field or is derived.

