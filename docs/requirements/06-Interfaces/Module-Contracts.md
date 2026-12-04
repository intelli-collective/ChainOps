# Module and shared interface contracts

The [capability catalog](API-Capability-Catalog.md) and [CSV](API-Capability-Catalog.csv) describe required behavior at module boundaries. **No listed capability ID is an HTTP endpoint, implemented function name, request DTO or existing service.** PDF §12 p22 leaves exact shared payloads open. The confirmed names are only `signTransaction(environmentId, tx)` and `recordAudit(actor, action, resource, project, details)` (§§5.6,9.8 pp7,18).

A capability contract must preserve the owner, caller, identities, preconditions, authorization, visible outcome and failure handling. Each entry separates a confirmed behavior from an unresolved transport/shape. “Synchronous” means the result is needed for that operation; it does not finalize HTTP/RPC/internal function mechanisms. Background jobs are confirmed for pipeline, cleanup, deploy/confirm, watcher/alert evaluation and notification work (§5.7 p8).

## Provider rules

1. M5 supplies actor/membership checks; UI state cannot grant authority. Workers revalidate protected deployment actions before signing.
2. M1 supplies immutable artifact evidence, environments, queue, repository/config wizard steps and the private signing boundary. It never exports a private key to M2 or a pipeline container.
3. M4 supplies scan/policy evidence and run-level approval. Raw findings cannot replace a policy decision; acknowledgement cannot bypass it.
4. M2 supplies confirmed Registry records; failed/unknown transactions cannot masquerade as confirmed deployments.
5. M3 supplies runtime event/transaction/health/rule/alert behavior; watcher recovery, alert status and notification delivery are separate contracts.
6. M5 stores one shared audit log and recipient-specific notification state. Other modules publish evidence/events, not their own audit tables.

## Required contract completion work

**UNRESOLVED:** exact request/response shapes, error categories/status codes, version fields, caller identity representation, persistence/queue transaction boundaries, audit failure handling, notification dedup, capability transport, live-update transport and cancellation protocol. Proposed implementation may formalize these in typed DTOs and consumer tests after backend selection; do not advertise guessed REST routes as available.

## Cross-module reference invariants

**DERIVED:** bind requested IDs to their organization/project; verify artifact belongs to run, run/config/policy evidence correspond, environment belongs to project, approval applies to run, Registry applies to confirmed attempt, watcher uses Registry network/ABI, and rule/alert data belongs to its target/window. These invariants are necessary to satisfy exact-evidence deployment and isolation; physical foreign keys and constraints are not finalized.

See [integration matrix](../04-Architecture/Integration-Architecture.md) and [shared services](../04-Architecture/Shared-Services.md).

## Second-pass concrete completion

[Proposed command/result contracts](Proposed-Command-and-Result-Contracts.md) now supply reviewable typed input/result concerns, preconditions, actor trust, idempotency and consumer test scenarios for high-risk handoffs. These remain PROPOSED. They supplement rather than replace canonical INT-001–030 and do not select HTTP routes or approve open decisions.
