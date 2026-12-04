# Assumptions and decisions

The updated November 18 baseline is authoritative over historical proposals and project context. Figma describes the current design; it does not define undocumented behavior or prove code exists.

| Classification | Use |
| --- | --- |
| SPEC-CONFIRMED | Directly stated in the 24-page specification |
| FIGMA-OBSERVED | Saved hierarchy, text, component or reaction evidence |
| BOTH-CONFIRMED | Matching evidence from both sources |
| DERIVED | Necessary implication with reasoning stated |
| PROPOSED | Recommendation awaiting a team decision |
| UNRESOLVED | Missing, conflicting or ambiguous evidence |
| OUT-OF-SCOPE | Explicit baseline exclusion |

Confirmed architecture: Docker Compose web/api/worker/postgres/hardhat-node, PostgreSQL queue, fresh per-run containers, M1-controlled encrypted signing, M4 run approval, M2 confirmed-only Registry, M3 watcher/event/transaction/rule/alert responsibilities and M5 shared authorization/audit/notifications.

Historical Redis/BullMQ, production/mainnet custody, Release Candidate, artifact approval lifecycles, Security Reviewer/Operations/Viewer project roles and mandatory AI assistant are not current baseline decisions. Frameworks, schema completion, encryption mechanics and queue adapter depend on explicit decisions; React mentioned in historical discussions is not promoted to an authoritative baseline choice by this package.

[Unresolved decisions](11-Audit-and-Reviews/Unresolved-Decisions.md) preserve source gaps and recommendations. No new product decision has been made by generating this documentation. Diagrams express required logical interactions; transport, transaction boundaries and guards are not finalized unless stated.

## Agreed M2 decisions — 2026-11-19

> **Partly superseded (Dec 2026 reconciliation).** Self-approval is now a per-project option (F7-B, 30 Nov), Developers on the run-approver list can approve, one decision per run (F7-D), automatic Local-only approval when the PM turns off "Require human approval" (C-44), and watcher start is a per-environment setting (C-04). See "Decisions applied — December 2026" below. The 19 Nov bullets are kept as dated history.

- PM approval belongs to a Pipeline Run and its validated artifacts, not a deployment request or target network. Every deployment target requires the run to be approved; one approval applies across policy-allowed networks and repeated deployments.
- The run initiator cannot approve their own run; another authorized PM must approve.
- Only a PM/Developer with active access to the selected project may deploy; M5-backed authorization is enforced server-side and rechecked before signing.
- An ambiguous post-broadcast result is Unknown / Reconciliation Needed. Block redeployment until chain reconciliation establishes a safe outcome.
- Registry registration is idempotent. A Registry write failure triggers Registry-sync retry only, never redeployment.
- Deployment, Registry and watcher statuses are independent. M2 completes after Registry registration; mandatory M3 watcher initialization/recovery is asynchronous and does not alter deployment success.


## Decisions applied — December 2026

Source: merged project context v1.3 (treated as final by the owner on 2 Dec 2026), its owner answers of 26–30 Nov 2026, and owner decisions of 2 Dec 2026. Full record: [Reconciliation-Log](13-Reconciliation-2026-12/Reconciliation-Log.md).

- **One approval, on the run (F7-A, 27 Nov):** required for Local Hardhat and Sepolia; no Deployment Request approval; M2's review is a confirmation plus preflight; the signer trusts only persisted state.
- **Approvers (30 Nov):** the project PM plus Developers on the project's run-approver list; only the PM edits the list.
- **Self-approval (F7-B, 30 Nov):** per-project option, toggled only by the PM, off by default; audited when used.
- **One decision per run (F7-D):** no quorum in MVP; voting not decided.
- **"Require human approval" (C-44, 30 Nov):** default on; PM only; Local Hardhat only; off = automatic system approval (audited); Sepolia always needs a human approval, which can be added later to the same run.
- **Policy save (F7-C):** asks whether to reevaluate runs waiting for approval; approved runs excluded.
- **Release branch (F7-E, 30 Nov):** `main`; non-release-branch runs build, test, scan and are evaluated but are never approved or deployed.
- **Findings (F7-F1):** correlated across comparable scans; Fixed only from complete comparable scans.
- **Environments (Q-17, 30 Nov):** no "Who can deploy" field; read-only Deployment rules; deploy permission stays with PM and Developer.
- **Watchers (C-04, 26 Nov):** start per environment setting (default on); six M3 watcher states; "Healthy" only as an aggregate.
- **Alerts (C-07):** Reopen → Open; a new occurrence after resolution creates a new alert.
- **Stack:** NestJS + Next.js working choices (not finalized); PostgreSQL (Neon in use); Hardhat only; **job queue = PostgreSQL with pg-boss (owner decision 2 Dec 2026)**.
- **Team:** Trishan (M1) is team lead; Kaveesha (M4) is design lead. Development has not started.
- **Archive project (2 Dec):** BR-023. **Organization ownership (2 Dec):** BR-024.
- **Design:** Finalized Figma page `6290:39578` is the visual reference; where it conflicts with these decisions the decisions win (CF-01) and the frames are design-sync items.
