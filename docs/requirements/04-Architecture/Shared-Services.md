# Shared services

**SPEC-CONFIRMED — PDF §10.2 p19.** A shared service is a single ownership contract reused across modules. It need not be a separately deployed network service.

| Contract | Provider | Consumers | Confirmed behavior | Unresolved details |
| --- | --- | --- | --- | --- |
| Job queue and workers | M1 | M2,M3,M5 and M1 | PostgreSQL queue, long jobs, retries, leases, unique job keys | Backend choice, queue adapter, schedules, retry/lease settings, terminal job handling |
| signTransaction(environmentId, tx) | M1 | M2 deployment worker only | Decrypts internally; key never leaves M1 | Transaction shape, signed output representation, worker identity enforcement, replay/nonce coordination |
| Artifacts | M1 | M2,M3,M4 and Registry | ABI/bytecode/metadata/hash; immutable after save; Deployable vs Test only | Physical storage adapter, retention, public read projection |
| Repository picker/configuration steps | M1 | M5 wizard | GitHub-granted repos; normal Hardhat defaults; versioned saves | Frontend component props and wizard commit/enqueue transaction |
| Slither/Policy stages | M4 | M1 runs | Exact-commit same-container scan; decision/evidence/version | Direct call vs awaited job; payloads |
| Run approval status | M4 | M2 | One decision (PM or listed Developer, or automatic Local-only), approval source, self-approval option, dedup | Concurrent decision and config-change semantics (Updated Dec 2026 — RC-01/RC-03, E-0117; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| Registry entries | M2 | M3,M5 | Confirmed deployments, version/history, ABI/bytecode references | Version assignment and supersession grouping key |
| recordAudit(actor,action,resource,project,details) | M5 | All | One shared table/function for §10.3 actions | Actor shape, result schema, atomicity/failure handling |
| Notification event delivery | M5 | All send | Recipient routing, persistent read/unread state and in-app delivery | Envelope, dedup, retries, link permission after membership change |
| Roles/membership checks | M5 | All | Organization/project isolation and backend permission checks | Auth sessions/framework, precise conflicted org/project rights |

The same ownership must apply in API and workers. A background job must not bypass current deployment permission or eligibility because the API accepted an earlier request (§6.3 p8). It must not expose a private key to obtain a signature. A dashboard must request authorized data rather than rely on a display-level filter (§9.6 p18).

## Proposed contract review checklist

Before one owner depends on another, agree input identity/scope, response evidence, error categories, idempotency identity, retry behavior and authorization principal. Capture a consumer test against real provider behavior. Keep raw findings distinct from policy results, approvals distinct from deployment attempts, watcher failures distinct from alerts, and alerts distinct from notifications. These review practices are PROPOSED; their domain separations are SPEC-CONFIRMED.

## Contract review artifacts

Use [proposed command and result contracts](../06-Interfaces/Proposed-Command-and-Result-Contracts.md) for concrete producer-consumer review. They preserve the two specification-named function signatures and distinguish transport-neutral proposals from accepted APIs. See [atomicity/recovery](Atomicity-and-Recovery-Review.md) for failure coupling.
