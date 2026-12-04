# M3.6 — Alert rule definition and transaction evidence

[Module index](../../README.md)

Define valid Event or Transaction conditions against Registry contracts, and obtain the distinct evidence required for each.

## Boundaries and ownership

M3 owns this business capability. It is a logical capability inside the shared backend/worker architecture, not an independently confirmed deployed service. Data responsibilities: alert_rules; transaction evidence persistence is unresolved. Dependencies: M2 Registry; M1 artifacts/queue/environment; M5 role checks. Primary workflow: FLOW-M3-006.

## M3.6.F01 — Create, view, edit, enable and disable alert rules

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.6.F01 — Create, view, edit, enable and disable alert rules

### 2. Purpose

Configure an enabled valid activity rule for a Registry contract and notification recipients.

### 3. User problem solved

Users need explicit conditions and severity rather than a generic monitoring alarm.

### 4. Intended actor or role

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 5. Entry point

Alert Rules page and create/detail/edit forms.

### 6. Preconditions

Project PM/Developer access; Registry contract and applicable ABI exist.

### 7. Trigger

Create/view/edit a rule or change enabled state.

### 8. Inputs

- Type: Event or Transaction
- Severity: Critical, Warning or Info
- Name
- Description
- Registry target
- Condition type
- ABI event/function where applicable
- Comparison operator
- Threshold
- Time window
- In-app notification method
- Enabled status
- Named recipients (default PMs and Developers per §10.4)

### 9. Validation

- Validate contract, ABI event/function, condition type, threshold and all other required parameters before enabling.
- Exact field mandatory/optional rules, operator set, units and threshold ranges remain undefined.

### 10. Business rules

- Only Event and Transaction are specified rule types.
- In-app notifications are current scope; email is future.
- Rules can be created, viewed, edited, enabled and disabled.
- Notification delivery belongs to M5.

### 11. Main execution flow

- Load or create rule configuration for authorized project.
- Select Registry target and compatible type/condition and ABI member where applicable.
- Set severity and condition values/window.
- Validate required parameters before enabling.
- Persist configuration/enabled state and emit rule-changed audit event.

### 12. Alternative flows

- Disabled rules remain configured but are not part of enabled-rule evaluation.
- Invalid draft-save behavior is unspecified; only enabling validation is explicit.

### 13. Failure conditions

- Invalid contract/ABI selection, incompatible condition, invalid threshold or missing required parameters.
- Concurrent edits/versioning semantics are not specified.

### 14. Outputs

- Persisted rule configuration
- Enabled/disabled state

### 15. Data created or modified

Creates/updates M3 alert_rules configuration/enabled state. Calls shared audit; reads Registry/ABI/member context without modifying those owners.

### 16. UI behavior

- Expose every confirmed rule field and five rule operations.
- Do not silently introduce Infrastructure/Policy rule types if present in Figma.

### 17. Backend responsibility

- Persist and validate rule configuration; supply enabled rules to evaluation; record audit through M5.

### 18. Required authorization

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

SPEC-CONFIRMED: alert rule changed → M5 recordAudit (§10.3 p19).

### 21. Related entities

- alert_rules
- registry_entries
- artifacts

### 22. Cross-module interactions

