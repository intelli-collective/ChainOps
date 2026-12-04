# ADR-023 — Monitoring runtime: watcher loop, lifecycle around the Registry, transaction collection

## Status
Accepted (owner, 2026-12-03, Gate 1), with parts for Gate 2:
- PROPOSED (default) M1. Watcher loops run in exactly one worker process in MVP (rule 1.6).
- PROPOSED (default) M2. Watcher reconcile check at worker start and every 5 minutes (rule 1.5).
- PROPOSED (default) M3. Automatically started watchers subscribe to all events in the ABI (rule 3.4).
- DECIDED (owner, 4 Dec 2026, RCR-09): "Also watch contracts added manually" (FR-M1-059) is removed from MVP (rule 3.7).

## Context
Terms used here:
- **Watcher**: M3's record and loop that follows one deployed contract (one Registry entry) on one chain.
- **Watcher loop**: code running inside the worker process that polls the chain's RPC (remote procedure call endpoint) on a timer.
- **Checkpoint**: the last block number (and its hash) the watcher has fully indexed.
- **Confirmed height**: the newest block that has enough confirmations.
- **Lag**: how many confirmed blocks the watcher is behind.
- **Reorg** (reorganisation): the chain replaces recent blocks, so stored events may no longer be valid.
- **Handoff**: the message M2 sends M3 when a deployment is registered.

Requirements and decisions:
- Six watcher states **Starting, Active, Lagging, Paused, Disconnected, Error**; "Healthy" is only an aggregate (FR-M3-009, RC-12; master prompt §1.3 Monitoring).
- Watcher start follows the environment setting "Start a watcher for contracts deployed here", default on, asynchronous (BR-018, C-04, DEC-M1-007).
- Alerts **Open → Acknowledged → Resolved, plus Reopen** (D-STATE-007, FR-M3-063/064, GAP-M3-002: Reopen → Open).
- Checkpoints, event deduplication and reorg reconciliation are kept (BR-013). Live-off stops UI refresh only (BR-014).
- Repeated evaluation never duplicates alerts; a new occurrence after Resolved creates a new alert (BR-016, C-07).
- Archive pauses watchers with reason "Project archived"; restore resumes from checkpoints (BR-023, FR-M5-090/091).
- Owner decisions: [Gate1 OQ-05, 2026-12-03] watcher loop in the worker, RCR-02 accepted; [Gate1 OQ-33, 2026-12-03] superseded watchers auto-pause; [Gate1 OQ-34, 2026-12-03] transaction rules use direct transactions only; [Gate1 OQ-04, 2026-12-03] the hosted instance uses the Compose PostgreSQL, Neon Free is team dev/demo only.

## Decision

### 1. Watcher loop (DECIDED [Gate1 OQ-05], RCR-02)
1.1. Each active watcher is a **loop inside the worker process**, not a pg-boss job per poll.
1.2. Poll interval: **2 s for Local Hardhat, 12 s for Sepolia**, stored per watcher (`poll_interval_ms`) and configurable (advanced setting, LATER-M3-008).
1.3. Database writes happen **only** when the loop finds confirmed events, changes watcher state, or saves a checkpoint. A checkpoint with no new events is saved **at most every 30 minutes**. Events and the new checkpoint are written in **one transaction** (rule 4.3).
1.4. pg-boss only **starts, stops and recovers** watchers. Queues (names follow the ADR-008 `<module>.<verb-noun>` rule; the binding list is Phase 3 `Jobs-and-Events.md`): `m3.init-watcher` (from the M2 handoff, singletonKey = Registry entry ID), `m3.start-watcher`, `m3.stop-watcher`, `m3.recover-watchers`. There is **no** per-poll queue (the IMP-C-030 draft list had `m3.watcher.poll`; it is dropped).
1.5. PROPOSED (default, M2): on worker start, and every 5 minutes (registered with `QueueService.every`, ADR-008 rule 7, as `m3.recover-watchers`), a reconcile step makes sure every watcher that should run (not Paused, project not archived or deleted) has a loop, and stops loops for watchers that should not run.
1.6. PROPOSED (default, M1): in MVP exactly **one** worker process hosts watcher loops (config flag `CHAINOPS_WATCHERS_ENABLED=true` on that worker only; name confirmed in the configuration list). Running two hosts at once is not supported until a lease design is added (LATER). This matches ADR-002 rule 9 (one worker container in MVP).
1.7. After a crash, a watcher re-scans from its last checkpoint (up to about 30 minutes of blocks). Event deduplication (FR-M3-018) makes this safe.
1.8. The loop gets RPC access only through M1's RPC client factory `m1.rpc.clientFor(ctx, environmentId, 'monitor')` (IMP-C-034, accepted in the P2-C security ADRs 015–021). The RPC URL never enters M3.

