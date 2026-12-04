# Monitoring, operational recovery and activity alerts

Sources §§7.1–7.6 pp9–15; full FLOW-M3-001–007 in [M3 workflows](../02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md).

A watcher belongs to a deployed Registry contract on one network. It selects events and ABI and runs through the shared PostgreSQL queue at the specified 2-second polling interval. It reads a confirmed block range, retrieves/decodes logs, stores blockchain identity and updates last successful block. Duplicate prevention, catch-up after outage and reorg reconciliation are required. Initial cursor, confirmation boundary, batch/atomic persistence and deep-reorg algorithms remain decisions.

| Independent concept | Source data / user meaning | Must not imply |
| --- | --- | --- |
| Watcher status/health | Current operational state, acceptable delay and RPC/processing availability | Smart contract security/health |
| Individual failure | Error / Retrying / Recovered incident with UTC last seen | Current watcher must match every historical incident |
| Indexed event | Valid decoded/raw log linked to network/block/tx/log identity | Complete transaction activity |
| Transaction evidence | Transaction, receipt, decoded call and possibly trace | Failed calls always emit events |
| Alert | Rule-triggered activity, occurrences, notes/history and handling state | Watcher incident recovery resolves underlying activity |
| Live display | Automatic list refresh only | Background collection is paused |

Overview counts healthy/total watchers, valid events over 24h, network/per-watcher progress, confirmed-height lag, hourly event throughput and recent failures. Missing current height produces unavailable or last-known lag, not invented zero. Accepted delay, aggregation and timestamp basis require decisions.

PM/Developer configures Event/Transaction rules from typed condition/operator/threshold/window and Registry ABI fields. Backend validates before enabling. The evaluator reads appropriate evidence and creates Open alerts or groups related occurrences without unnecessary duplicates. M5 delivers named recipients or default PMs/Developers. Authorized handling acknowledges awareness, resolves handled issue or reopens to Open; grouping, recurrence and full permission guards remain open. Alert notes/history/source records must remain traceable. Email alert notifications are future work; current channel is in-app.

Event search/filter/export, details/raw log/ABI/release context and failure history are independent read workflows. Exact query/export schemas and transport are unresolved. See diagram package for separately scoped state models; no complete inferred watcher state graph is claimed.
