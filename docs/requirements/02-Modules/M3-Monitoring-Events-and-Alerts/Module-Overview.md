# Module 3 overview

M3 gives a project continuous visibility into deployed smart-contract runtime activity. It follows contracts already recorded by M2, indexes confirmed events, reports whether its own monitoring is functioning, evaluates configured Event/Transaction rules and supports alert investigation. The updated baseline expands this beyond a generic event listener (PDF §7 pp9–15).

## Responsibilities and boundaries

| Area | M3 responsibility | Owner of dependency |
|---|---|---|
| Watcher configuration | Associate one Registry contract/network with event subscriptions, confirmations, ABI source and monitoring controls | M2 owns Registry; M1 owns environment and artifact ABI |
| Event evidence | Poll confirmed ranges, decode logs, retain identity/progress, deduplicate and reconcile reorgs | Blockchain/RPC supplies external evidence; M1 queue runs jobs |
| Operational monitoring | Current watcher status/health, individual failure records and indexing lag | M3 owns these models; health does not claim contract security |
| Rule configuration | Validate Event/Transaction conditions, severity, target and parameters | M5 owns membership; M2/M1 supply target/ABI |
| Transaction-rule evidence | Distinct transaction/receipt/call data; source and persistence need decisions | Do not assume M2 deployment transactions cover runtime activity |
| Alerts | Evaluation, duplicate prevention/grouping, lifecycle, notes and evidence/history | M5 owns actual notification and audit storage |
| Shared read data | Monitoring health/activity for contract page, project dashboard and release report | M2/M5 own those consuming pages |

## Inputs and outputs

Inputs: Registry deployment/contract/version/address/network references; environment RPC and confirmations; artifact ABI; selected event subscriptions; rule configuration and project roles; blockchain logs, block identity, transactions and receipts. Optional traces need a capability decision.

Outputs: watcher configuration/current condition; last successfully processed block per watcher; raw/decoded indexed events with provenance; recoverable operational failure records; monitoring metrics; rule definitions; alerts/occurrence evidence/notes/history; notification events and shared audit calls. Exact function/event payloads remain open (§12 p22).

## Scope and exclusions

Supported networks are Local Hardhat and Sepolia (§1 p1; §6.1 p8). A watcher follows a Registry contract; arbitrary external-contract imports are not confirmed. Current rule types are Event and Transaction (§7.5 p13). Infrastructure/Policy labels in Figma are design observations awaiting correction or a later scope decision. Email is future support. No AI assistant dependency, mainnet operation, contract upgrade framework or production asset custody is introduced.

## Authorization

The visually verified PDF role matrix allows project PMs and Developers to manage watchers/rules and acknowledge/resolve alerts (§3 p3). All operations use backend authorization and organization/project isolation. Organization roles do not silently inherit PM authority; the source has broader organization management/view rows that need reconciliation in the global permission review. Reopen and investigation-note actions are described for authorized users in §7.6; their exact role mapping is not separately stated.

## Data consumers and operational failure

M3’s own overview, events, watchers, failures, rules and alerts pages consume this data. M2 contract detail and M5 dashboard/release report consume authorized read contracts. RPC failure, rate limiting, invalid ABI, reorg, database failure and lag must remain distinguishable. A watcher may recover automatically while an alert remains unresolved. Turning off Live freezes displayed events and does not pause the worker.
