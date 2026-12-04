# Reconciliation log — December 2026

**Package:** ChainOps engineering documentation, updated from `ChainOps-Documentation-Final-2026-11-21.zip` (that original is unchanged).
**Applied:** 2 December 2026, after the owner approved all review items (report of 1 Dec 2026).
**Sources:** merged project context v1.3 (treated as final by the owner on 2 Dec 2026), the Finalized Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`, read-only, observed 1 Dec 2026), and owner decisions of 2 Dec 2026 (CF-03 queue, OD-01 archive, OD-02 organization rules, and the recommended answers to the four archive/organization questions).

## Decisions taken in the review

| Item | Decision |
| --- | --- |
| Q-01 | Context file v1.3 treated as final; all DECIDED items confirmed |
| Q-02 | No separate SRS/Proposal to compare; the context file is the reference |
| Q-03 / CF-01 | Option A: written decisions win; conflicting Figma copy is a design-sync item |
| CF-02 | Run-approver list is the single exception to "no per-person permissions" |
| CF-03 | PostgreSQL queue with pg-boss; Redis/BullMQ not used (owner decision; M1 owns it) |
| CF-04, CF-05, CF-06 | Recommended options |
| RC-01 … RC-20 | All approved |
| ZO-01 … ZO-13 | Keep (no ZIP-only content removed) |
| OD-01 | Archive in scope; behaviour per BR-023; restore allowed; PM, Org Owner, Org Admin archive and restore |
| OD-02 | One Owner at a time; only the Owner deletes the organization or transfers ownership; Owner can't leave before transferring; Admin can't remove the Owner; sole PM can't be removed |
| PR-01 … PR-04 | Accepted |

## Applied change IDs

| ID | Summary | Edit entries | Files |
| --- | --- | --- | --- |
| CF-02 | Run-approver list as the single exception to "no per-person permissions" | 43 | 5 |
| CF-03 | Job queue decided: PostgreSQL with pg-boss (owner decision 2 Dec 2026) | 5 | 4 |
| CF-05 | Only the PM changes "Require human approval"; Owner/Admin "Yes*" stays OPEN | 2 | 2 |
| CF-06 | Listed-Developer notification recorded as PROPOSED (DEC-M4-012) | 4 | 4 |
| OD-01 | Archive/restore project decided (BR-023, FR-M5-090/091, DEC-M5-013) | 24 | 11 |
| OD-02 | Organization ownership/deletion/leave/removal decided (BR-024, FR-M5-092/093, DEC-M5-014) | 20 | 7 |
| RC-01 | Self-approval: ban → per-project option (PM-controlled, off by default), audited | 144 | 53 |
| RC-02 | Run approvers: PM plus Developers on the run-approver list; PM-only edits | 97 | 29 |
| RC-03 | One decision per run (MVP); multi-approval counts removed | 107 | 32 |
| RC-04 | "Require human approval" toggle and automatic Local-only approval (C-44); FR-M4-048, BR-022 | 46 | 27 |
| RC-05 | Policy save reevaluates pending runs (F7-C); FR-M4-049 | 22 | 8 |
| RC-06 | Release branch `main`; non-release-branch runs never approved or deployed (F7-E) | 12 | 10 |
| RC-07 | Finding correlation across scans resolved in principle (F7-F1) | 8 | 6 |
| RC-08 | Cross-module gate contracts (F7-F2); signer trusts persisted state only | 3 | 3 |
| RC-09 | Local Hardhat "any passed run" wording corrected in UI contracts | 7 | 6 |
| RC-10 | Environments: read-only Deployment rules replace "Who can deploy" (Q-17) | 7 | 6 |
| RC-11 | Watcher start per environment setting, default on (C-04) | 86 | 39 |
| RC-12 | Six M3 watcher states; Healthy only as aggregate | 13 | 11 |
| RC-13 | Alert recurrence/reopen (C-07) | 3 | 3 |
| RC-14 | Stack status: NestJS/Next.js working choices, Neon, Hardhat only | 5 | 3 |
| RC-15 | Module owners: Trishan (M1, team lead), Kaveesha (M4, design lead) | 3 | 1 |
| RC-16 | Finalized Figma page as visual reference; crosswalk; new frames documented | 11 | 9 |
| RC-17 | FIGMA-CHANGES-REQUIRED: design-sync items DS-01…DS-13 | 4 | 1 |
| RC-18 | Decision registers updated; 9 new canonical decisions (72 total) | 60 | 9 |
| RC-19 | Front matter: dated reconciliation sections; sources | 10 | 6 |
| RC-20 | Readiness notes (categories unchanged), tests, issues | 17 | 3 |

Edit entries total: 400 (some entries carry several IDs). Every entry is listed with its verbatim previous wording in [Superseded-Wording.md](Superseded-Wording.md).

## Files changed (102)

- `00-System-Overview/End-to-End-Lifecycle.md`
- `00-System-Overview/Feature-Catalog.csv`
- `00-System-Overview/Functional-Decomposition.md`
- `01-Requirements/Business-Rules.md`
- `01-Requirements/Permissions-and-RBAC.md`
- `01-Requirements/Traceability-Matrix.csv`
- `01-Requirements/Use-Case-Catalog.md`
- `02-Modules/M1-Pipeline-and-Execution/Acceptance-Criteria.md`
- `02-Modules/M1-Pipeline-and-Execution/Data-Contracts.md`
- `02-Modules/M1-Pipeline-and-Execution/Interface-Contracts.md`
- `02-Modules/M1-Pipeline-and-Execution/Open-Decisions.md`
- `02-Modules/M1-Pipeline-and-Execution/Requirements.md`
- `02-Modules/M1-Pipeline-and-Execution/Submodules/Environments-and-Wallets/M1.6.F01.md`
- `02-Modules/M1-Pipeline-and-Execution/UI-Specification.md`
- `02-Modules/M1-Pipeline-and-Execution/Workflows.md`
- `02-Modules/M2-Deployment-and-Registry/Acceptance-Criteria.md`
- `02-Modules/M2-Deployment-and-Registry/Diagrams/D-M2-002-Registry-Lifecycle.mmd`
- `02-Modules/M2-Deployment-and-Registry/Functional-Architecture.md`
- `02-Modules/M2-Deployment-and-Registry/Interface-Contracts.md`
- `02-Modules/M2-Deployment-and-Registry/Open-Decisions.md`
- `02-Modules/M2-Deployment-and-Registry/Requirements.md`
- `02-Modules/M2-Deployment-and-Registry/Submodules/Contract-Registry/M2.4.F01.md`
- `02-Modules/M2-Deployment-and-Registry/Submodules/Deployment-Execution/M2.2.F02.md`
- `02-Modules/M2-Deployment-and-Registry/UI-Specification.md`
- `02-Modules/M2-Deployment-and-Registry/Workflows.md`
- `02-Modules/M3-Monitoring-Events-and-Alerts/Acceptance-Criteria.md`
- `02-Modules/M3-Monitoring-Events-and-Alerts/Data-Contracts.md`
- `02-Modules/M3-Monitoring-Events-and-Alerts/Interface-Contracts.md`
- `02-Modules/M3-Monitoring-Events-and-Alerts/Open-Decisions.md`
- `02-Modules/M3-Monitoring-Events-and-Alerts/Requirements.md`
- `02-Modules/M3-Monitoring-Events-and-Alerts/Submodules/Watcher-Management/Features.md`
- `02-Modules/M3-Monitoring-Events-and-Alerts/UI-Specification.md`
- `02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md`
- `02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`
- `02-Modules/M4-Security-and-Governance/Data-Contracts.md`
- `02-Modules/M4-Security-and-Governance/Diagrams/DIAG-M4-001-Governance-Sequence.mmd`
- `02-Modules/M4-Security-and-Governance/Diagrams/DIAG-M4-002-Policy-and-Approval.mmd`
- `02-Modules/M4-Security-and-Governance/Functional-Architecture.md`
- `02-Modules/M4-Security-and-Governance/Interface-Contracts.md`
- `02-Modules/M4-Security-and-Governance/Open-Decisions.md`
- `02-Modules/M4-Security-and-Governance/Requirements.md`
- `02-Modules/M4-Security-and-Governance/Submodules/Finding-Lifecycle/Features.md`
- `02-Modules/M4-Security-and-Governance/Submodules/Governance-Integration/Features.md`
- `02-Modules/M4-Security-and-Governance/Submodules/Release-Policy/Features.md`
- `02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`
- `02-Modules/M4-Security-and-Governance/UI-Specification.md`
- `02-Modules/M4-Security-and-Governance/Workflows.md`
- `02-Modules/M5-Platform-and-Access/Acceptance-Criteria.md`
- `02-Modules/M5-Platform-and-Access/Data-Contracts.md`
- `02-Modules/M5-Platform-and-Access/Figma-Gaps.md`
- `02-Modules/M5-Platform-and-Access/Interface-Contracts.md`
- `02-Modules/M5-Platform-and-Access/Open-Decisions.md`
- `02-Modules/M5-Platform-and-Access/Requirements.md`
- `02-Modules/M5-Platform-and-Access/Submodules/Membership-and-Authorization/README.md`
- `02-Modules/M5-Platform-and-Access/Submodules/Project-Lifecycle/README.md`
- `02-Modules/M5-Platform-and-Access/Submodules/Release-Evidence/README.md`
- `02-Modules/M5-Platform-and-Access/UI-Specification.md`
- `02-Modules/M5-Platform-and-Access/Workflows.md`
- `03-UI-UX/Action-Behavior-Contracts.csv`
- `03-UI-UX/Action-Behavior-Contracts.md`
- `03-UI-UX/Form-Specifications.md`
- `03-UI-UX/Supplemental-Form-Contracts.csv`
- `03-UI-UX/Table-Specifications.md`
- `03-UI-UX/UI-Architecture.md`
- `04-Architecture/Atomicity-and-Recovery-Review.md`
- `04-Architecture/Integration-Architecture.md`
- `04-Architecture/Security-Architecture.md`
- `04-Architecture/Shared-Services.md`
- `04-Architecture/Technology-Stack.md`
- `05-Data/Data-Dictionary.csv`
- `05-Data/Domain-Model.md`
- `05-Data/Entity-Catalog.md`
- `06-Interfaces/API-Capability-Catalog.csv`
- `06-Interfaces/API-Capability-Catalog.md`
- `06-Interfaces/Cross-Module-Integration-Matrix.csv`
- `06-Interfaces/Events-and-Jobs.md`
- `06-Interfaces/Proposed-Command-and-Result-Contracts.md`
- `07-Workflows/Deployment-and-Registry.md`
- `07-Workflows/Pipeline-Lifecycle.md`
- `07-Workflows/Security-and-Approval.md`
- `08-Diagrams/State-Machines/D-STATE-002.md`
- `08-Diagrams/State-Machines/D-STATE-002.mmd`
- `09-Verification/Acceptance-Criteria.md`
- `09-Verification/Coverage-Matrix.csv`
- `09-Verification/Final-Feature-Readiness.csv`
- `09-Verification/Test-Strategy.md`
- `10-Development-Planning/Module-Ownership.md`
- `10-Development-Planning/Proposed-GitHub-Issues.csv`
- `10-Development-Planning/Proposed-GitHub-Issues.md`
- `11-Audit-and-Reviews/Canonical-Open-Decisions.csv`
- `11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md`
- `11-Audit-and-Reviews/Decision-Aliases.csv`
- `11-Audit-and-Reviews/Unresolved-Decisions.md`
- `ASSUMPTIONS-AND-DECISIONS.md`
- `DOCUMENTATION-INDEX.md`
- `EXECUTIVE-SUMMARY.md`
- `FIGMA-CHANGES-REQUIRED.md`
- `FINAL-IMPLEMENTATION-READINESS.md`
- `FINAL-OPEN-DECISIONS.md`
- `README.md`
- `REVIEW-SUMMARY.md`
- `SOURCE-REGISTER.md`

## Files added

- `03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv`
- `13-Reconciliation-2026-12/Integrity-Report.md`
- `13-Reconciliation-2026-12/Reconciliation-Log.md`
- `13-Reconciliation-2026-12/Superseded-CSV-Rows.csv`
- `13-Reconciliation-2026-12/Superseded-Diagrams/02-Modules/M2-Deployment-and-Registry/Diagrams/D-M2-002-Registry-Lifecycle.mmd`
- `13-Reconciliation-2026-12/Superseded-Diagrams/02-Modules/M4-Security-and-Governance/Diagrams/DIAG-M4-001-Governance-Sequence.mmd`
- `13-Reconciliation-2026-12/Superseded-Diagrams/02-Modules/M4-Security-and-Governance/Diagrams/DIAG-M4-002-Policy-and-Approval.mmd`
- `13-Reconciliation-2026-12/Superseded-Diagrams/08-Diagrams/State-Machines/D-STATE-002.md`
- `13-Reconciliation-2026-12/Superseded-Diagrams/08-Diagrams/State-Machines/D-STATE-002.mmd`
- `13-Reconciliation-2026-12/Superseded-Wording.md`
- `PACKAGE-MANIFEST-2026-12.json`
- `13-Reconciliation-2026-12/Reconciliation-Log.md` (this file)
- `13-Reconciliation-2026-12/Integrity-Report.md`
- `PACKAGE-MANIFEST-2026-12.json`

## Where superseded material is preserved

- **Wording:** [Superseded-Wording.md](Superseded-Wording.md) — every replaced passage verbatim, with entry IDs (E-nnnn) that the edited files point to.
- **CSV rows:** [Superseded-CSV-Rows.csv](Superseded-CSV-Rows.csv) — the complete original row for every changed CSV row.
- **Diagrams:** [Superseded-Diagrams/](Superseded-Diagrams/) — original sources of D-STATE-002 (.mmd and .md), DIAG-M4-001, DIAG-M4-002 and D-M2-002.
- **Historical narrative kept in place:** the 19 Nov sections of ASSUMPTIONS-AND-DECISIONS, EXECUTIVE-SUMMARY and REVIEW-SUMMARY were not rewritten; each carries a dated "partly superseded" note.
- **Snapshots not edited:** Nov-18/19 Figma evidence and inventories, screenshots, 12-Source-Evidence (spec PDF, page extracts, JSON snapshots), Finding-Register, Second-Pass change log and audit, Figma-Changes-2026-11-19, M1-Changes-2026-11-19, Figma-Gap-Analysis, correction/prototype registers, the original PACKAGE-MANIFEST.json, checksums, Validation-Report.json, PACKAGE-INTEGRITY-REPORT and DIAGRAM-VALIDATION.

## What remains unresolved

- Exact state names for automatic Local approval, and how rejecting an auto-approved run affects Local eligibility (DEC-M4-011).
- Storage and audit details of the self-approval option and run-approver list (DEC-M4-009/010); notification of listed Developers (DEC-M4-012, PROPOSED yes).
- Edit/cancel rules for deployment attempts (DEC-M2-012); M2 summary of the six watcher states (DEC-M2-013).
- Project deletion semantics (DEC-M5-003; archive is decided separately); archived-state storage (DEC-M5-013); organization-deletion cascade and audit entries (DEC-M5-014).
- Backend framework finalization (NestJS current), pg-boss version pin, Neon vs Compose database (DEC-M1-001, Q-09).
- Every other OPEN item in [FINAL-OPEN-DECISIONS](../FINAL-OPEN-DECISIONS.md) is unchanged. Readiness categories are unchanged (no feature moved to READY).
- Figma: design-sync items DS-01 … DS-13 in [FIGMA-CHANGES-REQUIRED](../FIGMA-CHANGES-REQUIRED.md). No Figma edits were made.

## Limits of this update

- New Finalized-page screenshots could not be added (the workspace can't download Figma images); the 38 Nov-19 PNGs remain historical.
- The Proposal, SRS v1.0 and handovers F1–F7 were not available directly; their content entered only through the context file.
- The decisions of 2 Dec 2026 (pg-boss, archive, organization rules) are recorded here but not yet in the project context file.
