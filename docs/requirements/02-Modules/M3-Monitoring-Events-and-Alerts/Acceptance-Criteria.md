# M3 acceptance criteria

These criteria express supported requirements. Any numerical lag threshold, backoff schedule, grouping key or transaction-acquisition approach requires a recorded decision before its test can be finalized.

## M3.1.F01 — Create a watcher for a Registry contract

- AC-M3.1.F01-01: Given any successful deployment registered in the Contract Registry, M2 hands off the registered contract context and M3 initializes a watcher asynchronously. Duplicate handoff delivery does not create duplicate watchers. Watcher startup failure is tracked as M3 Failed and does not change M2 Confirmed or Registry Registered.
- AC-M3.1.F01-02: Given manual addition, the selected Registry contract and selected events define the watcher.
- AC-M3.1.F01-03: Watcher creation calls the shared audit service.

Readiness: PARTIALLY DEFINED. Source: PDF §7.1, pp. 9, 10.

## M3.1.F02 — Configure event subscriptions and watcher settings

- AC-M3.1.F02-01: Watcher settings expose all specified configuration groups.
- AC-M3.1.F02-02: Disabled subscriptions are distinguishable from paused monitoring.

Readiness: PARTIALLY DEFINED. Source: PDF §7.1, pp. 10, 11.

## M3.1.F03 — Test connection, pause and resume monitoring

- AC-M3.1.F03-01: Disconnect invoked by a permitted user results in Paused.
- AC-M3.1.F03-02: RPC communication failure results in Disconnected.
- AC-M3.1.F03-03: Turning Events Live off does not invoke Disconnect.

Readiness: PARTIALLY DEFINED. Source: PDF §7.1, pp. 10, 11.

## M3.1.F04 — Represent watcher operational status and health

- AC-M3.1.F04-01: All six defined statuses retain their source meanings.
- AC-M3.1.F04-02: A recovered failure record does not automatically imply an activity alert is Resolved.
- AC-M3.1.F04-03: Health count includes only Active watchers within the accepted delay.

Readiness: PARTIALLY DEFINED. Source: PDF §7.1, §7.2, pp. 10, 11.

## M3.2.F01 — Poll confirmed blockchain ranges and retain progress

- AC-M3.2.F01-01: Polling uses the M1 queue and configured 2-second cadence.
- AC-M3.2.F01-02: An unconfirmed event is not indexed early.
- AC-M3.2.F01-03: After an interruption, missed blocks are processed from the saved successful position.

Readiness: PARTIALLY DEFINED. Source: PDF §7.1, §7.2, pp. 10, 11.

## M3.2.F02 — Decode, persist and deduplicate events

- AC-M3.2.F02-01: Retrying the same network/transaction/log identity does not increase valid event count.
- AC-M3.2.F02-02: Stored metadata includes block hash and transaction index even though the preliminary table omits their dedicated columns.
- AC-M3.2.F02-03: A decode failure creates operational failure evidence.

Readiness: PARTIALLY DEFINED. Source: PDF §7.1, §7.3, §11, pp. 10, 12, 22.

## M3.2.F03 — Reconcile chain reorganizations

- AC-M3.2.F03-01: A replaced indexed block triggers reconciliation and affected-range reprocessing.
- AC-M3.2.F03-02: Invalidated events do not remain counted as valid 24-hour events.
- AC-M3.2.F03-03: Related alerts are updated where necessary without treating recovery as user resolution.

Readiness: PARTIALLY DEFINED. Source: PDF §7.1, §7.4, pp. 10, 12.

## M3.2.F04 — Retry temporary failures and catch up missed blocks

- AC-M3.2.F04-01: A temporary RPC outage retries automatically and later processes missed blocks.
- AC-M3.2.F04-02: Worker restart/lease recovery does not duplicate events.
- AC-M3.2.F04-03: Recovering a watcher does not auto-resolve an activity alert.

Readiness: PARTIALLY DEFINED. Source: PDF §7.1, §7.4, pp. 10, 12.

## M3.3.F01 — Show watcher health, valid-event count and indexing progress

- AC-M3.3.F01-01: An empty watcher set shows No watchers configured.
- AC-M3.3.F01-02: 24-hour count excludes invalidated events.
- AC-M3.3.F01-03: A lagging watcher is not hidden by another watcher’s newer indexed block.
- AC-M3.3.F01-04: Unknown height does not display an unqualified Synced value.

Readiness: PARTIALLY DEFINED. Source: PDF §7.2, pp. 11.

## M3.3.F02 — Explore event throughput, monitored contracts and recent failures

- AC-M3.3.F02-01: Overview presents specified columns and hourly event series.
- AC-M3.3.F02-02: Changing network scopes displayed monitoring information.
- AC-M3.3.F02-03: View All exposes complete failure history capability.

Readiness: PARTIALLY DEFINED. Source: PDF §7.2, pp. 11.

## M3.4.F01 — Search, filter, freeze display and export events

