# M2 functional architecture

The four submodules are logical capability boundaries under one owner. The PDF specifies web/api/worker/postgres/hardhat-node deployment units (§2, p2), not one service per feature.

| Submodule | Owned operations | Internal dependency | External/module dependency | Owned data | Relevant UI and flow |
|---|---|---|---|---|---|
| M2.1 | Run/artifact selection, environment/ABI validation, estimation and review | Hands validated context to M2.2 | M1 artifacts/environments/balance, M4 run approval, M5 membership | No confirmed separate draft entity | Wizard; FLOW-M2-001 |
| M2.2 | Authoritative preflight, transaction creation, M1 signer call, submit/confirm/reconcile | Feeds history and Registry | M1 queue/signer; RPC; M4 evidence; M5 audit/notification | deployments, transactions | Pending, Confirmed, Failed; Unknown / Reconciliation Needed is an internal recovery condition; FLOW-M2-002/003 |
| M2.3 | Scoped attempt list/detail and repeat-deploy entry | Reads execution evidence; repeat returns to preparation | M1/M4 evidence references; M5 report | Same M2 attempts, no duplicate copy | Release (CD) Pipelines; FLOW-M2-004 |
| M2.4 | Confirmed identity, supersession/reset, contract evidence | Consumes confirmed M2.2 attempt | M1 artifact; M3 events/health; M5 dashboard/report | registry_entries | Registry, contract details; FLOW-M2-005/006 |

## Transaction boundary

The browser supplies input and may display eligibility. The API/worker must enforce permissions and checks. M1’s signing capability decrypts the key internally. M2 holds deployment/transaction evidence, not keys. Ethereum RPC submission establishes a hash; receipt plus Local 1 or Sepolia 2 confirmations establishes success. Registry creation then supplies the stable contract identity consumed by monitoring.

## Independent state dimensions

| Dimension | Owner | Supported meaning |
|---|---|---|
| Run outcome | M1 | Passed, Policy blocked, Compile failed, Test failed, Cancelled, Execution error |
| Policy result | M4 | Allowed, Review required, Blocked |
| Run approval | M4 | Approved or Rejected for deployment eligibility; approval is required for every target and attached to the Pipeline Run. Pending is the pre-decision state. |
| Artifact kind/integrity | M1 | Deployable/Test only; immutable bytes and matching fingerprint, not approval states |
| Deployment outcome | M2 | UI: Pending (umbrella for Submitted/Confirming), Confirmed, Failed; detail shows exact stage. Unknown / Reconciliation Needed is an internal recovery state. |
| Registry lifecycle | M2 | Active, Superseded, Local network reset |
| Watcher/health/failure | M3 | Separate operational dimensions, not deployment or contract security states |

The UI deployment list uses Pending as the umbrella label for Submitted/Confirming; detail view exposes the exact stage and confirmation count. Unknown / Reconciliation Needed is an internal recovery condition. Registry sync (Sync Pending/Registered/Sync Failed) and watcher status (the six M3 watcher states (Starting, Active, Lagging, Paused, Disconnected, Error); M2 summary mapping OPEN, DEC-M2-013) are separate from deployment outcome. Registry version supersession and Local reset are supported events, but family scope and precedence are open. See [Open decisions](Open-Decisions.md). (Updated Dec 2026 — RC-12, E-0371; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
