# Relational integrity and migration readiness review

**Status: PROPOSED physical design review; not DDL, a migration or an approved schema.** The [35-row review matrix](Relational-Integrity-Review.csv) covers every preliminary entity already listed in the authoritative baseline. Existing ENT-001–035 IDs, owner/data dictionaries and original source evidence are preserved.

## Confirmed versus derived versus proposed

- **SPEC-CONFIRMED:** PostgreSQL metadata/queue; listed preliminary fields; unique account email and organization slug; duplicate webhook/job prevention; immutable run/artifact evidence; no repeated approval counting; one Registry per confirmed deployment; watcher dedup and successful cursor; role/status meanings and current in-app notification delivery (§§2–11 pp2–22).
- **DERIVED:** linked records must represent the same intended tenant/project/run/environment; storing a successful cursor cannot skip uncommitted events; incomplete evidence cannot authorize deployment; history must remain attributable after later changes.
- **PROPOSED:** SQL types, primary/foreign key layouts, composite uniqueness, indexes, constraints, row locking, deferred constraints, row-level security, outbox/journal tables and timestamps below. These mechanisms require a team design decision.
- **UNRESOLVED:** semantic questions including delete retention, policy binding, approval concurrency, transaction recovery, reset generation, watcher dedup scope and rule windows. A physical schema cannot finalize these by accident.

## Primary keys, references and tenant isolation

The preliminary model often lists `id`; it does not select UUID/integer/text. Membership and reset-token entries lack a separate ID. The matrix proposes choices rather than inventing confirmed fields. For resource pairs, resolving each ID independently is insufficient: the selected artifact must belong to selected run/project, environment to that project, policy version to run/project, Registry to confirmed deployment, watcher to correct Registry/network and alert to rule/evidence scope.

PROPOSED alternatives: carry project/org key columns into dependent records with composite foreign keys where supported by the selected design, or enforce owner joins in a transaction/service layer plus tested constraints. Adding tenant columns everywhere is not a settled requirement. Optional PostgreSQL row-level security may provide defense in depth; it does not replace worker/capability authorization or resolve ambiguous Owner/Admin inherited rights.

## Uniqueness hazards requiring deliberate choice

| Candidate constraint | Why a naïve rule is unsafe | Review direction |
| --- | --- | --- |
| artifacts(run_id,contract_name) | Different source files may contain equal contract names; exact output key not specified | Include source identity or compiler-qualified name under a documented rule |
| approvals(run_id,reviewer_id) | Source prohibits repeated counting but does not define changing/replacing decisions | Decide reviewer decision history/count projection before selecting immutable unique row versus revisioned decisions |
| deployments(run_id,environment_id) | Same run can deliberately deploy repeatedly | Deduplicate request/attempt identity, not all later business attempts |
| transactions(chain_id,hash) | Local chain resets may reuse chain identity/history; replacement lineage and network incarnation matter | Decide environment/network epoch and transaction identity; do not add a false global guarantee |
| contract_events(network,tx_hash,log_index) | Multiple tenants/watchers can validly observe the same public event | Shared canonical log + scoped associations, or scoped observation uniqueness |
| alerts(rule_id,status) | Many independent active occurrences may be legitimate; grouping policy undefined | Decide window/group identity, retain occurrences and evidence |
| registry_entries(contract_name,version) | Version family may depend on project/environment/network | Keep confirmed unique deployment linkage; settle family before version uniqueness |

These are identified engineering hazards, not claims that an application schema currently contains the bad constraints.

## Data types and formats

PROPOSED: preserve exact integer semantics for chain quantities and amounts; do not cast gas/value/block or ABI integers through a lossy client number. Choose canonical storage/wire unit for Wei and gas/fees, canonical address/hash representation, timezone-aware timestamp storage, raw ABI/receipt/log serialization, encrypted secret representation and hash byte/text representation. The baseline does not fix SQL type widths, address checksum display, decimal rounding, timestamp display format or pagination.

Status validation should retain separate execution status/outcome/policy/approval/tx/Registry/watcher/incident/finding/alert dimensions. `Reopened` describes returning an alert to Open; do not add it as an approved fourth stored status. Submitted/Pending aliases and finding acknowledgement overlap are explicit decisions, not resolved enum design.

## Requiredness and check constraints

The matrix distinguishes data required for an operation from when a column can become non-null. A transaction receipt/address is absent before confirmation; a reset used_at is absent before use; a fixed_in_run is absent until a successful later comparison identifies a fix; webhook run_id may be absent when ignored. A global NOT NULL on these fields would invent invalid lifecycle requirements.

PROPOSED checks after product agreement: fixed role sets; supported network constraints; nonnegative counts; Reject requires reason; same-project references; parameter encoding type checks; immutable final outcome; no Test only signing. Some invariants require trusted service logic or triggers rather than a simple row CHECK. Do not pretend cross-table eligibility can be enforced by an isolated column enum.

## Indexing needs

Matrix entries are workload-oriented proposals, not measured index plans. Expected access paths include tenant/project lookup, run order, current review queues, unresolved deployments, event filter/time/network queries, watcher polling, failure history, rule evaluation, alert filters and unread recipient inbox. Choose compound order, partial indexes, retention/partitioning and JSON indexes from actual query shapes and representative workload after payload and timestamp conventions are settled. No throughput or response-time target is invented.

## Historical preservation and migrations

No cascade deleting runs/artifacts/deployment/Registry is supported. Project deletion is blocked by retention semantics; proposed tombstone is only an option. Audit actor/resource history after membership/user/project changes must remain attributable under an agreed retention/access policy. M3 reorg reconciliation changes canonical validity without losing required incident/evidence traceability; physical delete-versus-mark policy remains open.

Before migrations: agree keys/types/scoped constraints, deletion behavior, approved state guards, queue adapter, secrets backup/rotation, data correction history and transactional boundaries. Then test migrations and rollback/restore with immutable evidence, duplicate-request concurrency, cross-tenant references and reorg/retry fixtures. No SQL migrations or application tests were created or executed by this review.
