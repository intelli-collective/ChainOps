# ADR-025 — Deployment lifecycle: attempt boundary, Registry versions, key replacement

## Status
Accepted (owner, 2026-12-03, Gate 1). Starting values to confirm in the week-1 spikes: gas buffer 1.2, fee factor 2 (rule 8). No open sub-choices.

## Context
Terms used here:
- **Deployment attempt** ("attempt"): one stored try to deploy one artifact from one approved run to one environment. It is created only after the preflight passes.
- **Preflight**: the synchronous checks the server runs when the user presses "Deploy now".
- **Nonce**: the per-wallet transaction counter on the chain.
- **Raw signed transaction**: the signed bytes that are broadcast; its hash is the transaction hash.
- **Registry entry**: one row of the Contract Registry for one confirmed, registered deployment.
- **Family**: the group of Registry entries that supersede each other.
- **Wallet generation**: a counter that increases each time a Sepolia key is replaced.

Requirements and decisions:
- One run-level approval for every target; M2 never approves; Deployment Request approval does not exist (BR-006, BR-022, invariant "M4 is the only approval owner", RC-08; CONFLICT-1 resolved 3 Dec 2026: F7-A stands).
- Rejected, failed or blocked runs never deploy (BR-007). Test-only artifacts never deploy; fingerprints are immutable (BR-004).
- Balance must cover maximum cost; constructor values are immutable (BR-009, FR-M2-012).
- Hash alone is not success; one idempotent Registry record after confirmations; Registry sync retried without redeploying (BR-011). Versions never overwritten; newer supersedes; Local reset marked (BR-012).
- Ambiguous broadcast blocks another attempt until reconciled; never blind-retry (BR-019). Permission re-checked before signing (BR-020).
- Archive refused while an attempt is Pending or Unknown (BR-023).
- Owner decisions: [Gate1 OQ-32, 2026-12-03] attempt boundary (preflight on "Deploy now", no edit, no cancel, worker re-check failure → Failed "Blocked before signing"); [Gate1 OQ-26, 2026-12-03] Registry version per family; [Gate1 OQ-29, 2026-12-03] key replacement refused while Pending/Unknown, old key retired; [Gate1 OQ-08] viem 2.x (ADR-014).

## Decision

### 1. No deployment approval (DECIDED)
1.1. A deployment needs the run's single approval (ADR-022). There is **no Deployment Request approval**, **no deployment self-approval** and **no per-environment approval**.
1.2. M2's "Review and deploy" step is a confirmation by the user plus the backend preflight. M2 never creates or changes approval data.

