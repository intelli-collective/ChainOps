# Domain glossary

Source: §13 pp23–24 plus expanded §7 pp9–15. These terms preserve independent concepts.

| Term | Meaning |
|---|---|
| Commit SHA | Exact GitHub code revision used for a run |
| Run | Immutable recorded execution with commit,configuration,stages,outcome,policy and approval dimensions |
| Artifact | Per-contract compiled ABI/creation bytecode/deployed bytecode/metadata with immutable SHA256 fingerprint; kind Deployable/Test only |
| Policy result | Versioned evaluation Allowed/Review required/Blocked, distinct from raw findings |
| Approval | PM decision on a run; never a Release Candidate or artifact lifecycle |
| Environment | Supported network,RPC,confirmations,deploy rule and environment signing-wallet context |
| Deployment | Recorded attempt to submit/confirm contract-creation transaction |
| Registry entry | Record created only for confirmed deployment; historical versions retained |
| Watcher | Logical monitor for one Registry contract/network with subscriptions and checkpoint |
| Watcher health | Operational condition of monitoring, not contract security or chain health |
| Failure record | One monitoring incident with Error/Retrying/Recovered lifecycle |
| Confirmed height | Expected chain position after configured confirmation delay; exact boundary convention needs agreement |
| Indexing lag | Expected confirmed block height minus watcher processed checkpoint; threshold unspecified |
| Event | Decoded indexed EVM log with blockchain identity; not complete transaction monitoring |
| Alert rule | Enabled condition evaluated against event or transaction dataset |
| Alert | Tracked condition/occurrences; Open/Acknowledged/Resolved, reopen returns Open |
| Notification | Recipient-specific in-app delivery/read state owned by M5; separate from alert |
| Worker | Process consuming PostgreSQL-backed leased/retryable/idempotent jobs |
| Audit event | Shared attributable action record through M5 recordAudit |
| Release report | Evidence view linking commit through monitoring, not a new Release Candidate entity |
