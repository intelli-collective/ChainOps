# M2 data responsibilities and contracts

**Baseline:** §11, pp21–22 is a logical starting point, not final SQL columns. Types, nullability, indexes, FK actions, retention durations and schema migrations are **UNRESOLVED**, except supported semantic constraints stated below. ABI/bytecode files and logs remain outside the database under M1 ownership.

| Entity | Owner and purpose | PDF baseline fields | Creation/update rules | Consumers and relationships |
|---|---|---|---|---|
| deployments | M2; each deployment attempt | id, project_id, run_id, artifact_id, environment_id, constructor_args, requested_by, status, tx_hash, error | Created for recorded attempt; exact creation boundary open. Constructor values cannot change after deployment. Every attempt remains in history; statuses/evidence can resolve uncertainty. | References M5 project/requesting user; M1 run/artifact/environment. M2 history; M5 dashboard/report; one successful attempt may supply Registry entry. |
| transactions | M2; chain submission/receipt evidence | id, deployment_id, hash, signer, chain_id, status, block_number, confirmations, gas_used, fee, receipt | Populated from submission and receipt/confirmation tracking; hash alone is not success. Retry/replacement persistence model open. | Links deployment and blockchain; M2 detail/history, M5 report; M3 transaction rules need transaction data but broader post-deployment collection belongs to M3. |
| registry_entries | M2; confirmed contract identity and version history | id, project_id, deployment_id, contract_name, version, address, network, status (active / superseded / reset) | One per confirmed deployment, never for revert/unconfirmed. Newer confirmed version supersedes old; Local reset marks affected entries. Historical identity is not overwritten. | References deployment → run/artifact/commit and ABI/bytecode. M3 watchers; M5 dashboard/report; contract evidence UI. |

## Behavior-required evidence beyond the preliminary columns

§6.4 requires approval reference, timestamps, gas used and fee in history. §6.5 requires artifact/run/commit, transaction, deployer/time and ABI/bytecode references in Registry context. Some may be obtained through joins rather than new Registry columns. **DERIVED:** preserve accessible references across those joins; do not invent denormalized columns as finalized. Constructor values are business immutable after deployment; exact immutability enforcement and audit payload are open.

## Logical relations

Project → many deployment attempts; run → many deployment attempts; attempt → selected artifact/environment; attempt → transaction evidence; confirmed attempt → one Registry entry; Registry entry → watchers and runtime context. One-entry-per-confirmed-deployment is a business invariant, not a claimed existing unique index. Transaction replacement multiplicity is unspecified, so no hard one-to-one transaction cardinality is asserted.

## Traceability example

ChainVault run #128/commit a3f9c2e → saved Escrow artifact/fingerprint → recorded constructor arbiter/environment → signed transaction/hash/receipt → confirmed Sepolia address 0x3f2a…9c1d → Escrow v1.4 Registry identity → M3 watcher/events → M5 release report. These are the PDF’s illustrative values (§1, p1), not live implementation records.

## Data classification and retention

Private keys are M1 secrets and never M2 data. RPC URLs are secret environment data. Constructor values, addresses, transaction hashes and receipts can be public blockchain content but their relationship to organization/project/actor remains access-controlled platform metadata. Classification is DERIVED from §2/§3/§5.6 isolation and secret controls. Every attempt and Registry history is retained; precise duration, project deletion behavior and artifact retention are unresolved (§12). Do not assert cascade deletes or an indefinite numerical retention policy.

## Agreed lifecycle and uniqueness semantics (2026-11-19)

- Deployment outcome, Registry synchronization and watcher health are separate dimensions. Deployment: `Pending`, `Confirmed`, `Failed`; `Unknown / Reconciliation Needed` is an internal recovery condition and must not be displayed as definite failure. Registry: `Sync Pending`, `Registered`, `Sync Failed`. Watcher: `Starting`, `Active`, `Failed`.
- A confirmed deployment is registered exactly once. Registration must be idempotent under repeated jobs and receipt replay. Use the stable deployment-attempt identity as the idempotency anchor; chain transaction hash plus chain ID is a natural duplicate-detection reference when available. This is a logical uniqueness requirement, not a finalized SQL index/schema.
- Registry persistence failure does not reverse blockchain success and does not authorize a new deployment. Retry the Registry write/synchronization for the same confirmed deployment only.
- Once Registry status is `Registered`, M2 emits the mandatory M3 monitoring-initialization handoff. M3 processing is asynchronous and does not block M2 completion.
