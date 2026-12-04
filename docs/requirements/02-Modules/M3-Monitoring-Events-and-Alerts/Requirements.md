# M3 requirement extraction ledger

The structured ledger is also available to the consolidated traceability builder. Every row is source-confirmed; physical schema and unstated algorithms are not implied.

| ID | Requirement | Feature | Source | Acceptance implication |
|---|---|---|---|---|
| FR-M3-001 | A watcher follows one Registry contract on a specific network. | M3.1.F01 | §7.1 pp9 | A watcher resolves to the intended Registry contract and network. |
| FR-M3-002 | A watcher starts automatically after a successful deployment is registered in the Contract Registry when the environment's "Start a watcher for contracts deployed here" setting is on (default on; can be turned off; applies to later deployments); start is asynchronous. With it off, the deployment stays in the Registry for manual monitoring (Add Contract). | M3.1.F01 | §7.1 pp10; C-04; F6-001/002 | Every registered deployment in an environment with the setting on emits an idempotent M2→M3 handoff. M3 reports the six watcher states (Starting, Active, Lagging, Paused, Disconnected, Error); failure does not change deployment Confirmed or Registry Registered and M3 owns recovery. (Updated Dec 2026 — RC-11/RC-12, E-0234; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| FR-M3-003 | Manual + Add Contract selects a Registry contract and its events. | M3.1.F01 | §7.1 pp10 | Manual creation preserves selected Registry target and subscribed events. |
| FR-M3-004 | Watcher addition and removal emit shared audit events. | M3.1.F01 | §7.1 pp19 | M5 receives watcher-added/removed evidence, without a separate M3 audit table. |
| FR-M3-005 | Watcher settings support + Add Event, Enable, Disable and Remove subscriptions. | M3.1.F02 | §7.1 pp10,11 | All four operations are represented without conflating subscription and watcher state. |
| FR-M3-006 | Watcher settings expose ABI source, block confirmations and advanced settings. | M3.1.F02 | §7.1 pp10,11 | The configuration capability exists; unspecified ranges/options are not invented. |
| FR-M3-007 | Test Connection, Disconnect and Resume Monitoring are supported watcher actions. | M3.1.F03 | §7.1 pp10,11 | All three operations are available to authorized project actors. |
| FR-M3-008 | Intentional disconnection sets Paused while unexpected RPC failure sets Disconnected. | M3.1.F03 | §7.1 pp11 | The same display state is not used for both causes. |
| FR-M3-009 | Watcher status supports Starting, Active, Lagging, Paused, Disconnected and Error. | M3.1.F04 | §7.1; 7.2 pp10 | Each status is represented with the §7.1 meaning. |
| FR-M3-010 | Watcher health describes monitoring operations, not contract or network security. | M3.1.F04 | §7.1; 7.2 pp10 | Health copy and tests do not equate operational status to security. |
| FR-M3-011 | Active watchers operating within accepted indexing delay are healthy. | M3.1.F04 | §7.1; 7.2 pp11 | Healthy count uses this criterion and a configured/decided delay. |
| FR-M3-012 | Watcher polling runs through the shared queue every configured 2 seconds. | M3.2.F01 | §7.1; 7.2 pp10,11 | Polling job scheduling uses M1 and preserves the specified interval. |
| FR-M3-013 | Watchers use the environment RPC to check blocks and retrieve relevant logs. | M3.2.F01 | §7.1; 7.2 pp10,11 | Logs are requested for the selected contract/network/subscriptions. |
| FR-M3-014 | A watcher waits for configured block confirmations before indexing events. | M3.2.F01 | §7.1; 7.2 pp10,11 | Tests distinguish eligible confirmed from ineligible recent blocks. |
| FR-M3-015 | Every watcher retains its last successfully processed block for restart/resumption. | M3.2.F01 | §7.1; 7.2 pp10,11 | Restart resumes from durable progress and processes missed blocks. |
| FR-M3-016 | Retrieved logs are decoded with the contract ABI. | M3.2.F02 | §7.1; 7.3; 11 pp10,12,22 | A known log decodes according to the applicable ABI. |
| FR-M3-017 | Events store contract, network, event name, transaction hash, block number/hash, log/transaction index and timestamp. | M3.2.F02 | §7.1; 7.3; 11 pp10 | Every valid record retains the specified provenance. |
| FR-M3-018 | Blockchain identifiers including network, tx hash and log index prevent duplicate records on retry/reprocessing. | M3.2.F02 | §7.1; 7.3; 11 pp10 | Replaying indexed logs does not create duplicate valid records. |
| FR-M3-019 | Event details preserve decoded parameters and original raw address/topics/data evidence. | M3.2.F02 | §7.1; 7.3; 11 pp12 | Both decoded and raw views can be reconstructed. |
| FR-M3-020 | Watchers reconcile invalidated records and reprocess affected block ranges after a reorg. | M3.2.F03 | §7.1; 7.4 pp10,12 | Replaced-block test corrects affected data and backfills the range. |
| FR-M3-021 | Monitoring statistics and alerts are updated where reorg reconciliation makes it necessary. | M3.2.F03 | §7.1; 7.4 pp10,12 | Invalidated occurrences no longer support unchanged authoritative totals/alert evidence. |
| FR-M3-022 | Temporary watcher failures retry automatically with backoff. | M3.2.F04 | §7.1; 7.4 pp10,12 | A retryable outage enters recovery without requiring recreation. |
| FR-M3-023 | After restored connection the watcher retrieves and processes missed blocks. | M3.2.F04 | §7.1; 7.4 pp10,12 | A gap in connectivity does not create a permanent gap in indexed history. |
| FR-M3-024 | Alternative RPC endpoints may be used when configured. | M3.2.F04 | §7.1; 7.4 pp10,12 | Configured fallback can participate in recovery; no fallback is assumed otherwise. |
| FR-M3-025 | Non-retryable configuration failures may require manual intervention. | M3.2.F04 | §7.1; 7.4 pp12 | Such failures are not falsely marked Recovered. |
| FR-M3-026 | Overview displays healthy watchers out of total configured watchers and no-watchers state. | M3.3.F01 | §7.2 pp11 | Both populated and empty cases follow §7.2. |
| FR-M3-027 | Events indexed counts valid successfully indexed events over the past 24 hours. | M3.3.F01 | §7.2 pp11 | Invalidated events are not counted as valid. |
| FR-M3-028 | Last indexed block is shown per selected network while each watcher’s progress is retained. | M3.3.F01 | §7.2 pp11 | A lagging watcher can be identified independently. |
| FR-M3-029 | Indexing lag is expected confirmed height minus watcher last successful block. | M3.3.F01 | §7.2 pp11 | Lag is not calculated against an unconfirmed head without accounting for confirmations. |
| FR-M3-030 | Synced means within accepted indexing delay; unavailable current height yields unavailable or last-known lag. | M3.3.F01 | §7.2 pp11 | Missing height is not fabricated as current synchronized data. |
| FR-M3-031 | Throughput chart shows indexed event count per hour for past 24 hours grouped by event type. | M3.3.F02 | §7.2 pp11 | Series and axes match the specified metric. |
| FR-M3-032 | Monitoring supports selecting a network. | M3.3.F02 | §7.2 pp11 | The selected network governs displayed monitoring information. |
| FR-M3-033 | Monitored contracts table shows required contract/subscription/address/network/block/status/configure fields. | M3.3.F02 | §7.2 pp11 | Each required field has a defined source. |
| FR-M3-034 | Recent failures show recovery status with View All for full history. | M3.3.F02 | §7.2 pp11 | Failure history access exists independently of watcher state. |
| FR-M3-035 | Events search supports event name and transaction hash. | M3.4.F01 | §7.3 pp11,12 | Both search keys return matching authorized indexed records. |
| FR-M3-036 | Events filters include contract, event type, network and date range. | M3.4.F01 | §7.3 pp11,12 | Each filter is available and scopes the dataset. |
| FR-M3-037 | Disabling Live stops automatic displayed-record updates but not background watching. | M3.4.F01 | §7.3 pp11,12 | Worker ingestion continues while the display is frozen. |
| FR-M3-038 | Export CSV exports selected or filtered indexed event records. | M3.4.F01 | §7.3 pp11,12 | Export follows intended selection/filter scope and project access. |
| FR-M3-039 | Event overview exposes complete contract/network/transaction/block/log identity. | M3.4.F02 | §7.3 pp12 | All §7.3 overview fields appear for a selected event. |
| FR-M3-040 | Event detail exposes decoded parameters, raw log, relevant ABI and Registry release context. | M3.4.F02 | §7.3 pp12 | Each evidence group resolves to the selected event. |
| FR-M3-041 | Failure records support the six operational failure types in §7.4. | M3.5.F01 | §7.4 pp12,13 | Tests cover decoding, timeout, reorg, rate limit, connection and processing/database faults. |
| FR-M3-042 | Failure status is Error, Retrying or Recovered with specified meanings. | M3.5.F01 | §7.4 pp12,13 | Status represents the incident recovery outcome. |
| FR-M3-043 | Watcher status and individual failure status are maintained separately. | M3.5.F01 | §7.4 pp12,13 | Updating incident status does not overwrite the watcher state model. |
| FR-M3-044 | Failure history displays contract, type, recovery status, last seen UTC and View action. | M3.5.F02 | §7.4 pp12 | Every specified column and selected incident-view capability is represented. |
| FR-M3-045 | Alert rules include all §7.5 fields and confirmed Event/Transaction types and Critical/Warning/Info severity. | M3.6.F01 | §7.5; 10.4; 11 pp13,14,20,22 | Form/model represents each field without silently adding types. |
| FR-M3-046 | Rules support create, view, edit, enable and disable. | M3.6.F01 | §7.5; 10.4; 11 pp13,14,20,22 | Each operation obeys project authorization. |
| FR-M3-047 | Contract, applicable ABI member, condition, threshold and required parameters are validated before enabling. | M3.6.F01 | §7.5; 10.4; 11 pp13,14,20,22 | Invalid rule cannot become enabled. |
| FR-M3-048 | Current notification method is in-app; email is future implementation. | M3.6.F01 | §7.5; 10.4; 11 pp13,14,20,22 | Email is not represented as an implemented required delivery channel. |
| FR-M3-049 | Alert-rule changes emit shared audit events. | M3.6.F01 | §7.5; 10.4; 11 pp19 | M5 recordAudit receives rule-change evidence. |
| FR-M3-050 | Alert notification recipients are rule-named members, default PMs and Developers. | M3.6.F01 | §7.5; 10.4; 11 pp20 | Recipient resolution follows §10.4 rather than every platform user. |
| FR-M3-051 | Event rule conditions support volume, amount, specific event and event field match. | M3.6.F02 | §7.5 pp13,14 | Each condition has suitable validated configuration and can use indexed events. |
| FR-M3-052 | Transaction conditions support failed rate, failed count and specific function called. | M3.6.F03 | §7.5 pp13,14 | All three conditions have defined evidence needs. |
| FR-M3-053 | Transaction rules use transaction data, receipts and decoded function-call information where applicable. | M3.6.F03 | §7.5 pp13,14 | Tests include calls that emit no relevant event. |
| FR-M3-054 | Event logs alone are not sufficient for all failed transactions/function calls. | M3.6.F03 | §7.5 pp13,14 | The implementation does not claim full transaction coverage from events alone. |
| FR-M3-055 | Internal-call monitoring may require transaction traces. | M3.6.F03 | §7.5 pp13,14 | Trace capability/scope is an explicit decision before claiming internal-call coverage. |
| FR-M3-056 | Background evaluation evaluates enabled rules against indexed events and collected transaction data. | M3.7.F01 | §7.6 pp14,15 | Both evidence classes remain distinct and disabled rules do not evaluate. |
| FR-M3-057 | Satisfied conditions create an alert with severity, reason, source rule, target, count and trigger time. | M3.7.F01 | §7.6 pp14,15 | The alert retains traceable evidence. |
| FR-M3-058 | Repeated evaluations avoid unnecessary duplicate alerts; related occurrences may group per window/policy. | M3.7.F01 | §7.6 pp14,15 | Replay does not flood duplicate alert records. |
| FR-M3-059 | Alert generation publishes a notification event to M5. | M3.7.F01 | §7.6 pp14,15 | Notification storage/delivery remains M5 responsibility. |
| FR-M3-060 | Alerts inbox provides All, Open, Acknowledged and Resolved tabs. | M3.7.F02 | §7.6 pp14 | Tab datasets follow current alert status. |
| FR-M3-061 | Alerts support search and severity/type/contract/status/time filters. | M3.7.F02 | §7.6 pp14 | Each specified filter scopes authorized alerts. |
| FR-M3-062 | Alert table displays severity, name, source, contract/target, occurrences, last triggered and status. | M3.7.F02 | §7.6 pp14 | Every specified field is represented. |
| FR-M3-063 | New alerts are Open; acknowledgement means reviewed/aware without resolving the condition. | M3.7.F03 | §7.6; 10.3; 11 pp14,15,19,22 | Acknowledge leaves condition handling separate. |
| FR-M3-064 | Authorized users can resolve and reopen alerts; reopen returns resolved alert to Open under policy. | M3.7.F03 | §7.6; 10.3; 11 pp14,15,19,22 | The model does not persist an invented terminal Reopened state. |
| FR-M3-065 | Authorized users add investigation notes and review status history and associated event/transaction records. | M3.7.F03 | §7.6; 10.3; 11 pp14,15,19,22 | Evidence/history/notes are accessible for selected alert. |
| FR-M3-066 | Watcher recovery is independent of alert acknowledgement/resolution. | M3.7.F03 | §7.6; 10.3; 11 pp14,15,19,22 | Recovered operational fault does not auto-resolve activity alert. |
| FR-M3-067 | Alert acknowledge and resolve emit shared audit events. | M3.7.F03 | §7.6; 10.3; 11 pp19 | M5 receives those operations. |
| FR-M3-068 | M5 resolves alert-triggered recipients from rule-named members, default PMs/Developers. | M3.7.F04 | §7.6; 9.6; 9.7; 9.8; 9.9; 10.2; 10.3; 10.4 pp20 | M3 supplies context and M5 delivers/stores read state. |
| FR-M3-069 | M3 uses shared audit function for watcher add/remove, rule change and alert acknowledge/resolve. | M3.7.F04 | §7.6; 9.6; 9.7; 9.8; 9.9; 10.2; 10.3; 10.4 pp19 | No separate M3 audit table is introduced. |
| FR-M3-070 | Monitoring health is available to contract page, project dashboard and release report. | M3.7.F04 | §7.6; 9.6; 9.7; 9.8; 9.9; 10.2; 10.3; 10.4 pp9,18 | Read contracts retain correct project and provenance context. |