- AC-M3.4.F01-01: Search and all four filters work against indexed events.
- AC-M3.4.F01-02: After Live is disabled, new backend events can still be indexed.
- AC-M3.4.F01-03: CSV contains the selected/filtered records within authorized scope.

Readiness: PARTIALLY DEFINED. Source: PDF §7.3, pp. 11, 12.

## M3.4.F02 — Inspect event evidence and release context

- AC-M3.4.F02-01: Event detail contains every required identity field.
- AC-M3.4.F02-02: Raw log and decoding ABI correspond to the displayed decoded event.
- AC-M3.4.F02-03: Release context traces to the event’s Registry contract version and deployment.

Readiness: PARTIALLY DEFINED. Source: PDF §7.3, pp. 12.

## M3.5.F01 — Record operational failure types and recovery status

- AC-M3.5.F01-01: All six supported failure types can be distinguished.
- AC-M3.5.F01-02: Error, Retrying and Recovered preserve specified meanings.
- AC-M3.5.F01-03: An incident can be Recovered without overwriting the watcher’s independent state or an alert’s status.

Readiness: PARTIALLY DEFINED. Source: PDF §7.4, pp. 12, 13.

## M3.5.F02 — Inspect complete failure history

- AC-M3.5.F02-01: History includes all specified columns.
- AC-M3.5.F02-02: View resolves the selected failure.
- AC-M3.5.F02-03: Last-seen timestamps are identified as UTC.

Readiness: PARTIALLY DEFINED. Source: PDF §7.4, pp. 12.

## M3.6.F01 — Create, view, edit, enable and disable alert rules

- AC-M3.6.F01-01: Invalid required parameters prevent enabling a rule.
- AC-M3.6.F01-02: Rule type and severity use only confirmed sets.
- AC-M3.6.F01-03: Disabled rules are excluded from enabled-rule evaluation.
- AC-M3.6.F01-04: Rule changes create shared audit evidence.

Readiness: PARTIALLY DEFINED. Source: PDF §7.5, §10.4, §11, pp. 13, 14, 20, 22.

## M3.6.F02 — Define event-based conditions

- AC-M3.6.F02-01: All four specified event conditions are expressible.
- AC-M3.6.F02-02: A configured >500 Deposited/one-hour example uses that rule’s values rather than a hardcoded global threshold.

Readiness: PARTIALLY DEFINED. Source: PDF §7.5, pp. 13, 14.

## M3.6.F03 — Collect transaction evidence for transaction-based conditions

- AC-M3.6.F03-01: Failed transaction count/rate do not derive solely from emitted events.
- AC-M3.6.F03-02: Specific function detection uses decoded call evidence where applicable.
- AC-M3.6.F03-03: Internal-call claims are limited to verified trace capability.

Readiness: BLOCKED BY DECISION. Source: PDF §7.5, pp. 13, 14.

## M3.7.F01 — Evaluate enabled rules, create and group alerts

- AC-M3.7.F01-01: A satisfied enabled rule produces the specified alert evidence.
- AC-M3.7.F01-02: Repeated evaluation of the same occurrence does not create unnecessary duplicate alerts.
- AC-M3.7.F01-03: New alert notification event is published to M5.

Readiness: PARTIALLY DEFINED. Source: PDF §7.6, pp. 14, 15.

## M3.7.F02 — Search and filter the alert inbox

- AC-M3.7.F02-01: All four tabs exist.
- AC-M3.7.F02-02: All five filter dimensions and search are supported.
- AC-M3.7.F02-03: The required columns are provided from alert/rule/Registry data.

Readiness: PARTIALLY DEFINED. Source: PDF §7.6, pp. 14.

## M3.7.F03 — Acknowledge, resolve, reopen and investigate alerts

- AC-M3.7.F03-01: Acknowledgement never implies condition resolution.
- AC-M3.7.F03-02: Resolve/reopen preserve defined meanings.
- AC-M3.7.F03-03: Notes and status history are reviewable.
- AC-M3.7.F03-04: Acknowledged/resolved audit events use shared service.
- AC-M3.7.F03-05: Failure recovery does not force alert resolution.

Readiness: PARTIALLY DEFINED. Source: PDF §7.6, §10.3, §11, pp. 14, 15, 19, 22.

## M3.7.F04 — Publish alert notifications and monitoring evidence to shared services

- AC-M3.7.F04-01: Generated alert reaches rule-named/default recipients through M5.
- AC-M3.7.F04-02: M3 creates no duplicate private audit/notification store.
- AC-M3.7.F04-03: Report/contract-page health can reference watcher evidence without labeling contract secure.

Readiness: PARTIALLY DEFINED. Source: PDF §7.6, §9.6, §9.7, §9.8, §9.9, §10.2, §10.3, §10.4, pp. 14, 18, 19, 20.


Current agreed decisions in [confirmed shared invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern this document: every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced. (Updated Dec 2026 — RC-01/RC-04/RC-11, E-0022; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
