# Database design boundaries and proposed completion work

## Confirmed logical requirements

PostgreSQL stores application metadata and the shared queue; file-backed logs/artifact JSON stay outside the database with path references (§§2,5.5,5.7,11 pp2,7–8,22). Queue implementation is conditional: pg-boss for Node.js backend, otherwise a jobs table and worker loop; the backend choice remains open (§12 p22). The preliminary 35-entry list is not a finalized schema.

Uniqueness and lifecycle obligations must be enforced under concurrency: unique email/slug/delivery ID/job key; one artifact per contract/run; no duplicate approval counting; one Registry entry per confirmed deployment; no duplicate deployment caused by retries; unique blockchain event identity; immutable final run outcome and saved artifact; versioned pipeline configs and release policies. These are SPEC-CONFIRMED behaviors. Exact SQL constraints/indexes/isolation mechanisms are UNRESOLVED.

## Proposed transaction boundaries

| Proposed boundary | Why needed | Unresolved choice |
| --- | --- | --- |
| Webhook receipt + run creation + enqueue | Avoid losing/duplicating accepted commits after crash | DB transaction/outbox/queue adapter contract |
| Project create + initial config/member scope + first-run enqueue | Wizard creates usable project and automatic initial run | Partial provisioning/error recovery and creator project role |
| Config/policy save + version allocation | Concurrent saves must not overwrite historical identity | Version counter/locking and historical reference design |
| Approval decision + distinct count/state projection + audit/event | Double click or retry must not inflate approvals | Reviewer uniqueness, rejection precedence, settings change behavior |
| Artifact file publication + DB metadata | A saved hash must describe fully copied immutable content | Atomic rename/content-addressing/failed-publication reconciliation |
| Deployment request/job + sign/broadcast evidence | Chain write cannot share DB atomic transaction | Durable transaction identity, nonce coordination, reconciliation protocol |
| Confirmed deployment + Registry + notification publication | Retry cannot create second Registry or lose evidence | Constraints and durable event coupling |
| Decoded log batch + cursor | Crash/retry must not skip or duplicate events | Per-watcher transaction size, uniqueness, reorg checkpoints |
| Reorg reconciliation + statistics/alert updates | Invalidated event must not remain valid in downstream totals | Canonical validity model, replay depth and downstream correction policy |
| Rule evaluation + occurrence group + notification event | Repeated evaluations must not create unnecessary alerts | Window boundaries, group key and delivery dedup |

Every row is PROPOSED engineering decomposition supporting confirmed requirements, not an existing transaction implementation.

## Decisions needed before migrations

Choose identifier formats and namespace scope; account email/slug normalization; timestamp conventions; decimal/integer units for gas/fees/amounts; ABI/receipt/raw log representation; network and address identity; JSON parameter schemas; nullability and foreign-key deletion behavior; version uniqueness; physical indexes and query plans; connection/transaction strategy; migrations and rollback; artifact/log retention; audit retention; backup and encryption-key recovery; project deletion semantics.

Expanded Module 3 requires a concrete model for block hash/transaction index/canonical validity, transaction activity and decoded calls, optional traces, rule recipients, status history/evidence links and grouping identity. §11 does not supply these columns. Their **information requirements are confirmed**; exact tables/columns are UNRESOLVED. See [dictionary gap table](Data-Dictionary.md).

## Evidence-preserving migration criteria

**PROPOSED:** migration tests must preserve commit→run→artifact→approval→deployment→Registry→runtime references, reject cross-project references, maintain immutable evidence under retry, and prove restoration with the intended encryption-key recovery path. Avoid destructive migration assumptions merely because testnet chain data is public. No hard retention period or cascade policy is approved here.

## Second-pass entity-by-entity review

[Relational-Integrity-Review.md](Relational-Integrity-Review.md) and its [35-row CSV](Relational-Integrity-Review.csv) complete primary/foreign-key, uniqueness, requiredness, indexing and history review for every preliminary entity. All physical designs remain PROPOSED. They flag constraints that would otherwise break legitimate repeated deployments, multiple tenants observing one public event, same-name compiled contracts or Local chain resets. No DDL or migration was produced as a confirmed implementation.
