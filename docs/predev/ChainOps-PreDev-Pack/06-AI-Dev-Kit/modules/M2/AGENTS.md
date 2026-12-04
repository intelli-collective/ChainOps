<!-- Repo path: apps/api/src/modules/m2-deployment/AGENTS.md -->
# M2 Deployment & Registry — agent instructions

Owner: Member 2 `<GITHUB_USER_M2>` · Backup: `<GITHUB_USER_BACKUP_M2>` · Nest module `DeploymentModule` · DB schema `deploy`.
UI code: `apps/web/src/features/m2-deployment/` (its `AGENTS.md` points here). Root rules in `/AGENTS.md` always apply. Paths are from the repo root.

## Scope
"Deploy now" wizard and preflight; deployment attempts (nonce, signing via M1, broadcast, confirmation, reconciliation of Unknown); Local Hardhat reset detection; Contract Registry (versions, supersession, sync status); contract evidence page; handoff to M3 monitoring.
There is **exactly one approval, on the run** (M4). M2 never asks for or stores a deployment approval (Jobs-and-Events §5).

## Owned shared tables (Shared-Tables §7)
`deploy.deployments` (T-28, attempts + signing journal + Registry sync), `deploy.transactions` (T-29), `deploy.registry_entries` (T-30).
Module-private: attempt status history (LATER-M2-008).

## Interfaces (Contract-Catalogue §2; types in `packages/contracts/src/m2/`)
Provides:
- C-021 Deployment submit job and nonce serialization · C-022 Attempt read port for M1 (`isAwaitingSignature`).
- C-024 Local-reset / chain-regression report (with M3) · C-026 Registry reads and release evidence · C-034 dashboard summary reads (M2 part).
Consumes:
- M1: C-006 queue, C-007 run reads, C-017 artifacts, C-018 environment and wallet reads, C-019 RPC client factory, C-020 signer (submit handler only).
- M4: C-011 `getRunGovernance`, C-013 `checkRunForTarget` (the deployment gate).
- M3: C-023 `m3.init-watcher` handoff (you produce it), C-025 watcher state reads.
- M5: C-001, C-002, C-003, C-004, C-005, C-027 archive, C-029 org delete, C-030 member removal re-check. C-036 helpers.

## Queues and events it produces (Jobs-and-Events — exact names)
- Queues (M2 handles): `m2.submit-deployment`, `m2.confirm-deployment`, `m2.sync-registry`, `m2.reconcile-deployment`, `m2.check-local-reset`.
- Queues M2 sends to M3: `m3.init-watcher` (on Registered, only if the environment's watcher setting is on), `m3.stop-watcher` (supersession, Local reset).
- Audit (4): `m2.deployment.requested`, `m2.deployment.submitted`, `m2.deployment.confirmed`, `m2.deployment.failed`.
- Notifications: `deployment.confirmed`, `deployment.failed`.

## Requirements (S-REQ, `docs/requirements/`)
- FR-M2-001 … FR-M2-059. BR-006…BR-012, BR-018, BR-019, BR-020, BR-022, BR-023.
- Features: M2.1.F01–F03 preparation · M2.2.F01–F02 execution, confirmation · M2.3.F01 history · M2.4.F01–F02 Registry, contract evidence.
- ACs: one row per feature in `Acceptance-Criteria.md` + failure-injection list. Folder: `docs/requirements/02-Modules/M2-Deployment-and-Registry/`.
- Main ADRs: 014 (viem), 017 (signing, nonce), 022 rule 8 (gate), 023 rule 9 (handoff), 025 (deployment lifecycle), 027.

## State machines and enums (names only — Shared-Enums-and-States)
SM-7 Deployment attempt (status + stage), SM-8 Registry sync, SM-9 Registry entry lifecycle. Enums: `DeploymentStatus`, `DeploymentStage`, `DeploymentFailureReason`, `ReceiptStatus`, `RegistryStatus`, `RegistrySyncStatus`, `Network`; reads M4's `GateDenialReason`, `ApprovalSource`; shows M3's `WatcherState` via the DEC-M2-013 mapping (C-025).

## Permission actions you enforce
`deployment.request` (re-checked for the requester right before signing, ADR-029 R-12), `deployment.retrySync`. System actions per Permission-Catalogue §5.

## Deferred decisions
`docs/predev/07-Development-Plan/Deferred-Decisions/M2.md`.

## Tests expected
- Every route: permission denied + archived project (TST-09). Every handler: delivered twice → one effect (TST-08).
- Contract suites for C-021/C-022/C-026 against real + stand-in `apps/api/test/support/stand-ins/m2/` (TST-11).
- Crash tests: crash after signing before broadcast → rebroadcast the **same** bytes, never re-sign; crash after broadcast → confirm finds the receipt (ADR-017 rule 4, ADR-025 rule 4).
- "Member removed after Deploy now" → submit refuses; archive race → no deployment starts (R-14).
- Two attempts on one wallet run strictly one after another (SP-10 result). Chain tests on `hardhat-node` only (TST-12).

## Module rules and pitfalls
1. Deployment gate = M4's `checkRunForTarget`; never read `governance.*` tables. Sepolia needs a **human** approval; System approval is Local only (ADR-022 rule 8).
2. Store `raw_signed_tx` before broadcasting. "Signed, not yet broadcast" = status `pending`, stage `queued`, `raw_signed_tx` set (ADR-029 R-03). There is no `signed` stage.
3. Nonce serialization key is `<chainId>:<wallet>`. An expected business refusal **completes** the job; only technical failures retry or block (ADR-029 R-16).
4. Only `jobs/submit-deployment.handler.ts` (PROPOSED path) imports the signer entry point (ADR-017 rule 1.3). It also calls `permissions.forJob(payload, 'system.deployment.submit')` and re-checks the requester with `deployment.request`.
5. ABIs and constructor arguments are untrusted input: strict Zod schemas with size and depth limits (ADR-021).
6. Wei, gas, fees, nonces, block numbers: `bigint` in code, decimal strings in JSON (ADR-005). Network code is `local_hardhat` / `sepolia` exactly (ADR-029 R-02).
7. Unknown/reconciliation steps are not audited in MVP (ADR-028 rule 4.3); the final outcome is.

## Stop and ask (in addition to root §8)
- Any change to the attempt state machine, confirmation counts, fee/gas-cap formula or reconciliation budget.
- Anything that could sign or broadcast twice, or that changes what the signer is asked to sign.
- A change to the `m3.init-watcher` payload or idempotency key (C-023, M3 approves).
- Adding any "deployment approval" concept.
