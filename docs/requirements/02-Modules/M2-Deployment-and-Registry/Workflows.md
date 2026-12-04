# M2 workflows

All steps below are specification-supported; exact endpoint transport and stored intermediate states remain open. A workflow identifier names a business operation, not an extra persisted lifecycle.

## FLOW-M2-001 — Prepare a deployment

**Objective/actor:** project PM/Developer selects validated deployment inputs. **Preconditions:** active PM/Developer membership in the selected project, recorded Passed run/artifact, PM approval attached to that Pipeline Run, and supported M1 environment. **Trigger:** Release (CD) Pipelines → New deployment.

1. M2 presents eligible run/Deployable contract selection using M1 run/artifact and M4 approval.
2. M2 reads M1 environment summary (rule, confirmations, status, wallet balance); actor selects Local or Sepolia.
3. M2 builds constructor form from ABI and validates values as entered.
4. M2 obtains cost/funding evidence; show estimate, maximum, balance/after, value. Under maximum balance blocks and offers top-up amount/address/copy/faucet/refresh.
5. M2 Review displays immutable commit/artifact fingerprint plus environment/wallet/values/gas/checks; actor invokes Deploy now.

**Data passed:** project/actor, run/artifact/environment references, constructor values and reviewed transaction context. **Success:** a deployment attempt is prepared; this is not chain confirmation. **Approval:** the Pipeline Run must already be approved by an authorized PM other than the run initiator, regardless of Local/Sepolia target. Network is selected after run approval and must be allowed by Release Policy. The same approved run/artifacts may be deployed repeatedly to any permitted target; each deployment is a separate attempt with independent preflight. **Recovery:** fix invalid parameters or fund test ETH/refresh. Missing/blocked/rejected evidence must prevent signing. **Evidence:** §§6.1/6.2/10.1 pp8/19; §§8.4/8.5 p16.

## FLOW-M2-002 — Execute submission

**Objective/actor:** M2 worker safely submits a creation transaction for an authorized project deployment attempt. **Trigger:** shared-queue submit job. **Preconditions:** selected request context and M1/M4/M5 contracts available.

1. M2 worker claims work using M1 shared queue.
2. M5 membership check and M1/M4 evidence confirm current project membership/PM-or-Developer role, approved Pipeline Run, Passed outcome, matching fingerprint, policy-allowed target and sufficient balance.
3. M2 builds creation transaction (saved bytecode + encoded constructor values, gas, nonce).
4. M1 signTransaction decrypts internally; only M2 worker may call it. M2 never receives key.
5. M2 sends through environment RPC, saves hash and Submitted evidence; calls M5 requested/submitted audit.
6. M2 confirmation work continues through the queue.

**Success:** submitted transaction with evidence, no Registry success yet. **Recovery:** block with reason before sending; temporary failures/restarts require no-duplicate retries, and ambiguous sends must be reconciled. **State:** Submitted/Pending term unresolved; never equate with Confirmed. **Evidence:** §§5.6/5.7/6.3/10.2/10.3 pp7–9/19.

## FLOW-M2-003 — Confirm or reconcile

**Objective/actor:** M2 confirmation worker resolves chain result. **Preconditions:** submitted/possibly-submitted attempt and target network. **Trigger:** confirmation/recovery job.

1. Query receipt/confirmation evidence through RPC.
2. Absent receipt after a potentially successful broadcast is `Unknown / Reconciliation Needed`, not Failed. Until reconciliation determines the outcome, another deployment attempt for that unresolved operation is blocked. A hash alone is not confirmation.
3. Reverted receipt becomes Failed with reason; keep attempt and create no Registry entry.
4. Successful receipt waits for Local 1 or Sepolia 2 confirmations; record address/receipt/gas/fee.
5. Confirmed success enters FLOW-M2-005. M5 records confirmed/failed audit and notifies deployer plus PMs.
6. Unknown, dropped/replaced or interrupted work reconciles against chain before another attempt; queue retries cannot duplicate deployment/Registry records. Retry only when reconciliation establishes that the prior deployment did not occur or a definite failure permits a new attempt.

**External system:** supported EVM RPC; browser presence is not required for background completion. **Success:** confirmed contract or resolved failure; uncertainty stays explicit. **Evidence:** §§6.3/6.6/10.1/10.4 pp9/19–20.

## FLOW-M2-004 — Inspect/repeat a deployment attempt

**Actor:** authorized project reader; PM/Developer for a new attempt. **Trigger:** open history/detail. M2 reads preserved run/artifact/environment/constructor/transaction/gas/fee/deployer/approval/timestamps, exposes report evidence, and keeps all old attempts. A repeat deployment starts FLOW-M2-001 and must satisfy current eligibility and project authorization. An unresolved Unknown blocks another attempt until reconciliation. **Data changes:** none for viewing; a repeat creates separate attempt. **Failure:** forbidden scope, missing evidence or unresolved prior outcome. **Evidence:** §§6.4/6.6/9.9 pp9/18.

## FLOW-M2-005 — Register confirmed identity and maintain history

**Actor/trigger:** M2 confirms a successful deployment; later confirmation of a newer version or Local chain reset. **Preconditions:** confirmed receipt/address and traceability references. M2 creates one Registry entry, retaining ABI/bytecode references and run/commit/deployment identity. Registration is idempotent: replaying the same confirmed deployment resolves to the existing record. If persistence fails, retry Registry synchronization only; never redeploy. A newer confirmed version becomes Active; older becomes Superseded without overwriting. Local reset marks affected entries Local network reset. After Registry status becomes Registered, M2 sends the stable deployment identity to M3 for asynchronous watcher start when the environment's watcher setting is on (default on; C-04); M5 consumes Registry for dashboard/report. **Recovery:** duplicate jobs do not duplicate entries; failed/unconfirmed attempts never register. **Unresolved:** version-family key, reset detector and persistence atomicity. **Evidence:** §§2/6.5/6.6/7.1/10.2 pp2/9–10/19. (Updated Dec 2026 — RC-11, E-0375; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))

## FLOW-M2-006 — Inspect contract provenance and runtime context

**Actor/trigger:** project reader opens selected Registry contract. M2 composes durable identity/compiler/ABI with M3 recent events and operational monitoring health, and M5 release report link. Preserve contract/network/release context and access at each destination. No watcher is implied by viewing. **Failure:** missing artifact/no watcher/unavailable monitoring or reset must remain distinguishable from security assurance. Exact absent-data UI is unresolved. **Evidence:** §§6.5/7.3/9.9 pp9/12/18.


Current agreed decisions in [confirmed shared invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern this workflow: an Approved run (one run-level decision; automatic for Local only, BR-022) is required for every target; no per-network/per-deployment approval; ambiguous broadcast blocks redeployment until reconciliation; Registry retry is sync-only; the M3 watcher handoff is asynchronous after Registered when the environment's watcher setting is on. (Updated Dec 2026 — RC-02/RC-11, E-0376; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