### 2. When an attempt is created; no edit, no cancel (DECIDED [Gate1 OQ-32])
2.1. On **"Deploy now"** the server runs the preflight **synchronously**. All failing checks are returned together. Checks:
- permission `deployment.request` (PM or Developer of the project, BR-020) and project Active;
- run outcome **Passed** and branch `main` (M1 read);
- artifact belongs to the run and Kind = **Deployable**; fingerprint re-verified (`m1.artifacts.getDeployableArtifact`, ADR-026 rule 9);
- environment belongs to the project; network Local Hardhat or Sepolia; RPC chain ID matches 31337 / 11155111 (environment connection not "Wrong chain", ADR-026 rule 11);
- M4 gate `checkRunForTarget` allowed (ADR-022 rule 8): Local needs Approved (any source), Sepolia needs Approved + Human;
- balance ≥ maximum cost (rule 8);
- no Pending or Unknown attempt on the same wallet (BR-019).
2.2. **Preflight failure stores nothing**: no attempt, no audit row. The user sees the reasons.
2.3. **Preflight success**, in one transaction: lifecycle check (shared lock on the project, ADR-024 rule 2.2) → create the attempt with status **Pending**, stage **Queued**, the frozen constructor arguments, value, fee caps, artifact ID, environment ID, wallet address and **wallet generation** → audit `m2.deployment.requested` → enqueue `m2.submit-deployment` (queue name style per ADR-008).
2.4. Attempts **can't be edited**. There is **no cancel** in MVP.
2.5. The submit job **re-checks** every preflight check (including the requester's permission, ADR-020 job re-check, and the M4 gate) immediately before signing. If any fails, the attempt ends **Failed** with failure reason **Blocked before signing** (with a detail code, e.g. `APPROVAL_REJECTED`, `PERMISSION_REVOKED`). It stays in history (FR-M2-043).

### 3. Stored deployment status (routine, [Gate1 routine, IMP-M2-001])
3.1. `status` = **Pending | Confirmed | Failed | Unknown** (S-REQ names; Unknown is shown as "Unknown / Reconciliation Needed" and is never shown as Failed).
3.2. While Pending, `stage` = **Queued | Submitted | Confirming**.
3.3. When Failed, `failure_reason` = **Reverted | Blocked before signing | Signing failed | Dropped or replaced**. A refusal by M2's re-check **or** by the signer's own checks is "Blocked before signing" (ADR-017 rule 3.4). "Signing failed" is only a technical failure (for example decryption failed or signer unavailable).
3.4. Lists show Pending, Confirmed, Failed and Unknown. Detail pages also show the stage (FR-M2-034).
3.5. "Deployment submitted" stays a separate audit event (`m2.deployment.submitted`).

```mermaid
stateDiagram-v2
    state "Pending: Queued" as Queued
    state "Pending: Submitted" as Submitted
    state "Pending: Confirming" as Confirming
    state "Unknown / Reconciliation Needed" as Unknown
    [*] --> Queued: preflight passed on Deploy now (attempt created, audited, job queued)
    Queued --> Failed: worker re-check failed (reason Blocked before signing)
    Queued --> Failed: signer refused a check (reason Blocked before signing, ADR-017)
    Queued --> Failed: technical signing failure (reason Signing failed)
    Queued --> Submitted: signed tx stored, then broadcast
    Submitted --> Confirming: successful receipt, not enough confirmations
    Confirming --> Confirmed: required confirmations reached (Local 1, Sepolia 2)
    Submitted --> Failed: reverted receipt (reason Reverted)
    Confirming --> Failed: reverted receipt (reason Reverted)
    Submitted --> Unknown: outcome unclear (timing per LATER-M2-001)
    Confirming --> Unknown: outcome unclear
    Unknown --> Confirmed: reconciliation finds confirmed receipt
    Unknown --> Failed: reconciliation finds revert, or nonce used by another tx (Dropped or replaced)
    Confirmed --> [*]
    Failed --> [*]
```

### 4. Nonce, signing, sending and crash recovery (routine, [Gate1 routine, IMP-M2-003])
4.1. Submissions are **serialized per (chain ID, wallet address)**. Local Hardhat account #0 is shared by every project on the same node, so the key is never the environment ID. The queue mechanism is in ADR-008; the signer boundary and nonce ownership (M2 allocates, M1 only signs) are in ADR-017.
4.2. Steps in the submit job: re-check (rule 2.5) → nonce = the wallet's pending transaction count → write the nonce on the attempt → `signTransaction` (M1) → **store the raw signed transaction, its hash and nonce before broadcast** → broadcast → stage Submitted, audit `m2.deployment.submitted`.
4.3. After a crash: if a raw signed transaction is stored, **rebroadcast the same bytes** (same hash). Never sign again for that attempt.
4.4. Node replies "already known" or "nonce too low" → reconcile by hash. Hash not found and the nonce used by another transaction → Failed, reason Dropped or replaced.
4.5. Never broadcast a second, different creation transaction while an attempt is Unknown (BR-019). Idempotency anchor = attempt ID.
4.6. Confirmation uses the shared helper: c = head − b + 1 ≥ N (ADR-023 rule 4).

### 5. Local Hardhat reset detection (routine, [Gate1 routine, IMP-M2-005])
5.1. At registration, store the deployment block number and block hash.
5.2. An entry is **reset** when any holds: the code at the address is empty; the block hash at that number differs; the chain height is below the deployment block.
5.3. Checked before each Local deployment, when the Registry or contract page loads, and when M3 reports a chain regression.
5.4. "Local network reset" overrides Active and Superseded and is final for that entry. The next deployment creates a new Active entry in the same family. M3 pauses the watcher (reason "Local network reset", ADR-023). The dashboard never shows a reset entry as the latest release (ADR-027).

### 6. Registry sync status, Registry lifecycle and handoff (routine, [Gate1 routine, IMP-M2-007])
6.1. `registry_sync_status` = **Sync Pending | Registered | Sync Failed**, a field on the attempt, empty until Confirmed.
6.2. The Registry entry is created **only when sync succeeds**, idempotently (unique per attempt ID: replaying the same confirmed deployment returns the existing entry). Its lifecycle status = **Active | Superseded | Local network reset** (D-STATE-004).
6.3. Sync failure → Sync Failed and a retry of **sync only**, never a redeploy (BR-011).
6.4. In the transaction that sets Registered, M2 enqueues the M3 handoff when the environment's watcher setting is on (ADR-023 rule 9).
6.5. Deployment status, Registry sync and watcher state are independent dimensions (BR-018).

### 7. Registry version and family (DECIDED [Gate1 OQ-26])
7.1. Family = **(project, environment, contract name)**. A Sepolia deployment never supersedes a Local entry.
7.2. The **system assigns** v1, v2, … per family at registration, in the registration transaction, with a unique key (family, version). Users don't type versions.
7.3. In the same transaction, the family's previous **Active** entry becomes **Superseded**. Entries in "Local network reset" stay as they are. Versions are never reused or overwritten (BR-012).
7.4. An optional free-text display label may be added later (LATER-M2-009).

### 8. Fee model and maximum cost (routine, [Gate1 routine, IMP-M2-008])
8.1. EIP-1559 (type-2) transactions on both networks.
8.2. `gasLimit = estimate × 1.2`; `maxFeePerGas = 2 × baseFee + maxPriorityFeePerGas`; **maximum cost = gasLimit × maxFeePerGas + value**. The funding check uses maximum cost.
8.3. All amounts are integer wei, stored as `numeric` and sent in JSON as decimal strings (ADR-005). The UI shows ETH.
8.4. Non-payable constructors must have value 0 (BR-009).

### 9. Key replacement (DECIDED [Gate1 OQ-29])
9.1. Only Sepolia wallets have "Replace key". Local uses account #0 and has none (DEC-M1-011). Who may replace: the project PM (ADR-020).
9.2. **Refused** while any attempt for that environment is **Pending or Unknown** (`KEY_REPLACEMENT_BLOCKED`). M1 asks M2: `m2.attempts.hasUnresolvedForWallet(chainId, address)` (same name as ADR-017 rule 4.7). A Pending attempt in stage Queued counts (it is Pending).
9.3. On replacement, M1 generates the new key (worker job, ADR-016), marks the old wallet **retired**, increases the wallet generation and sets `replaced_at`. At most one active wallet per environment. Addresses are kept forever.
9.4. The old key stays **encrypted as "retired"**, never deleted and **never used to sign again**. The signer refuses a stale wallet generation (ADR-017). Retired keys are destroyed only by project or organization delete (ADR-024).
9.5. Audit `m1.wallet.key_replaced` with old and new addresses, never key material. Leftover test ETH is moved by hand.

## Accepts
IMP-M2-001, IMP-M2-002, IMP-M2-003, IMP-M2-004, IMP-M2-005, IMP-M2-007, IMP-M2-008, IMP-M1-010, IMP-S-020

## Options considered
- **Rejected alternative — F5 two-stage approval** (a Deployment Request approval after the run approval, with deployment self-approval and per-environment approval). Rejected by the owner on 27 Nov 2026 (F7-A) and **reconfirmed rejected on 3 Dec 2026** (CONFLICT-1). Why not: M2 must not build a second approval subsystem (RC-08); BR-006 says no separate approval per network or deployment.
- Cancel while Queued: adds a race between cancel and signing. Not in MVP (OQ-32).
- Store every wizard submission, including failed preflights: fills history and audit with things that never happened. Not chosen.
- Submitted as its own status next to Pending; Unknown as a flag: duplicates waiting states or hides a blocking condition. Not chosen.
- M2 keeps its own nonce counter: drifts from chain state (e.g. after a Local reset). Sign-and-send in one step: can't tell "never sent" from "sent". Not chosen.
- User-typed or repository-derived versions; a family across networks: extra input or mixed histories. Not chosen (OQ-26).
- Allow key replacement with pending attempts (re-sign or keep two usable keys): breaks BR-019 or complicates the signer. Not chosen (OQ-29).
- Legacy gasPrice transactions; no gas buffer: older format; fails on small estimate errors. Not chosen.

## Consequences
- Positive: one deployment at a time per wallet, crash-safe by design; clear status for archive and key-replacement checks; no approval logic in M2.
- Negative: users can't cancel a queued attempt; a stuck Unknown attempt blocks the wallet, key replacement and archive until reconciliation finishes.
- Errata: "PM-approved run", "PM other than the run initiator" (FR-M2-006/008, CAP-M2-001, FLOW-M2-001) are superseded (RCR-cand-M2-a).
- Follow-ups (LATER, M2 backlog): LATER-M2-001 Pending→Unknown timing and retry budget; LATER-M2-005 estimate freshness; LATER-M2-012 late receipts and reorg after Confirmed; LATER-M2-013 double-click handling; LATER-M2-014 Unknown/reconciliation audit and notification.

## Security notes
- The signer re-checks the persisted approval and source, chain ID, contract-creation shape, artifact fingerprint, wallet generation and nonce (ADR-017). Signing refusals and signed transactions are audited (ADR-028).
- Keys never leave M1; M2 receives only the raw signed transaction and hash.
- Constructor arguments and ABIs are untrusted input (ADR-021).
- Residual risk: an RPC provider could lie about receipts. Accepted for test networks; confirmations reduce it.

## Verification
- Integration test (Hardhat node): preflight failure stores nothing; success creates Pending/Queued + audit + job atomically.
- Test: revoke the approval (reject an auto-approved run) between request and submit → Failed "Blocked before signing".
- Test: kill the worker after storing the raw transaction and before broadcast → restart rebroadcasts the same hash; only one contract exists.
- Test: two projects deploy to Local at the same time → nonces never collide.
- Test: two confirmed deployments of the same contract name on Sepolia → v1 Superseded, v2 Active; a Local deployment does not affect them.
- Test: Replace key with a Pending or Unknown attempt → refused; after replacement the signer refuses the old generation.
- Spikes (week 1): Hardhat node restart changes block hashes (rule 5); type-2 transactions accepted on the stack's Hardhat node; viem computes the hash from the signed bytes before broadcast (ADR-014).

## Sources
- No library behaviour is relied on without a spike: ASSUMPTION that Hardhat node and Sepolia accept type-2 transactions and that the client library computes the transaction hash from raw signed bytes; both are verified in the week-1 spikes and in ADR-014 (viem 2.x).
- pg-boss queue policies (serialization per key): https://pgboss.io/api/queues (12.x docs, checked 2026-12-02), applied in ADR-008/ADR-017.
- Discovery: `discovery/P1-Modules.md` IMP-M2-001…005, 007, 008, IMP-M1-010; `discovery/P1-Security.md` IMP-S-020; `discovery/P1-Contracts.md` IMP-C-024, IMP-C-028, IMP-C-029.
