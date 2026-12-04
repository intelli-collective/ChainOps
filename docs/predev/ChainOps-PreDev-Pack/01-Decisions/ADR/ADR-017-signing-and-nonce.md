# ADR-017 — Signing boundary, signer checks and nonce coordination

Status: Accepted (owner, 2026-12-03, Gate 1). OPEN parts: the gas-limit cap value (DEC-M2-007, M2-owned; safe default in rule 3.2-8); the full crash/reconciliation journal (DEC-M2-003) is M2-internal and stays in ADR-025 / the M2 backlog within the boundary set here. · **Amended by ADR-029 (3 Dec 2026)**

Terms used here:
- **Signer**: M1's in-process function that decrypts a deployer key and signs one transaction.
- **Persisted approval**: the run's approval state and source as stored in M4's tables — never a UI flag or a cached copy.
- **Nonce**: the per-account transaction counter on the chain. Two transactions with the same nonce conflict.
- **Contract-creation transaction**: a transaction with no `to` address whose `data` is the contract's creation bytecode plus encoded constructor arguments.
- **DI token**: the name under which NestJS dependency injection provides a service.

## Context

- Requirements: BR-004, BR-006, BR-007, BR-010, BR-019, BR-020, BR-022, BR-023; FR-M1-053/056/070/071, FR-M2-006, FR-M2-022…031, FR-M2-037…039; NFR-007, NFR-010, NFR-014, NFR-020; DEC-M1-005, DEC-M1-006, DEC-M1-011, DEC-M1-013, DEC-M1-018, DEC-M2-003, DEC-M2-007; INT-010, INT-012, P-CMD-005, XMOD-002.
- Fixed constraints (§1.3): signing is server-side, through M1 only, called only by M2's deployment worker; the signer trusts only the persisted approval state; only `main` runs are approved or deployed; Local Hardhat (31337, account #0) and Sepolia (11155111) only.
- Security-Architecture: "Signing function becomes general transaction oracle" and "Submission retry duplicates deployment".
- Gate 1: **exactly one approval, on the run; no Deployment Request approval**; `approval_status` + `approval_source` (Human/System), System = Local only (OQ-20); approval data only in M4-owned tables; attempt is created at "Deploy now", worker re-check failure → Failed "Blocked before signing" (OQ-32); key replacement refused while Pending/Unknown (OQ-29, ADR-025); release branch is always `main` (OQ-27); new audit events "signing refused", "transaction signed" (OQ-38); viem 2.x (OQ-08) [Gate1, 2026-12-03].

## Decision

