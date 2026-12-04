# Logical domain model

**Baseline:** SPEC-CONFIRMED entity ownership/fields from PDF §11 pp20–22, enriched by explicitly cited behavior. Relationships interpreted from reference fields are DERIVED. Physical schema is not finalized.

## Traceability spine

Organization → project → GitHub repository identity → pipeline configuration version → exact-commit run → stage/test/scan/policy/approval evidence → saved contract artifact → environment deployment attempt → transaction receipt and confirmations → Registry contract version → watcher → decoded valid event / collected transaction activity → rule evaluation → grouped alert → recipient notification and investigation history.

This is a relationship explanation, not a mandatory state chain. Every deployment requires approval of its Pipeline Run regardless of target; watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default on; C-04); an alert exists only if an enabled rule matches. An artifact is associated with its run and has Deployable/Test only kind, not its own approval lifecycle. (§§5.5,6.2,7.1,7.6,8.4,10.1 pp7–19.) (Updated Dec 2026 — RC-11, E-0370; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md))

## Separate aggregates

| Aggregate | Identity / authority | Key independent dimensions |
| --- | --- | --- |
| Account/tenant | M5 user/org/project/membership | Organization role, project role, invitation acceptance |
| Source/run | M1 repository/run | Stable GitHub repo ID, exact commit, config version, execution progress/outcome |
| Governance | M4 run-related evidence | Scan execution status, finding status/history, policy version/result, approvals |
| Artifact | M1 contract-per-run output | Immutable content/fingerprint and Deployable/Test only kind |
| Deployment | M2 attempt/transaction | Selected constructor args/environment, submission/receipt/confirmations, outcome |
| Registry | M2 confirmed deployment entry | Contract version/address/network, Active/Superseded/Local reset |
| Monitoring | M3 watcher/events/failure incidents | Cursor, confirmation target, watcher state, operational health, incident recovery |
| Alerting | M3 rule/alert | Event/Transaction condition, window/grouping, occurrences, user status history |
| Collaboration/evidence | M5 audit/notification/report | Actor/resource audit, recipient read state, source-linked release composition |

## Relationship integrity

**DERIVED:** deployment's artifact must belong to the selected run and project; its environment must belong to that project; approval references must belong to that run; Registry must reference the confirmed attempt; watcher must resolve the correct Registry address/network and ABI; alert evidence must refer to the evaluated rule/contract/time window. These follow from the required exact-evidence chain and tenant isolation. They are not finalized SQL constraints.

**SPEC-CONFIRMED:** accounts have unique email; organizations have unique slug; webhook delivery IDs deduplicate; custom queue job keys are unique; event duplicates use network/transaction hash/log index; one idempotent Registry entry is created per confirmed deployment; replayed registration does not create a duplicate; approval is not counted twice. Physical uniqueness/indexes, race-safe transactions and relation cardinalities at optional/zero cases remain design work.

## Entity coverage and omissions

There are 35 preliminary entries, including conditional `jobs`. Full fields and lifecycles are in [Entity-Catalog](Entity-Catalog.md); [dictionary](Data-Dictionary.md) identifies updated monitoring data omitted from the abbreviated table list. No standalone Release Candidate, Deployment Approval, custom role/permission, production wallet, arbitrary network or AI entity is added.

[Core ER](../08-Diagrams/Data/D-DATA-001.mmd), [platform/source ER](../08-Diagrams/Data/D-DATA-001.mmd), and [monitoring ER](../08-Diagrams/Data/D-DATA-001.mmd) are editable logical views. ER relationship names/cardinalities are DERIVED interpretations; they do not prescribe cascade or storage types.

## Physical-integrity review

The [relational review](Relational-Integrity-Review.md) distinguishes immutable source evidence and tenant-scoped observations from proposed physical keys. `transactions` in the baseline is M2 deployment history, not the complete M3 runtime transaction dataset. Additional activity/canonicality/occurrence/history models need explicit decisions.