- M2 Registry/read
- M1 ABI/read
- M5 roles/recipients
- M5 recordAudit

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [71 · M3 · rules (`5266:44860`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44860)
- [72 · M3 · createRule (`5266:44937`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44937)
- [Alert Rule Details — High failed transaction rate (`5266:46127`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-46127)
- [Alert Rule Edit — High failed transaction rate (`5266:46208`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-46208)
- [Create Alert Rule — Similar — High failed transaction rate (`5883:13520`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5883-13520)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.5, §10.4, §11, pp. 13, 14, 20, 22

### 25. Acceptance criteria

- Invalid required parameters prevent enabling a rule.
- Rule type and severity use only confirmed sets.
- Disabled rules are excluded from enabled-rule evaluation.
- Rule changes create shared audit evidence.

### 26. Unresolved details

- Field conditional-required rules, allowed operators, threshold units/bounds and time-window units.
- Recipient selector and recipient-validation contract.
- Rule change effect on existing alerts.
- Email provider later phase.

## M3.6.F02 — Define event-based conditions

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **PARTIALLY DEFINED**.

### 1. Feature ID and name

M3.6.F02 — Define event-based conditions

### 2. Purpose

Evaluate meaningful event activity using configured rule conditions.

### 3. User problem solved

A contract can emit important events without a transaction deployment failure.

### 4. Intended actor or role

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 5. Entry point

Event rule configuration; background evaluation consumes the resulting condition.

### 6. Preconditions

A valid event-type rule targets a Registry contract with suitable ABI events.

### 7. Trigger

An Event rule is configured/enabled and evaluated.

### 8. Inputs

- Event volume
- Event amount
- Specific event detected
- Event field match
- Applicable event selector/operator/threshold/window

### 9. Validation

- Validate selected ABI event and condition parameters before enabling.
- Exact aggregation/comparison semantics are not finalized.

### 10. Business rules

- Event-based conditions are event volume, event amount, specific event detected and event field match.
- The Escrow >500 Deposited events in one hour Warning rule is an example, not a global default.

### 11. Main execution flow

- Choose an Event condition and relevant ABI event.
- Configure applicable operator, threshold, fields and window.
- Validate the rule.
- Evaluate against indexed event evidence in the configured target scope.

### 12. Alternative flows

- Different condition types require different parameters; exact conditional field map remains open.
- Reorg reconciliation can invalidate event evidence and require related alert updates.

### 13. Failure conditions

- Invalid ABI event/field or incompatible parameter.
- Missing/reconciled data semantics are unresolved.

### 14. Outputs

- Valid event-condition definition
- Condition evaluation evidence

### 15. Data created or modified

Produces/updates event condition parameters as part of M3 rule configuration. Evaluation reads events; alert writes belong to M3.7.F01.

### 16. UI behavior

- Show condition-specific inputs with validation; the exact dynamic form is not yet a confirmed implementation.

### 17. Backend responsibility

- Read indexed events and evaluate only enabled valid rules using agreed semantics.

### 18. Required authorization

Project PM or Developer; backend checks M5 membership/roles (§3 pp3–4).

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- alert_rules
- contract_events
- alerts

### 22. Cross-module interactions

- M3 indexed events/read
- M3 alert evaluation

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [72 · M3 · createRule (`5266:44937`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44937)
- [71 · M3 · rules (`5266:44860`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-44860)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.5, pp. 13, 14

### 25. Acceptance criteria

- All four specified event conditions are expressible.
- A configured >500 Deposited/one-hour example uses that rule’s values rather than a hardcoded global threshold.

### 26. Unresolved details

- Event amount units/decimals/field selection.
- Window boundary semantics and late/reorg data handling.
- Field-match type comparison.

## M3.6.F03 — Collect transaction evidence for transaction-based conditions

Evidence: **SPEC-CONFIRMED** for source-backed behavior below. Exact implementation, HTTP routes and unspecified algorithms remain **UNRESOLVED**. Readiness: **BLOCKED BY DECISION**.

### 1. Feature ID and name

M3.6.F03 — Collect transaction evidence for transaction-based conditions

### 2. Purpose

Support conditions that cannot be inferred from emitted events alone.

### 3. User problem solved

Failed transactions and function calls may emit no matching event, so event-only monitoring misses required conditions.

### 4. Intended actor or role

Internal worker collection/evaluation; PM/Developer rule configuration.

### 5. Entry point

Transaction rule configuration and internal transaction collection/evaluation boundary.

### 6. Preconditions

A Transaction rule targets a Registry contract; required transaction data can be obtained.

### 7. Trigger

A transaction condition is configured or a relevant transaction/receipt/call is collected.

### 8. Inputs

- Transaction data
- Transaction receipts
- Decoded function-call information where applicable
- Traces where required for internal calls

### 9. Validation

- Validate ABI function selection and condition parameters.
- Data-source availability and tracing capabilities must be decided rather than assumed.

### 10. Business rules

- Conditions: failed transaction rate, failed transaction count and specific function called.
- Event logs alone are insufficient to detect all failed transactions/function calls.
- Traces may be required for internal calls; the baseline does not decide the trace provider or complete internal-call scope.

### 11. Main execution flow

- Resolve configured target/function/condition.
- Obtain transaction data and receipts through an agreed collection mechanism (currently unresolved).
- Decode applicable function-call information.
- Where internal calls require tracing, identify the trace-capability decision.
- Evaluate configured transaction conditions from collected transaction evidence, independently of event-log counts.

### 12. Alternative flows

- Event monitoring can proceed while transaction acquisition implementation is blocked.
- A specific function call may be visible at top level; internal-call coverage requires an explicit capability decision.

### 13. Failure conditions

- RPC/provider cannot enumerate transactions or provide required traces.
- Receipt missing, decoding impossible, failure-rate denominator unavailable.

### 14. Outputs

- Transaction-rule evaluation evidence
- Explicit monitoring-coverage limitation when evidence cannot be collected

### 15. Data created or modified

Runtime transaction evidence collection/persistence is behaviorally needed, but schema is unresolved. Reads ABI/RPC. Does not silently repurpose or write M2 deployment transaction records.

### 16. UI behavior

- Show Transaction rule options; do not claim event-only backends support them.
- Transaction evidence collection gaps must be surfaced as implementation decisions.

### 17. Backend responsibility

- Provide distinct transaction acquisition/receipt/function decoding responsibility in M3; exact persistence/source contract undefined.

### 18. Required authorization

Internal worker collection/evaluation; PM/Developer rule configuration.

### 19. Notifications

No feature-specific notification is specified. Do not manufacture notification events.

### 20. Audit implications

No feature-specific audit event is explicitly listed; do not infer one.

### 21. Related entities

- alert_rules
- alerts
- transactions (M2 deployment tracking only; not assumed general runtime store)

### 22. Cross-module interactions

- M1 queue
- M1 environment RPC/read
- M1 artifact ABI/read
- M3 transaction-evidence collection (contract unresolved)

### 23. Related Figma frames/components

FIGMA-OBSERVED on authoritative page **ChainOps-Final-Nov-18**:

- [Alert Rule Details — High failed transaction rate (`5266:46127`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-46127)
- [Alert Rule Edit — High failed transaction rate (`5266:46208`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5266-46208)
- [Create Alert Rule — Similar — High failed transaction rate (`5883:13520`)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX?node-id=5883-13520)

These are evidence locations, not claims of full feature coverage or source-code implementation. See [UI specification](../../UI-Specification.md) for required-versus-observed behavior and gaps.

### 24. Source evidence

PDF §7.5, pp. 13, 14

### 25. Acceptance criteria

- Failed transaction count/rate do not derive solely from emitted events.
- Specific function detection uses decoded call evidence where applicable.
- Internal-call claims are limited to verified trace capability.

### 26. Unresolved details

- Transaction enumeration/acquisition approach.
- Runtime transaction persistence model; M2 transactions table currently describes deployment transactions.
- Failure-rate denominator and window semantics.
- Trace provider/API/internal-call scope and reliability.

