# Runtime architecture and recovery

**SPEC-CONFIRMED:** PDF §2 p2; §§5.3–5.7 pp6–8; §§6.3–6.6 p9; §§7.1–7.6 pp10–15.

| Runtime unit | Responsibility | Data boundary | Failure obligation |
| --- | --- | --- | --- |
| web | User-facing application | Authorized views and commands | Required error/disabled/live states; transport unspecified |
| api | Backend validation, access control, metadata and orchestration entry | M1–M5 logical owners | Reject unauthorized, invalid or ineligible operations |
| worker | Runs background jobs | Reads job identifiers and owner-managed records | Leases and retries; reconcile interrupted operations |
| postgres | Durable product metadata and queue | Preliminary logical schema | Queue and application recovery semantics need transaction decisions |
| ephemeral run container | Checkout/build/test/Slither; Policy is an M4 run stage with integration mechanism unresolved | Exact source revision and build variables; no deployer keys | Cleanup on pass, fail, cancel or timeout |
| file storage | Pipeline logs and artifact JSON | Paths and fingerprints in DB | Copy artifacts before cleanup; integrity recheck before signing |
| hardhat-node | Local test network | Shared chain in install | Reset detection and Registry reset marking |
| Sepolia RPC | Test-network transaction and runtime activity | External chain data | Confirmation waits, RPC failure recovery, reconciliation |

## Run execution

A worker moves a queued run to Running and starts a fresh container with Node, Hardhat and Slither. Checkout uses a short-lived GitHub App token for the exact commit. Build installs dependencies, compiles, records compiler/tool versions and saves artifacts. Tests record passed/failed counts. M4's Slither stage attaches a scan to that run and exact commit; policy evaluation returns Allowed, Review required or Blocked. Cleanup always deletes the container. A failed stage skips subsequent stages except Cleanup. Resource/time-limit failures produce Execution error; no run may remain Running indefinitely. Run outcomes are final, and rerun creates another run on the same commit. Detailed stage status enum and timeout values remain undefined.

One project executes its pushes one at a time. Cross-project concurrency and worker counts are not specified. Configuration saves create new versions; in-progress runs retain their referenced version.

## Deployment execution

The UI's cost estimate and review are advisory snapshots. Immediately before signing, M2 rechecks permission, run eligibility, Deployable artifact kind, SHA-256 fingerprint, supported network and funding. It prepares bytecode plus encoded constructor values, gas and nonce, requests an M1 signature, submits through the environment RPC, records the hash and waits for receipt and confirmations (Local 1, Sepolia 2). A hash is submission evidence, not confirmation. Confirmed deployments alone create Registry entries. An Unknown outcome is reconciled before another attempt.

**UNRESOLVED:** §6.3 uses `Submitted` in its steps and `Pending (submitted)` in its state list. Preserve the distinction from Confirmed without inventing an extra lifecycle. Signing, broadcast and persistence are not atomic across the chain and database; the exact crash-safe protocol, nonce allocation/locking and transaction replacement rules need agreement.

## Monitoring execution

Watcher polling uses shared jobs at the specified 2-second interval, queries the environment RPC, waits for configured confirmations, retrieves logs and decodes with the Registry artifact ABI. Each watcher maintains its own last successful block. Persistent event identity includes network, transaction hash and log index. Reorg handling invalidates affected records, reconciles and reprocesses the affected range, and updates related statistics/alerts where necessary.

Transaction rules require collected transaction data, receipts and decoded call information where applicable. Event logs cannot stand in for failed transaction/call data. Internal-call monitoring may need traces; collection strategy and provider support are unresolved. Alert evaluation is a background responsibility separate from indexing; rule windows and grouping prevent unnecessary duplicates. M3 sends generated-alert notification events to M5.

The overview's expected confirmed height, last indexed block and lag are different values. Individual progress must not disappear behind a network maximum. Watcher current status, health, and incident-level failure status are separate. A failure may recover automatically while an alert remains Open or Acknowledged. The Events Live toggle controls display refresh only.

## Reliability boundaries

| Boundary | Confirmed guarantee | Unresolved implementation detail |
| --- | --- | --- |
| GitHub delivery → run | Signature verified; delivery IDs ignored when repeated | Transaction spanning delivery record, run and queue |
| queue → worker | Temporary retries, leases, unique job keys | Lease duration, heartbeat, retry/backoff and terminal-dead-job treatment |
| run → files/DB | Saved immutable artifact; DB fingerprint; copy before cleanup | Atomic file publication, partial writes and orphan-file reconciliation |
| sign → broadcast → persist | No duplicate deployments; recheck before signing | Signed payload persistence, nonce concurrency, unknown broadcast recovery |
| confirmation → Registry | One entry per confirmed deployment | Transaction/unique constraint strategy and concurrent confirmation jobs |
| RPC logs → cursor | Durable progress and deduplicated records | Cursor/event transaction, batch size and reorg lookback |
| rule → alert → notification | Duplicate prevention; M5 recipient delivery | Group key, evaluation schedule, durable publication and recipient dedup |

These are integration design tasks, not permission to add another queue service. PostgreSQL remains the confirmed queue store.

## Second-pass high-risk execution review

[Atomicity-and-Recovery-Review.md](Atomicity-and-Recovery-Review.md) documents crash checkpoints and required recovery outcomes. A lease/unique job key cannot by itself prove one external chain effect. Pending/Unknown thresholds and sign/broadcast journal choices remain unresolved. Reset epochs and wallet generations are proposals, not finalized schema fields.
