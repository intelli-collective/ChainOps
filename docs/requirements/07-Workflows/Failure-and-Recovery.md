# Failure and recovery contracts

SPEC-CONFIRMED sources §§5.3–5.7,6.6,7.1–7.6,8.5,9.2,10 pp6–20. Proposed tests exercise these required outcomes without asserting a chosen algorithm.

| Failure boundary | Required response / evidence | Recovery responsibility | Unresolved contract |
| --- | --- | --- | --- |
| Forged/repeated webhook | Invalid signature no run; duplicate delivery no duplicate run | M1 validates before enqueue | Receipt persistence transaction |
| Repo removed / App uninstalled | Project Disconnected, Reconnect, stop push runs | M1 + GitHub grant | In-flight run/reconnect policy |
| Install/compile/test | Compile failed (install included) or Test failed; skip later checks; Cleanup | M1 new run after fix | Separate install outcome remains open |
| Scanner timeout/error | Scan failure, Execution error; never empty clean result | M4 reports / M1 cleans | Stage retry integration |
| Worker/run crash or limit | Leases/retry; no forever-Running run; orphan cleanup | M1 shared infrastructure | Limits, attempts, terminal recovery mapping |
| Blocked/rejected/missing evidence | Backend denies deployment, clear reason | M4 gate + M2 pre-sign | Local formula, policy binding, non-main review |
| Tampered artifact | Fingerprint recheck denies signing | M1 authority + M2 checker | Hash canonicalization and corruption remediation |
| Insufficient funds | Top-up amount/address/faucet/refresh, no submit | User funds / M2 rechecks | Gas cap and payable-value funds model |
| Broadcast response lost / restart | Reconcile chain before another attempt; no duplicate deployment/Registry | M2 worker | Nonce, signed tx persistence, replacement protocol |
| Reverted transaction | Failed reason/history, no Registry | M2 | Error normalization |
| Local chain reset | Mark affected Registry history Local network reset | M2 with M1 network context | Detection/status precedence/watcher coordination |
| RPC/rate-limit outage | Individual failure, backoff/failover if configured, catch-up | M3 via M1 queue | Bounds/grouping/failover policy |
| Decode/database/processing failure | Do not claim successful persisted progress; incident evidence | M3 | Atomic cursor/event commit and intervention |
| Reorg | Reconcile invalid logs/range/statistics/alerts | M3 | Rollback depth and external notification correction |
| Current height unavailable | Lag unavailable or last-known | M3 overview | Staleness presentation |
| Repeated rule match | No unnecessary duplicate alert; grouped occurrence evidence | M3 | Window/group/reopen algorithm |
| Notification/audit write failure | Shared owner and durable jobs; no module-local audit substitute | M5 / M1 infrastructure | Delivery/mutation atomicity, retry deduplication |
| Reset expired/used token | Cannot reset with invalid token (DERIVED) | M5 | Provider, lifetime, failure UX |
| Removed membership / deep link | Recheck authoritative scope, refuse inaccessible operation | M5 + every caller | UI hide/disable, partial-history display |

Operational incident recovery, alert resolution and inbox read state remain separate. Recovering a watcher does not resolve an alert or mark notifications read. Re-run/redeploy creates a new attempt instead of rewriting immutable evidence.