### 2. Watcher states and transitions (routine, [Gate1 routine, IMP-M3-002])
2.1. Stored state is one of the six S-REQ names. "Monitoring" (D-STATE-005) is an abstract group, not stored. "Healthy" = Active, derived and never stored.
2.2. Transitions:
- Starting → Active or Lagging after the first successful poll.
- Active ↔ Lagging by threshold with hysteresis: Lagging when lag > **10 blocks (Sepolia)** or > **5 blocks (Local)**; back to Active when lag ≤ half the threshold. Threshold configurable per watcher.
- Any running state → Disconnected after **3 consecutive RPC failures**; back to Active/Lagging when the RPC answers again.
- Any running state → Error on a non-retryable fault (for example a wrong chain ID or an unreadable ABI).
- Any state → **Paused** on user Disconnect, project archive, Local network reset, or supersession, storing `pause_reason`.
- Paused → Starting on Resume (user) or restore (only for reason "Project archived").
2.3. Precedence when several apply: **Paused > Error > Disconnected > Starting > Lagging > Active**.
2.4. `pause_reason` values: **User**, **Project archived**, **Superseded**, **Local network reset**.
2.5. The watcher-failure incident machine (Error → Retrying → Recovered, D-STATE-006) is a separate enum from the watcher state, even though both use the word "Error".

### 3. Watcher identity and lifecycle around the Registry (DECIDED [Gate1 OQ-33]; rest routine)
3.1. **At most one watcher per Registry entry** (unique key). Manual "Add Contract" for an already-watched entry returns the existing watcher.
3.2. Start block = the entry's deployment block, for both the handoff and manual Add Contract.
3.3. When an entry becomes **Superseded**, its watcher is **paused automatically** with reason "Superseded". A user can resume it. The new version gets its **own** watcher (through the normal handoff).
3.4. When an entry becomes **Local network reset** (ADR-025 rule 5), its watcher is paused with reason "Local network reset". Resume is not offered for that reason (the contract no longer exists). PROPOSED (default, M3): an automatically started watcher subscribes to **all events in the contract ABI**; users can change subscriptions later.
3.5. Restore resumes **only** watchers paused with reason "Project archived". Watchers paused by a user or by supersession stay Paused.
3.6. Project delete and organization delete leave watchers Paused (they were paused by archive) and unreachable (ADR-024).
3.7. DECIDED (owner, 4 Dec 2026, RCR-09): the environment setting "Also watch contracts added manually" (FR-M1-059) is **removed from MVP**. No column, no field, no UI control. Watchers start only from the auto-start setting (rule 3.1) or M3 "Add Contract" from the Registry (FR-M3-003).

### 4. One confirmation rule for M2 and M3 (routine, [Gate1 routine, IMP-M3-004])
4.1. Block b has **c = head − b + 1** confirmations. It is eligible when c ≥ N. Confirmed height = head − N + 1. Lag = confirmed height − last indexed block.
4.2. N = the environment's confirmations (Local 1, Sepolia 2; BR-008). A watcher may raise N, never lower it. M2 uses the same helper for "Confirmed" (ADR-025). The helper lives in the shared package (ADR-001 layout).
4.3. Events and the new checkpoint are written in one database transaction.