### 1. Signer boundary (IMP-S-021, IMP-C-027)
1.1 The signer provider lives in an M1 `SignerModule`. It is registered **only in the worker app**, and imported **only** by M2's deployment-submit module. The api app never registers it, so injecting it there fails at boot. The api never has `CHAINOPS_WALLET_KEY` (ADR-016).
1.2 The DI token is **not** exported from M1's public index. It is exported from a separate entry point `@chainops/m1/signer-internal`.
1.3 An ESLint `no-restricted-imports` rule allows that entry point only from the M2 deployment-submit job handler folder inside `apps/api/src/modules/m2-deployment/` (exact path follows the scaffold spec). CI runs it as a required check (ADR-011).
1.4 Runtime check: the signer requires a `SignerCallContext` whose `deploymentAttemptId` names an M2 attempt that is waiting for a signature (M1 asks M2's read-only port `m2.attempts.isAwaitingSignature(id)`).
1.5 The signer has no network endpoint. Run containers can never reach it.

### 2. Interface (IMP-C-026)
```ts
signTransaction(environmentId: string, tx: UnsignedCreationTx, ctx: SignerCallContext): Promise<SignedTx>

type UnsignedCreationTx = { chainId: number; nonce: number; data: Hex; value: WeiString;
  gas: string; maxFeePerGas: WeiString; maxPriorityFeePerGas: WeiString }   // no `to`
type SignerCallContext = { deploymentAttemptId: string; runId: string; artifactId: string;
  expectedWalletAddress: Address; walletGeneration: number; actorUserId: string; correlationId: string }
type SignedTx = { rawTransaction: Hex; txHash: Hex; from: Address }       // never key material
```
2.1 Synchronous in-process call from the M2 submit job. It keeps the spec-confirmed name and two parameters; the third parameter is the "reviewed trusted internal context" P-CMD-005 allows.
2.2 Errors are thrown typed (`SignerError` with `code`): `ENVIRONMENT_NOT_FOUND`, `ATTEMPT_NOT_AWAITING_SIGNATURE`, `PROJECT_ARCHIVED`, `APPROVAL_NOT_VALID`, `APPROVAL_SOURCE_NOT_ALLOWED`, `RUN_NOT_MAIN`, `CHAIN_MISMATCH`, `NETWORK_NOT_ALLOWED`, `NOT_CONTRACT_CREATION`, `ARTIFACT_MISMATCH`, `VALUE_NOT_ALLOWED`, `GAS_LIMIT_EXCEEDED`, `NONCE_MISMATCH`, `WALLET_MISMATCH`, `DECRYPTION_FAILED`, `SIGNER_UNAVAILABLE`. Codes go into Error-Codes.md in Phase 3.

### 3. Checks right before signing (IMP-S-022, IMP-C-028)
3.1 M2 preflight checks first (ADR-025). The signer then **re-reads persisted state itself** and refuses unless all checks pass. It does not trust M2's preflight.
3.2 The signer refuses unless:
1. The attempt exists, belongs to `environmentId`, and is waiting for a signature (no signed transaction stored yet).
2. The project is not archived (BR-023; `assertProjectActiveInTx`, ADR-020).
3. M4's deployment-gate query `m4.gate.checkRunForTarget(ctx, {runId, targetNetwork})` (ADR-022 rule 8), which reads M4-owned persisted rows and never caches, returns `allowed: true`: `approval_status = Approved`; if `approval_source = System`, the target is Local Hardhat (chain 31337); Sepolia requires `approval_source = Human` (BR-022). Rejected, Pending or empty → refuse (BR-007). The gate's `denialReasons` are copied into the refusal audit.
4. The run's branch is `main` (OQ-27, DEC-M4-005) — covered by the gate's `NOT_RELEASE_BRANCH` reason; the signer does not re-implement it.
5. `tx.chainId` equals the environment's chain ID, and the network is Local Hardhat or Sepolia.
6. No `to` (contract creation only).
7. `tx.data` starts with the creation bytecode of the artifact `ctx.artifactId`, which is Kind **Deployable**, belongs to `ctx.runId` and this project, and whose stored file's SHA-256 is **recomputed now** and equals the recorded fingerprint (one documented hash function shared with M2, ADR-026).
8. `value` is 0 unless the constructor is payable. The gas limit is at or below the cap (DEC-M2-007; until M2 sets it, PROPOSED default = the latest block gas limit of that chain).
9. `tx.nonce` equals the nonce M2 journaled on the attempt (rule 4).
10. The wallet address and generation equal `ctx.expectedWalletAddress` / `ctx.walletGeneration` and the generation is current (not retired).
3.3 Split of work (IMP-C-028): M1 exports `artifacts.getDeployableArtifact(ctx, artifactId) → {artifactId, runId, projectId, kind, sha256, creationBytecode, abi}` or `ARTIFACT_INTEGRITY_FAILED` / `NOT_DEPLOYABLE`; it re-hashes before returning. M2 checks kind/run/project with it in preflight; the signer repeats check 7 itself.
3.4 On refusal: throw the typed error; write audit event **"signing refused"** (reason code, attempt, environment, actor; no key data); M2 ends the attempt as **Failed "Blocked before signing"** (OQ-32).
3.5 On success: decrypt the key (ADR-016), sign with viem, zero the key buffer, return `SignedTx`; write audit event **"transaction signed"** (attempt, tx hash, from, chain ID).

### 4. Nonce and per-wallet serialization (IMP-C-029, IMP-S-023)
4.1 **M2 allocates the nonce**, not the signer. M1 only signs and verifies.
4.2 Serialization key = `<chainId>:<walletAddress>` — not the environment ID — because every project's Local environment shares account #0 on the same hardhat-node.
4.3 M2 submit jobs use a pg-boss queue with policy `key_strict_fifo` and `singletonKey = <chainId>:<walletAddress>` (queue name per ADR-008). A **technically** failed or retrying job for a key blocks that key's later jobs — intended: an unresolved attempt must block its wallet (ASSUMPTION, pg-boss spike). An expected refusal ("Blocked before signing") is recorded as the attempt's outcome and **completes** the job, so it never blocks the key (ADR-008 rule 17).
4.4 Order inside the submit job:
   a. re-check permission for the actor (ADR-020 rule 6) and preflight;
   b. in one DB transaction, write the attempt's nonce and intent;
   c. call `signTransaction`;
   d. in one DB transaction, store `rawTransaction`, `txHash` and nonce on the attempt (state "signed");
   e. **only then** broadcast through `m1.rpc.clientFor(ctx, envId, 'deploy')`.
4.5 After a crash: reconcile by stored hash, or rebroadcast the **same stored bytes**. Never re-sign an attempt that may have been sent with a new nonce (BR-019). Exact journal fields and Unknown timing stay with M2 (DEC-M2-003, ADR-025).
4.6 Same input gives the same signature (RFC 6979 deterministic ECDSA in viem's curve library — ASSUMPTION), but M2 must still never re-sign once bytes are stored.
4.7 Key replacement is refused while M2 reports an unresolved attempt for that wallet (`m2.attempts.hasUnresolvedForWallet(chainId, address)`) — rule owned by ADR-025. Local has no key replacement (DEC-M1-011).

## Accepts
IMP-S-021, IMP-S-022, IMP-S-023, IMP-C-026, IMP-C-027, IMP-C-028, IMP-C-029

## Options considered
- **Boundary:** convention only (fails silently); separate signer process/service (stronger, but one more service — LATER trigger: a second consumer of signing or a need for hardware key storage); Nest encapsulation alone (blocks the api, not other worker modules).
- **Interface:** exactly two parameters (cannot carry attempt/artifact/generation for checks); a renamed `signDeployment` (breaks a spec-confirmed name).
- **Checks:** trust M2's preflight (one M2 bug = arbitrary signing); compare stored SHA-256 column only (misses on-disk tampering).
- **Nonce:** signer allocates (mixes M2's crash protocol into M1); RPC "pending" nonce with no serialization (collisions between two deployments, especially on shared account #0); broadcast first, store hash after (loses the identity of a crashed send).

## Consequences
- Positive: the signer can only produce contract-creation transactions for approved, fingerprint-checked, Deployable artifacts on the right chain. Crashes never create a second contract.
- Negative: an M1 → M2 read port (reverse dependency, read-only). Deployments on one wallet run one at a time; Local deployments of all projects queue behind each other.
- Follow-ups: DEC-M2-003 journal fields and Unknown timing (M2 backlog); gas cap value (DEC-M2-007).

## Security notes
- Residual: a bug in both M2 preflight and the signer at once; worker compromise (keys reachable in memory). Local account #0 is public — Local deployments are not a security boundary; that is why hardhat-node is unreachable from runs (ADR-015).
- The signer never returns, logs or audits key material, and never accepts `to`.

## Verification
- Unit tests, one per refusal row in rule 3.2, each asserting the error code and a "signing refused" audit event; plus: auto-approved run → Local signs, Sepolia refused; human-approved → both sign; rejected after auto-approval → both refused.
- Architecture test: ESLint rule fails on an import of `@chainops/m1/signer-internal` from any other path; api app boot test shows the signer token does not resolve.
- Crash tests (Security-Architecture row): kill the worker after step 4.4b, after 4.4c and after 4.4d → recovery produces at most one contract and no new nonce for a stored transaction.
- Concurrency test: two projects deploy to Local at the same time → nonces are sequential, no collision.
- pg-boss spike confirms `key_strict_fifo` blocking behaviour.

## Sources
(checked 2026-12-02; reused from P1-Contracts)
- NestJS module encapsulation: https://docs.nestjs.com/modules (NestJS 11 docs).
- ESLint `no-restricted-imports`: https://eslint.org/docs/latest/rules/no-restricted-imports (ESLint v10.16.0 docs).
- pg-boss `key_strict_fifo`: https://pgboss.io/api/queues (12.x docs).
- viem accounts: https://viem.sh/docs/accounts/privateKey (viem 2.58.8 on npm).
