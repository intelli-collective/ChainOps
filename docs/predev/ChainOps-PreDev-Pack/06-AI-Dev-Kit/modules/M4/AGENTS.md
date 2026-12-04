<!-- Repo path: apps/api/src/modules/m4-governance/AGENTS.md -->
# M4 Security & Governance — agent instructions

Owner: Kaveesha (design lead) `<GITHUB_USER_M4>` · Backup: `<GITHUB_USER_BACKUP_M4>` · Nest module `GovernanceModule` · DB schema `governance`.
UI code: `apps/web/src/features/m4-governance/` (its `AGENTS.md` points here); M4 also supplies the content of the project Settings → Governance tab (route owned by M5). Root rules in `/AGENTS.md` always apply. Paths are from the repo root.

## Scope
Slither stage and scans; findings (presence, acknowledgement); release policy (versions, "Require human approval" for Local) and policy evaluation; the run approval (exactly one decision per run, human or System for Local only); the deployment-gate query; pending-run reevaluation.

## Owned shared tables (Shared-Tables §6)
`governance.security_scans` (T-22), `governance.findings` (T-23), `governance.policy_versions` (T-24), `governance.policy_evaluations` (T-25), `governance.run_governance` (T-26), `governance.run_approvals` (T-27).
Module-private: per-scan observations (LATER-M4-002).

## Interfaces (Contract-Catalogue §2; types in `packages/contracts/src/m4/`)
Provides:
- C-009 Slither and Policy stage calls (called by M1's run executor) · C-010 `onRunFinalizedInTx` (approval entry, inside M1's outcome transaction).
- C-011 `getRunGovernance` · C-012 `decideRun` (approve/reject) · C-013 `checkRunForTarget` (deployment gate, used by M2 and M1's signer).
- C-014 Policy save and pending-run reevaluation · C-015 `createDefaultInTx` (default policy at project creation) · C-016 scan reads `getForRun` · C-034 dashboard summary reads (M4 part).
Consumes:
- M1: C-007 run reads and evidence, C-008 RunSandbox capability object, C-017 artifacts.
- M5: C-001 (`can()` incl. approver list and self-approval), C-002, C-003, C-004, C-005, C-027 archive, C-030 approver-list changes (via `can`). C-036 helpers.

## Queues and events it produces (Jobs-and-Events — exact names)
- Queues: **none on purpose** — stage calls are direct, the approval entry is created in M1's outcome transaction, reevaluation is synchronous (Gate1 OQ-21).
- Audit (10): `m4.policy.changed`, `m4.policy.human_approval_changed`, `m4.policy.pending_reevaluated`, `m4.run.approved`, `m4.run.rejected`, `m4.run.self_approval_used`, `m4.run.auto_approved`, `m4.run.approval_refused` (standalone), `m4.finding.acknowledged`, `m4.finding.unacknowledged`.
- Notifications: `run.awaiting_approval`, `run.approved`, `run.rejected`. No notification for auto-approval.

## Requirements (S-REQ, `docs/requirements/`)
- FR-M4-001 … FR-M4-049. BR-002, BR-005, BR-006, BR-007, BR-021, BR-022, BR-023.
- Features: M4.1.F01–F02 Slither analysis · M4.2.F01–F02 findings · M4.3.F01–F02 release policy · M4.4.F01–F03 run approval · M4.5.F01–F03 audit, notifications, gate.
- ACs: AC-M4.1.F01-01 … AC-M4.5.F03-R1. Folder: `docs/requirements/02-Modules/M4-Security-and-Governance/`.
- Main ADRs: 022 (governance and run approval), 027 (findings), 021 (audit integrity, untrusted input), 026 rule 13 (stage contract), 028.

## State machines and enums (names only — Shared-Enums-and-States)
SM-3 Run approval (`approval_status` + `approval_source`), SM-4 Policy evaluation, SM-5 Finding presence + acknowledgement, SM-6 Scan. Enums: `PolicyDecision`, `PolicyEvaluationTrigger`, `ApprovalStatus`, `ApprovalSource`, `ApprovalDecision`, `ApprovalFilter`, `GateDenialReason`, `FindingSeverity`, `FindingConfidence`, `FindingPresence`, `ScanStatus`, `ScanFailureReason`, `ScanTool`.

## Permission actions you enforce
`run.approve`, `finding.acknowledge`, `policy.edit`, `policy.requireHumanApproval.edit`. Org roles never satisfy `run.approve`. Governance settings are **PM-only**.

## Deferred decisions
`docs/predev/07-Development-Plan/Deferred-Decisions/M4.md`.

## Tests expected
- Every route: permission denied + archived project (TST-09). `decideRun` called twice / concurrently → exactly one decision (ADR-022).
- `can()` table rows for: Developer self-approval with option off → `SELF_APPROVAL_DISABLED`; Owner/Admin cannot approve; listed Developer can (R-22).
- Gate: Sepolia with `source = system` → denied; non-`main` run → denied; rejected run → denied (one test per `GateDenialReason`).
- Refused approvals write the standalone `m4.run.approval_refused` audit even though the request fails (ADR-021).
- Contract suites for C-010, C-011, C-013 against real + stand-in `apps/api/test/support/stand-ins/m4/` (TST-11). Domain rules (policy combination) are pure unit tests.

## Module rules and pitfalls
1. One approval per run, never per deployment or environment. "Approved automatically" (System) is for Local Hardhat only; Sepolia needs a human (ADR-022).
2. Slither output, finding titles and descriptions are untrusted text from the repository: parse with strict schemas, render escaped, never `dangerouslySetInnerHTML` (ADR-021 rule 5).
3. Stored values come from Shared-Enums even when Figma shows other labels (e.g. Figma "Open" vs `FindingPresence`); raise a design note, do not change codes.
4. Reevaluation is synchronous in the policy-save transaction; it only touches runs still pending.
5. Reason values inside results are unprefixed (`POLICY_BLOCKED`); HTTP `code` carries the `M4_` prefix (ADR-029 R-10).
6. Never read M1 tables for evidence; use C-007 / C-008.

## Stop and ask (in addition to root §8)
- Any change to who may approve, the self-approval rule, the approver list or the human-approval toggle.
- Any new gate denial reason or change to the gate's meaning (M2 and M1 depend on it).
- Adding a queue to M4, or multi-approver voting (LATER-M4-014, post-MVP).
- Policy rule format changes after the first version is stored.