### 5. Reorg detection (routine, [Gate1 routine, IMP-M3-005])
5.1. Store the block hash with each event and with the checkpoint. Each poll checks the checkpoint block's hash.
5.2. On a mismatch, walk back up to **64 blocks** to the last matching block. Mark events after it **invalidated** (never delete). Re-index the range.
5.3. Affected alerts: decrease occurrences and add a status-history note. Never auto-resolve. Never take back notifications already sent.
5.4. Every reader (M2 contract page, M5 report, overview counts) sees only events that are not invalidated.

### 6. Transaction-rule evidence (DECIDED [Gate1 OQ-34])
6.1. Collected **only for watchers that have at least one enabled Transaction rule**.
6.2. For each confirmed block range: read full blocks, keep transactions whose `to` is the watched contract (**direct transactions only**), fetch their receipts.
6.3. Stored in an **M3-owned table** (`contract_transactions`), never in M2's `transactions` table.
6.4. Function selectors are decoded with the contract ABI.
6.5. **Internal calls are not covered** (no trace APIs). The rule editor and alert detail say so in plain words.

### 7. Alerts (routine, [Gate1 routine, IMP-M3-007])
7.1. Transitions: Open → Acknowledged; Open → Resolved; Acknowledged → Resolved; Resolved → Open (Reopen). "Reopened" is not a stored state. All use a compare-and-set update.
7.2. Actors: project PM and Developer for acknowledge, resolve, reopen and notes.
7.3. Dedup key = (rule ID, rule version, canonical event ID or window start). Reprocessing never creates a duplicate.
7.4. Grouping: while an alert for the same rule and target is Open or Acknowledged, a new occurrence increases `occurrences` and updates `last_triggered`. After Resolved, a new occurrence creates a new alert (C-07).
7.5. Notifications are sent on alert creation and on Reopen only, never per occurrence (ADR-028).
7.6. Archived projects: rules stop evaluating (rule `enabled` flags untouched); existing alerts keep their state (BR-023).

### 8. Alternative RPC endpoints (routine, [Gate1 routine, IMP-M3-008])
8.1. No alternative RPC in MVP (FR-M3-024 says "may be used when configured").
8.2. If added later, it is an optional encrypted field on the M1 environment, read through M1's RPC factory. Never an RPC list in M3.

### 9. M2 → M3 handoff (routine, [Gate1 routine, IMP-C-031])
9.1. M2 enqueues `m3.init-watcher` **inside the transaction that sets Registry sync status to Registered** (ADR-025 rule 6), only if the environment's watcher setting is on at that moment (read from `m1.environments.getDescriptor`).
9.2. Payload: `{registryEntryId, deploymentId, projectId, environmentId, chainId, contractAddress, artifactId, deployBlockNumber, correlationId}`. M3 resolves the ABI (M1 artifact read) and RPC (M1 factory) from these references, never from copied strings.
9.3. Idempotency: singletonKey and unique key = `registryEntryId`.
9.4. If the project is archived when the job runs, M3 creates the watcher **Paused** with reason "Project archived".
9.5. Failure: pg-boss retries; M2's deployment and Registry statuses are not affected (BR-018).

### 10. Watcher-state reads for M2, the dashboard and the report (routine, [Gate1 routine, IMP-C-032, IMP-M2-006])
10.1. `m3.watchers.getStatusForRegistryEntries(ctx, registryEntryIds[]) → Map<id, {watcherId, state | null, pauseReason?, lastIndexedBlock?, lagBlocks?, updatedAt}>`. `null` = no watcher.
10.2. M2 screens, the M5 dashboard and the release report show **M3's exact state name**, plus the display label **"Not monitored"** when there is no watcher (a label, not a state). A Paused watcher shows its reason. No "Healthy/Degraded" collapse (DS-07/DS-08).

