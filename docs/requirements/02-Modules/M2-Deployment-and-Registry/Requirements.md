# M2 requirement ledger

All rows are **SPEC-CONFIRMED** obligations extracted from the finalized PDF, with ambiguity retained. Full machine-readable rows are in the shared traceability package; the source catalog is supplied to the package builder.

| Requirement | Feature | Statement | PDF source | Acceptance implication / ambiguity |
|---|---|---|---|---|
| FR-M2-001 | M2.1.F01 | Only project PMs and Developers may deploy an eligible run. | §6.1;3, pp3,8 | Backend denies deployment unless the actor is an active PM/Developer member of the selected project; access to another project or organization alone is insufficient.  |
| FR-M2-002 | M2.1.F01 | Reject deployment to networks other than Local Hardhat and Sepolia. | §6.1, pp8 | Unsupported network never reaches signing.  |
| FR-M2-003 | M2.1.F01 | Open the deployment wizard from Release (CD) Pipelines, New deployment. | §6.2, pp8 | The deployment entry point reaches the wizard.  |
| FR-M2-004 | M2.1.F01 | Select an eligible run and a Deployable contract from that run. | §6.2, pp8 | Selected artifact belongs to selected eligible run; Test only is rejected.  |
| FR-M2-005 | M2.1.F01 | Run approval and deployability are run-level; no Release Candidate or artifact state chain. | §10.1, pp18,19 | No per-artifact approval lifecycle is required or used.  |
| FR-M2-006 | M2.1.F01 | Deploy only a Passed run with Deployable artifact, matching fingerprint and PM-approved Pipeline Run; approval is required regardless of selected network. | §10.1, pp19 | All predicate clauses are checked before signing; Rejected/Blocked/Failed is an unconditional veto. Approval is run-level and not environment-specific (agreed 2026-11-19). |
| FR-M2-007 | M2.1.F01 | Approval decisions are supplied by Module 4 rather than made by Module 2. | §6.1;10.2, pp8,19 | Deployment consumes the M4 run approval without creating its own approval.  |
| FR-M2-008 | M2.1.F01 | Blocked, failed or rejected runs must never deploy. | §4;8.4;8.5, pp5,16 | Each prohibited run is rejected on backend for every target. The run must also have an authorized PM approval before any deployment. |
| FR-M2-009 | M2.1.F02 | The environment selection table shows deploy rule, confirmations, status and wallet balance. | §6.2, pp8 | Each listed target exposes all four context fields.  |
| FR-M2-010 | M2.1.F02 | Build the constructor parameter form from the contract ABI. | §6.2, pp8 | Changing selected contract changes fields according to its ABI.  |
| FR-M2-011 | M2.1.F02 | Validate constructor values as entered. | §6.2, pp8 | Invalid ABI constructor value produces feedback and blocks submission. UNRESOLVED: Detailed ABI type validation and messages unspecified. |
| FR-M2-012 | M2.1.F02 | Constructor values cannot change after deployment. | §6.2, pp8 | Recorded values remain unchanged for a deployed attempt.  |
| FR-M2-013 | M2.1.F02 | Contract owner/admin authority comes from constructor parameters; deployer wallet has no special power. | §6.5, pp9 | Escrow arbiter is the supplied constructor value; no platform-admin power is implied.  |
| FR-M2-014 | M2.1.F03 | Show estimated deployment cost as gas multiplied by gas price. | §6.2, pp8 | Displayed estimated cost corresponds to the specified product.  |
| FR-M2-015 | M2.1.F03 | Show maximum deployment cost at the gas cap. | §6.2, pp8 | Review distinguishes maximum cost from the estimate. UNRESOLVED: Gas cap/default and fee-market mechanics unspecified. |
| FR-M2-016 | M2.1.F03 | Show current wallet balance and balance after deploying. | §6.2, pp8 | Cost/funding exposes before and after balance.  |
| FR-M2-017 | M2.1.F03 | Show value sent; non-payable constructor value is zero ETH. | §6.2, pp8 | Non-payable deployment cannot send nonzero value.  |
| FR-M2-018 | M2.1.F03 | Block the cost/funding step if balance is below maximum cost. | §6.2, pp8 | Underfunded request cannot proceed to signing. UNRESOLVED: How payable value contributes to maximum cost needs definition. |
| FR-M2-019 | M2.1.F03 | An insufficient-funding block shows top-up amount and wallet address. | §6.2, pp8 | Underfunded state exposes the amount and destination for test ETH.  |
| FR-M2-020 | M2.1.F03 | Insufficient funding exposes Copy address, faucet link and Refresh balance. | §6.2, pp8 | All three recovery actions are available; refresh obtains updated funding evidence. UNRESOLVED: Copy feedback, faucet target and refresh error states unspecified. |
| FR-M2-021 | M2.1.F03 | Final review lists commit, artifact/fingerprint, environment, wallet, parameters, gas and checks before Deploy now. | §6.2, pp8 | The review presents the selected evidence before submission.  |
| FR-M2-022 | M2.2.F01 | Immediately before signing recheck current permission. | §6.3;10.1, pp8,19 | Revoked project permission after review blocks execution.  |
| FR-M2-023 | M2.2.F01 | Immediately before signing recheck run eligibility, run-level PM approval and current project authorization. | §6.3;10.1, pp8,19 | Changed/missing governance evidence blocks execution.  |
| FR-M2-024 | M2.2.F01 | Immediately before signing recheck artifact fingerprint. | §6.3;10.1, pp8,19 | Artifact tampering after review blocks execution.  |
| FR-M2-025 | M2.2.F01 | Immediately before signing recheck allowed environment and wallet balance. | §6.3, pp8 | Unsupported target or changed insufficient balance blocks execution.  |
| FR-M2-026 | M2.2.F01 | Any failed backend preflight check blocks deployment with its reason. | §6.3;6.6, pp8,9 | No failing preflight reaches signing; caller receives reason.  |
| FR-M2-027 | M2.2.F01 | Prepare contract creation using saved bytecode plus encoded constructor values, gas and nonce. | §6.3, pp9 | The transaction represents the reviewed artifact/values without M2 recompilation. UNRESOLVED: Nonce/fee encoding algorithm unspecified. |
| FR-M2-028 | M2.2.F01 | M2 deployment worker signs only through M1 signTransaction(environmentId, tx). | §5.6;6.3;10.2, pp7,9,19 | Only the M2 worker can invoke signer capability.  |
| FR-M2-029 | M2.2.F01 | Module 2 never holds the environment private key. | §6.3, pp9 | M2 receives no plaintext key and stores none in deployment records.  |
| FR-M2-030 | M2.2.F01 | Send through environment RPC, save hash and record Submitted. | §6.3, pp9 | A submitted request records the network transaction hash. UNRESOLVED: Submitted versus Pending naming unresolved. |
| FR-M2-031 | M2.2.F01 | Use shared queue deployment submit/confirm work with leases, unique keys and temporary-error retries. | §5.7, pp8 | Worker restarts/retries recover without duplicate deployment. UNRESOLVED: Exact key, lease, retries and crash boundaries unspecified. |
| FR-M2-032 | M2.2.F02 | Wait for transaction receipt and required confirmations. | §6.3, pp9 | No receipt/insufficient confirmations never produces Confirmed.  |
| FR-M2-033 | M2.2.F02 | Local Hardhat requires one confirmation; Sepolia requires two. | §6.3;10.1, pp9,19 | Network-specific confirmation gate is exercised for both targets.  |
| FR-M2-034 | M2.2.F02 | Use Pending, Confirmed and Failed as the deployment-list statuses; Pending covers submitted/confirming. Expose exact transaction stage in details. Unknown / Reconciliation Needed is an internal recovery state, not a definite failure. | §6.3, pp9 | A hash alone never means success. Detail view distinguishes Submitted and Confirming; Unknown / Reconciliation Needed blocks another attempt until reconciliation. |
| FR-M2-035 | M2.2.F02 | Confirmed records the contract address. | §6.3, pp9 | Confirmed deployment exposes address from successful chain evidence.  |
| FR-M2-036 | M2.2.F02 | A reverted transaction is Failed with recorded reason. | §6.3;6.6, pp9 | Reverted receipt persists failure reason and attempt.  |
| FR-M2-037 | M2.2.F02 | A missing receipt is an Unknown outcome rather than proof of failure/success. | §6.3, pp9 | Receipt absence is explicit uncertainty. UNRESOLVED: Time boundary distinguishing Pending and Unknown unspecified. |
| FR-M2-038 | M2.2.F02 | Reconcile Unknown outcomes against the chain before another attempt. | §6.6, pp9 | Retry does not blindly submit a second creation transaction.  |
| FR-M2-039 | M2.2.F02 | Safely retry RPC errors, dropped/replaced transactions and worker restarts without duplicate deployments/Registry entries. | §6.6, pp9 | Failure injection in each class preserves no-duplicate guarantees. UNRESOLVED: Replacement/dropped reconciliation strategy unspecified. |
| FR-M2-040 | M2.2.F02 | Emit confirmed/failed notification events to Module 5 for deployer plus PMs. | §10.4, pp20 | Final outcome notification recipient set includes deployer and PMs.  |
| FR-M2-041 | M2.2.F01 | Record deployment requested and submitted via shared Module 5 audit. | §10.3;9.8, pp18,19 | Both specified audit events use the shared audit function/table.  |
| FR-M2-042 | M2.2.F02 | Record deployment confirmed or failed via shared Module 5 audit. | §10.3;9.8, pp18,19 | Final outcome is present in the single shared log.  |
| FR-M2-043 | M2.3.F01 | Retain every deployment attempt in Release (CD) Pipelines. | §6.4, pp9 | A later attempt does not remove an earlier attempt.  |
| FR-M2-044 | M2.3.F01 | History preserves run, artifact, environment, constructor parameters and transaction. | §6.4, pp9 | Each attempt traces exact input evidence.  |
| FR-M2-045 | M2.3.F01 | History preserves gas used, fee, deployer, approval reference and timestamps. | §6.4, pp9 | Attempt detail exposes the available recorded execution/governance evidence.  |
| FR-M2-046 | M2.3.F01 | Allow another deployment of the same run while recording every attempt. | §6.4, pp9 | Two valid attempts against one run remain distinct records.  |
| FR-M2-047 | M2.3.F01 | Keep reverted transactions in history without creating a Registry entry. | §6.6, pp9 | Failure history survives and Registry count does not increase.  |
| FR-M2-048 | M2.4.F01 | Create exactly one Registry entry per confirmed deployment; registration is idempotent across retries/replayed confirmations. | §6.5;6.6, pp9 | Confirmation retry cannot create a second entry.  |
| FR-M2-049 | M2.4.F01 | Registry stores contract name/version, address/network and run/artifact/commit/deployment transaction/deployer/time traceability. | §6.5, pp9 | Selected entry identifies each provenance item.  |
| FR-M2-050 | M2.4.F01 | Registry retains references to the ABI and bytecode. | §6.5, pp9 | Runtime decoding and inspection use the saved artifact references.  |
| FR-M2-051 | M2.4.F01 | A newer confirmed version is Active and older one Superseded; never overwrite history. | §6.5, pp9 | New version preserves prior entry and updates lifecycle state. UNRESOLVED: Version/family/supersession scope unspecified. |
| FR-M2-052 | M2.4.F01 | Detect Local Hardhat reset and mark affected entries Local network reset. | §2;6.5, pp2,9 | Reset entries remain inspectable as reset and do not claim a current contract. UNRESOLVED: Reset detection algorithm and reset/superseded precedence unspecified. |
| FR-M2-053 | M2.4.F01 | Provide Registry entries for M3 watchers and M5 dashboard/release report. | §10.2, pp19 | Consumers access the M2-owned Registry context.  |
| FR-M2-054 | M2.4.F02 | Contract page shows details, compiler metadata and ABI. | §6.5, pp9 | Evidence corresponds to the selected Registry version.  |
| FR-M2-055 | M2.4.F02 | Contract page shows recent events and monitoring health. | §6.5, pp9 | Runtime context comes from M3 for this contract/network; absent data is not fabricated.  |
| FR-M2-056 | M2.4.F02 | Contract page links to Monitoring and release report. | §6.5;9.9, pp9,18 | Each destination preserves the selected release/contract context.  |
| FR-M2-057 | M2.4.F02 | Supply deployment evidence for exportable release report tracing commit through monitoring. | §9.9, pp18 | Report can link transaction/Registry evidence to upstream run and downstream monitoring.  |
| FR-M2-058 | M2.4.F01 | When the environment's watcher setting is on (default), watcher start is handed to M3 asynchronously after successful Registry registration; it is not a prerequisite for M2 deployment confirmation. | §7.1, pp10; C-04 | Every successful Registry registration in an environment with the setting on triggers an asynchronous M2→M3 handoff; with it off, no handoff; M3 owns watcher recovery. (Updated Dec 2026 — RC-11, E-0235; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| FR-M2-059 | M2.1.F01 | Module 2 verifies Module 1/4 results and does not compile or scan. | §6 introduction, pp8 | Deployment path consumes saved outputs without replacing build/security ownership.  |
