# M3 functional architecture

## Distinct models

| Model | Question answered | Evidence |
|---|---|---|
| Watcher configuration | Which Registry contract/network/events are monitored? | §7.1 pp9–11 |
| Watcher status | What is the current monitoring operating condition? | Starting, Active, Lagging, Paused, Disconnected, Error; §7.1 p10 |
| Watcher health | Is the monitoring process operating correctly within accepted delay? | Active within accepted delay is healthy; §7.2 p11 |
| Failure incident | What specific operation failed, and has it recovered? | Error/Retrying/Recovered; §7.4 pp12–13 |
| Indexing progress | Through which block did this watcher successfully process data? | Per-watcher saved last block; §7.1 p10 |
| Expected confirmed height | Which network position is eligible after confirmations? | Input to lag; exact boundary convention unresolved |
| Indexing lag | How far behind eligible confirmed position is the watcher? | Expected confirmed height minus last processed block; §7.2 p11 |
| Rule | Which activity condition should generate an alert? | Event/Transaction configuration; §7.5 pp13–14 |
| Alert | Which condition occurrence needs human attention? | Separate occurrence count and handling state; §7.6 pp14–15 |
| Notification | Which recipient was informed/read the alert? | Owned by M5; §9.7 p18, §10.4 p20 |
| Live display preference | Should this browser view update automatically? | UI only; does not stop worker; §7.3 p11 |

## Logical execution boundaries

User configuration and inspection pass through the shared backend and M5 authorization. Long-running polling and alert evaluation use the M1 PostgreSQL-backed queue/worker. M3 does not add Redis, a second queue service or an independent microservice. Exact backend language/framework remains open; pg-boss applies only if the backend is Node.js (§5.7 p8; §12 p22).

Event polling retrieves confirmed logs, decodes with artifact/Registry ABI, persists evidence and per-watcher progress, and handles deduplication/reorg/catch-up. Transaction rules require a separate evidence-acquisition path: transaction data, receipts and applicable decoded calls; traces may be necessary for internal calls. The collection method, provider capabilities, denominator for rates and storage schema are unresolved.

Rule evaluation reads enabled rules and their relevant event/transaction evidence. A satisfied rule creates/groups an alert under an agreed grouping policy, then publishes a notification event to M5. User handling updates the alert lifecycle/notes/history. Operational recovery independently updates failure records and watcher condition.

## Trust and consistency boundaries

Blockchain/RPC data is external evidence. ABI references must remain tied to Registry deployment/version. Project scope must be enforced on reads, configuration, exports and shared-service handoffs. DERIVED: event writes, progress updates and alert evaluation require a safe consistency contract so a crash cannot skip unpersisted data. The exact transaction/locking scheme is PROPOSED until decided. Reorg correction must propagate to valid-event metrics and related alerts where necessary; no correction algorithm is invented here.