## Accepts
IMP-M3-001, IMP-M3-002, IMP-M3-003, IMP-M3-004, IMP-M3-005, IMP-M3-006, IMP-M3-007, IMP-M3-008, IMP-M2-006, IMP-C-031, IMP-C-032

## Options considered
- A pg-boss job per watcher every 2 s (as FR-M3-012 was written): about 43,200 jobs per watcher per day keeps the database awake 24/7. Rejected (OQ-05, RCR-02).
- Monitoring only while someone views the project, or on a schedule: weakens continuous monitoring. Not chosen.
- Superseded watchers keep running: watchers pile up and cost RPC and database work. Rejected (OQ-33).
- One watcher per contract family that moves to the new address: breaks "a watcher follows one Registry contract" (FR-M3-001).
- Trace APIs for internal calls: need a provider that supports them; free Sepolia RPCs may not. Rejected (OQ-34).
- Moving Transaction rules out of MVP: drops a confirmed feature. Not chosen.
- Time-window alert grouping or no grouping: merges unrelated incidents or floods the inbox. Not chosen.
- RPC list stored in M3: copies secrets out of M1. Never.

## Consequences
- Positive: the database stays quiet when contracts are quiet; one confirmation helper shared by M2 and M3; evidence is never deleted on reorg.
- Negative: one worker hosts all loops (single point of failure in MVP); up to 30 minutes of blocks may be re-scanned after a crash; full-block reads cost RPC quota for Transaction rules.
- RCR-02 changes the wording of FR-M3-012, AC-M3.2.F01-01, CAP-M3-02, FLOW-M3-002 and FR-M1-074. Errata: "mandatory" watcher start and the state "Failed" in M2/M3 texts (RCR-cand-M2-b/c, M3-a/b) are superseded.
- Follow-ups (LATER, M3 backlog): LATER-M3-002 backoff and incident grouping; LATER-M3-008 advanced settings; LATER-M3-010 batch size and catch-up range; LATER-M3-015 evaluation cadence; LATER-M3-020 removing a watcher; a lease design if more than one worker hosts loops.

## Security notes
- RPC URLs are secrets. They stay inside M1; M3 uses an allow-listed RPC client (read methods only for `monitor`).
- ABIs, logs and transaction data from the chain are untrusted input (ADR-021): decode defensively, never render as HTML.
- Paused watchers of deleted projects can't be resumed by anyone (project unreachable).

## Verification
- Integration test: a watcher on a Hardhat node finds an event, writes event + checkpoint in one transaction, and writes nothing while idle except one checkpoint per 30 minutes (use a short configurable value in tests).
- Test: kill the worker; on restart the reconcile step restarts loops; re-scanned events are not duplicated.
- Test: Superseded entry → old watcher Paused ("Superseded"); new entry → new watcher.
- Test: archive → Paused ("Project archived"); restore → only those resume.
- Test: reorg simulation on Hardhat (snapshot/revert) → events invalidated, not deleted.
- Unit tests for the confirmation helper (c = head − b + 1), state precedence and alert dedup key.
- Spike (week 1): measure RPC calls per hour for one Sepolia watcher with a Transaction rule against the chosen free RPC quota.

## Sources
- Neon Free plan limits (100 CU-hours per project per month; compute suspends after 5 minutes idle): https://neon.com/docs/introduction/plans (checked 2026-12-02). Background for RCR-02; Neon is now dev/demo only [Gate1 OQ-04].
- pg-boss queues and dead-letter options: https://pgboss.io/api/queues (12.x docs, checked 2026-12-02).
- Discovery: `discovery/P1-Modules.md` IMP-M3-001…008, IMP-M2-006; `discovery/P1-Contracts.md` IMP-C-031, IMP-C-032, IMP-C-034.
