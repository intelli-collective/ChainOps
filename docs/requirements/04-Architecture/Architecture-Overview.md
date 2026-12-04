# Architecture overview

ChainOps coordinates one product across five ownership modules. A developer's GitHub commit produces an immutable run and artifacts; governance records a separate policy result and run approval; deployment verifies these records and signs through the environment owner; a confirmed deployment enters the Registry; monitoring indexes runtime activity and produces alerts; Platform & Access supplies membership, notifications, audit and reporting.

**Evidence:** SPEC-CONFIRMED, PDF §§1–2 pp1–2, §§4–10 pp4–20. No application source code was inspected for this package. This describes intended architecture, not a verified implementation.

## System boundary

The confirmed runtime units are `web`, `api`, `worker`, `postgres`, and `hardhat-node` in Docker Compose. PostgreSQL stores both application records and the background queue; the worker has Docker access to create a fresh execution container for every pipeline run. Logs and artifact JSON are files referenced by database paths. GitHub and Sepolia RPC are external systems. Local Hardhat is inside the stack at `http://hardhat-node:8545`, including when the stack runs on a VPS. (SPEC-CONFIRMED, §2 p2; §11 p22.)

The five modules are **ownership and responsibility boundaries**, not five independently deployed services. The baseline does not prescribe microservices, an API framework, a frontend framework, an ORM, a client state library, or a separate broker. A modular backend serving the five responsibility areas is a DERIVED logical interpretation of one `api` plus a shared `worker`; package structure and process allocation remain implementation decisions.

## Three boundaries developers must preserve

1. **Untrusted execution boundary:** repository code executes inside a fresh run container. Build variables may enter it, with secret masking; deployer keys may never enter it. The worker controls orchestration and cleanup. Docker is the specified isolation mechanism; it is not evidence that a particular hardened Docker profile exists. (§§5.2–5.4 pp6–7.)
2. **Signing boundary:** M1 owns encrypted environment keys. Only M2's deployment worker calls `signTransaction(environmentId, tx)`; M2 prepares and submits transactions but never holds the private key. Decryption happens inside the M1 signing function. (§5.6 p7; §6.3 p9; §10.2 p19.)
3. **Tenant and authorization boundary:** organization and project checks are backend enforced through M5's membership service. An organization role is distinct from a project role. UI visibility is feedback, not authorization. Matrix/prose scope ambiguities remain unresolved. (§3 pp3–4; §9.3 p17.)

## Communication model

Short requests validate inputs and permissions and read/write metadata; long work is queued in PostgreSQL and performed by workers. A webhook verifies its signature, deduplicates its delivery ID, applies branch rules, queues an exact-commit run, and answers GitHub in seconds. The run owns a versioned configuration snapshot. A worker executes Checkout → Build → Test → Slither → Policy → Cleanup. The M4 stage integration may be a direct call or a job the run awaits; §12 p22 explicitly leaves this open.

Cross-module operations are capability contracts. The only named shared function signatures are the signing function and `recordAudit(actor, action, resource, project, details)`. No HTTP route is finalized in the PDF. See [module contracts](../06-Interfaces/Module-Contracts.md).

## Data authority

GitHub owns source code and commit identity; ChainOps persists repository metadata, not a source-code mirror. M1 owns run/configuration/artifact/environment/queue records; M4 owns scan/finding/policy/approval evidence; M2 owns deployment/transaction/Registry history; M3 owns watchers/indexed runtime data/failures/rules/alerts; M5 owns identities/membership/audit/notification/report composition. Physical tables may contain references or projections of another module's decision without changing the logical writer. For example `pipeline_runs.policy_result` and `approval_status` are listed under M1's table but are set by M4. (§10.1 p18; §11 pp20–22.)

## Failure architecture

Leased jobs, unique job keys and retries support crash recovery; they do not remove the need for operation-level deduplication and chain reconciliation. A failed stage skips subsequent functional stages but cleanup always runs. Scan failure cannot become a clean result. Unknown deployment outcomes must be reconciled before another attempt; only confirmed deployments create Registry entries. Monitoring retries resume at each watcher's last successful block, deduplicate blockchain event identities and reconcile reorganizations. UI Live updates are separate from continuous background collection. (§§5.4–5.7 pp6–8; §6.6 p9; §§7.1–7.6 pp10–15.)

## Architectural blockers

Before implementation contracts are frozen, decide backend/framework and queue adapter; key encryption and master-key handling; resource/retry/retention limits; atomic creation/enqueue boundaries; signing/submit crash reconciliation; nonce coordination; monitoring reorg and alert grouping policies; transaction acquisition and trace support. These are **UNRESOLVED**, not confirmed infrastructure. See [database decisions](../05-Data/Database-Design.md), [security](Security-Architecture.md), and [runtime](Runtime-Architecture.md).

Editable diagrams are in [architecture diagrams](../08-Diagrams/Architecture/README.md).

## Second-pass technical completion

The [atomicity and recovery review](Atomicity-and-Recovery-Review.md) makes deployment, approval, key replacement, monitoring reorg and deletion boundaries explicit. Its mechanisms remain PROPOSED. The baseline runtime and logical ownership boundaries are unchanged.
