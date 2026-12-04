# ADR-022 — Governance: one run approval, states and source, auto-approval, reevaluation, policy binding and default

## Status
Accepted (owner, 2026-12-03, Gate 1), with PROPOSED (default) parts for Gate 2 confirmation:
- D1. What a run "newly blocked by reevaluation" shows and stores (rule 4.4).
- D2. No retroactive auto-approval when "Require human approval" is switched off; no revocation when switched on (rule 3.5).
- D3. No auto-approval while the project is archived (rule 3.6).

## Context
Terms used here:
- **Run approval** (or "approval"): the single decision that makes a pipeline run deployable. It belongs to the run, not to a deployment or a network.
- **Approval entry**: M4's current-state row for one run (`run_governance`). **Decision log**: M4's insert-only list of decisions (`run_approvals`).
- **Policy evaluation**: one record of "this run, judged by policy version N, gives Allowed / Review required / Blocked".
- **Gate query**: the read that M2 and the signer use to ask "may run R deploy to network kind K?".
- **Auto-approval**: the system sets Approved for Local Hardhat only, because the PM turned off "Require human approval".

Requirements and decisions:
- One decision per run, approvers = project PM + Developers on the run-approver list (BR-002, BR-006, FR-M4-028, FR-M4-033, DEC-M4-006 / F7-D; master prompt §1.3 Governance).
- Self-approval: per-project option, PM only, off by default (BR-021, DEC-M4-009, FR-M5-089).
- "Require human approval": on by default, PM only, Local Hardhat only; auto-approved runs deploy to Local only; Sepolia always needs a human (BR-022, FR-M4-048, DEC-M4-011, D-STATE-002).
- Policy save asks whether to reevaluate pending runs; approved runs excluded (FR-M4-049).
- Policy Blocked never enters approval or deployment; rejected runs never deploy (BR-005, BR-007, Confirmed-Cross-Module-Invariants).
- Only `main` runs can be approved or deployed (DEC-M4-005 / F7-E; [Gate1 OQ-27, 2026-12-03]).
- Outcome, policy result and approval are independent run dimensions; outcomes are set once (BR-003, FR-M1-049).
- The signer and deployment worker trust only the persisted approval state and its source (RC-08, F7-010).
- Owner decisions: [Gate1 OQ-20, 2026-12-03] states + source + own filter; [Gate1 OQ-21, 2026-12-03] synchronous reevaluation; [Gate1 OQ-22, 2026-12-03] binding, precedence, default policy, severities; [Gate1 OQ-19, 2026-12-03] governance settings are PM only; CONFLICT-1 resolved 3 Dec 2026: F7-A one run approval stands.

## Decision

### 1. One approval, on the run (DECIDED)
1.1. A run has **at most one human decision** (Approve or Reject). There is **no Deployment Request approval**, no deployment self-approval and no per-environment approval. M2's "Review and deploy" step is a user confirmation plus backend preflight, not an approval (ADR-025).
1.2. Approval data lives **only in M4-owned tables** (`run_governance`, `run_approvals`, `policy_versions`, `policy_evaluations`). `pipeline_runs` has **no** `approval_status` or `policy_result` copy. M1, M2 and M5 read governance through M4's read API: `m4.governance.getRunGovernance(ctx, runIds[])` (batched) returning, per run, `{approvalStatus, approvalSource, policyDecision, policyVersion, sepoliaEligible, localEligible, closedByReevaluation}` [Gate1 OQ-20; Gate1 routine, IMP-C-021].
1.3. Field shapes (exact columns are Phase 3, `03-Shared-Data/`):
- `run_governance` (one row per run that entered approval): run ID (primary key), project ID, `approval_status`, `approval_source`, current policy evaluation ID, decided at, row version.
- `run_approvals` (insert-only decision log): ID, run ID, project ID, decision `Approved | Rejected`, source `Human | System`, reviewer user ID (empty for System), is self-approval (yes/no), note or reason (reason required on Reject), policy version ID at decision time, created at. A partial unique key allows **at most one Human row per run**, and at most one System row per run [IMP-D-018].

### 2. Approval state names (DECIDED, S-REQ names)
2.1. `approval_status` = **Pending Approval | Approved | Rejected**. A run that never entered approval has no approval entry and is shown as "—" (DEC-M4-008). Never use "Not needed" (stale M1 Workflows text).
2.2. `approval_source` = **Human | System**, set whenever `approval_status` is Approved or Rejected.
2.3. "Approved automatically (Local only)" (D-STATE-002) is stored as **Approved + System**. The UI label is "Auto-approved — Local only".
2.4. Approvals list filters: **Pending** (= Pending Approval and not closed by reevaluation), **Auto-approved — Local only** (= Approved + System; its own filter, **not** part of Pending), **Approved** (= Approved + Human), **Rejected**. The FR-M4-048 label "Auto-approved (Local only) · Awaiting human approval for Sepolia" is shown on rows in the Auto-approved filter.
2.5. Eligibility (read by the gate, rule 6): **Local Hardhat** needs Approved (Human or System). **Sepolia** needs Approved **and** source Human.

### 3. When the approval entry is created (DECIDED; mechanism routine)
3.1. M1 writes the run outcome once (ADR-026). In the **same database transaction**, M1 calls `m4.governance.onRunFinalizedInTx(tx, summary)` [Gate1 routine, IMP-C-022 option B]. The outcome and the approval entry therefore appear together, or not at all.
3.2. M4's rule inside that call, using the **policy version bound at Policy-stage start** (rule 5.1):

| Run facts | Policy decision | "Require human approval" (bound version) | Result |
|---|---|---|---|
| Outcome ≠ Passed, or branch ≠ `main` | any | any | No entry ("—") |
| Passed, `main` | Blocked | any | No entry ("—"). (Blocked already ends the run as Policy blocked; ADR-026) |
| Passed, `main` | Review required | on or off | **Pending Approval**. Review required **never** auto-approves |
| Passed, `main` | Allowed | on | **Pending Approval** |
| Passed, `main` | Allowed | off | **Approved + System** (Local only) |

3.3. Pending Approval → publish notification `run.awaiting_approval` (recipients in ADR-028).
3.4. Approved + System → insert a System row in `run_approvals`, audit `m4.run.auto_approved` with the text "automatic approval — human approval disabled by policy version N" (FR-M4-048), actor = system. No notification.
3.5. PROPOSED (default, D2): switching "Require human approval" **off** does not auto-approve runs that are already Pending Approval (they keep waiting for a human). Switching it **on** does not change runs that are already Approved + System (approved runs are never revoked automatically, FR-M4-049).
3.6. PROPOSED (default, D3): if the project is archived when the entry is created (a race with archive), the entry is created as Pending Approval, never auto-approved. It can't be decided until restore (BR-023).

### 4. The decision command (DECIDED; mechanism routine)
4.1. `m4.approvals.decideRun(ctx, {runId, decision: 'Approve'|'Reject', note?, reason?, requestKey})`. Steps, all in **one transaction**:
1. `assertProjectActiveInTx` (ADR-020) → else `PROJECT_ARCHIVED`.
2. Lock the approval entry (`SELECT … FOR UPDATE`).
3. State check: allowed from **Pending Approval** (Approve or Reject) and from **Approved + System** (Approve or Reject). Anything else → `ALREADY_DECIDED` (returns the current state). The same `requestKey` returns the original success (idempotency, ADR-007).
4. Current policy evaluation must not be Blocked → else `POLICY_BLOCKED`. Branch must be `main` → else `NOT_RELEASE_BRANCH`.
5. Permission: `can(ctx, 'run.approve', run, {runInitiatorUserId})` (ADR-020). Refusals `ROLE_INSUFFICIENT`, `NOT_ON_APPROVER_LIST`, `SELF_APPROVAL_DISABLED`, `PROJECT_ARCHIVED` are audited as `m4.run.approval_refused` in a **separate short transaction** (ADR-028 rule 3), then returned.
6. Reject needs a reason → else `REASON_REQUIRED`.
7. Write: decision log row (source Human, `isSelfApproval`), update `run_governance` (status, source Human, decided at), audit (`m4.run.approved` or `m4.run.rejected`; plus `m4.run.self_approval_used` when the approver started the run), notification job `run.approved` / `run.rejected` to the run's author.
4.2. **Later human approval of an auto-approved run** [Gate1 OQ-20]: Approved + System → Approved + Human. Both decision-log rows are kept. The run becomes Sepolia-eligible, with no new run. Self-approval rules apply to this human decision as to any other.
4.3. **Human rejection of an auto-approved run** [Gate1 OQ-20]: Approved + System → Rejected + Human. The run **loses Local eligibility too** (BR-007). Both rows are kept. An M2 attempt already past its pre-sign re-check is not recalled; every later attempt is refused by the gate (ADR-025).
4.4. Once Approved + Human or Rejected, the entry is final. There is no Approved → Rejected path for a human-approved run and no automatic revocation (D-STATE-002).
4.5. **One decision under concurrency**: the row lock plus the state check means the first valid decision wins. A losing second request gets `ALREADY_DECIDED`. Reevaluation (rule 7) uses the same lock, so it never overwrites a decision [Gate1 routine, IMP-M4-002].
4.6. Archived project: no decision can be made (step 1). The entry keeps its state, and restore makes it decidable again.

### 5. Policy binding, precedence and default (DECIDED [Gate1 OQ-22])
5.1. A run is evaluated against the **policy version that is current when its Policy stage starts**. The evaluation record stores that version ID. (This is different from the pipeline **config** version, which binds when the run is created; ADR-026 rule 4.)
5.2. Rule precedence: **Blocked > Review required > Allowed**. Any matching blocking rule wins. Review-required reasons are kept on the evaluation (D-STATE-009).
5.3. **Default policy v1** is created for every new project, inside the project-creation transaction (ADR-024 rule 6): block on **High** findings; **Review required** on **Medium** findings; **"Require human approval" on**.
5.4. "Require human approval" is a field **inside the versioned release policy** (FR-M4-048 audits "policy version N"). Changing it saves a new policy version.
5.5. Who may change governance settings: **the project PM only** — the self-approval option, the run-approver list and "Require human approval" [Gate1 OQ-19; FR-M5-089, FR-M4-048]. Org Owner/Admin have read access only; listed Developers approve or reject runs and nothing else. Storage and the permission check for the self-approval option and the approver list are in ADR-020 (M5 project settings). Policy edits (including the toggle) need the PM role.
5.6. Policy changes are audited as `m4.policy.changed`; a toggle change also writes `m4.policy.human_approval_changed` (ADR-028).

### 6. Finding severity and scan status (routine, [Gate1 routine, IMP-M4-004; Gate1 OQ-22])
6.1. Finding severity = Slither's own levels: **High, Medium, Low, Informational, Optimization**. Confidence is stored separately. There is no "Critical" (Figma item becomes design sync).
6.2. Finding severity is a different enum from M3 alert severity (Critical / Warning / Info). Never reuse one for the other.
6.3. Scan status = **Running | Succeeded | Failed**, with a failure reason **Timeout | Tool error | Unreadable output**. A run that stopped before the Slither stage has no scan record.

### 7. Reevaluation of pending runs on policy save (DECIDED [Gate1 OQ-21])
7.1. The save request carries `reevaluatePending: true|false` (the "Reevaluate pending runs?" prompt, FR-M4-049).
7.2. If true, reevaluation runs **synchronously inside the policy-save transaction**. There is no window in which a now-blocked run can be approved.
7.3. In scope: entries with status **Pending Approval** that are not already closed by reevaluation. Out of scope: Approved (Human or System), Rejected, and runs with no entry (FR-M4-049).
7.4. For each run in scope: lock the entry; evaluate the stored run evidence (`m1.runs.getEvidence`, ADR-026) and the run's scan findings against the new version; insert a **new** policy evaluation (the old one is kept); point the entry to it.
- Still Allowed or Review required → stays Pending Approval under the new evaluation (no new notification).
- Now **Blocked** → the run **leaves the queue** and can't be approved or deployed (gate denial `POLICY_BLOCKED`). PROPOSED (default, D1): `approval_status` stays Pending Approval in storage (no decision was made, and no new state name is invented); the entry is marked "closed by reevaluation" with the evaluation ID. It is excluded from the Pending filter and from later reevaluations ("blocked runs are not silently reevaluated", FR-M4-049). The UI shows approval as "— (Blocked by policy vN)".
7.5. The M1 run **outcome stays Passed** (BR-003). Run screens show M4's current policy decision next to the outcome.
7.6. One audit event `m4.policy.pending_reevaluated` with the policy version, the reevaluated run IDs and the newly blocked run IDs.

### 8. Deployment-gate query (routine, [Gate1 routine, IMP-C-024])
8.1. `m4.gate.checkRunForTarget(ctx, {runId, targetNetwork: 'local_hardhat'|'sepolia'}) → {allowed, approvalStatus, approvalSource, approvedAt?, approverUserId?, policyDecision, policyVersion, denialReasons[]}`.
8.2. Denial reasons: `NO_APPROVAL_ENTRY`, `NOT_RELEASE_BRANCH`, `POLICY_BLOCKED`, `POLICY_EVALUATION_MISSING`, `APPROVAL_PENDING`, `APPROVAL_REJECTED`, `AUTO_APPROVAL_LOCAL_ONLY`. All applicable reasons are returned together.
8.3. The gate reads **persisted rows only** and never caches. M2 calls it in the wizard preflight and again in the submit job immediately before signing (ADR-025, ADR-017).
8.4. The gate answers governance only. M2 owns the full deployability check (outcome, artifact Kind and fingerprint, balance, in-flight attempts, permission) (ADR-025).

### 9. Approval state machine (with triggers)

```mermaid
stateDiagram-v2
    state "No approval entry (shown as a dash)" as None
    state "Pending Approval" as Pending
    state "Approved + System (Auto-approved, Local only)" as Auto
    state "Approved + Human (Local and Sepolia)" as ApprovedHuman
    state "Rejected + Human" as Rejected
    state "Pending Approval, closed by reevaluation (PROPOSED default)" as Closed

    [*] --> None: run finalized, outcome not Passed or branch not main or policy Blocked
    [*] --> Pending: run finalized Passed on main, policy Review required, or Allowed with human approval on
    [*] --> Auto: run finalized Passed on main, policy Allowed, human approval off, project not archived
    Pending --> ApprovedHuman: Approve by PM or listed Developer (self-approval only if option on)
    Pending --> Rejected: Reject with reason by PM or listed Developer
    Pending --> Closed: policy save with reevaluation, new evaluation Blocked (system, same transaction)
    Auto --> ApprovedHuman: later human Approve, run becomes Sepolia-eligible, both records kept
    Auto --> Rejected: human Reject with reason, run loses Local eligibility
    ApprovedHuman --> [*]
    Rejected --> [*]
    Closed --> [*]
```

Not transitions (on purpose): no change while the project is archived; no automatic revocation of Approved (any source); no Approved + Human → Rejected; no "Not needed" value.

## Accepts
IMP-M4-001, IMP-M4-002, IMP-M4-003, IMP-M4-004, IMP-D-018, IMP-C-021, IMP-C-022, IMP-C-023, IMP-C-024, IMP-C-025

## Options considered
- **Rejected alternative — F5 two-stage approval** (a run approval plus a Deployment Request approval, with per-environment or deployment self-approval). Rejected by the owner on 27 Nov 2026 (F7-A) and **reconfirmed rejected on 3 Dec 2026** (CONFLICT-1). Why not: it creates a second approval subsystem in M2, contradicting BR-006 and the invariant "M4 is the only approval owner". Its audit events are dropped (ADR-028).
- One five-value enum (Not applicable / Pending Approval / Auto-approved / Approved / Rejected): more cases for every consumer; the signer would have to know display values. Not chosen.
- Auto-approved runs can't be rejected: leaves no way to stop a Local deploy of a run a human considers bad. Rejected by the owner (OQ-20).
- Auto-approved runs listed under Pending: rejected by the owner (OQ-20, own filter).
- Approval entry created inside `evaluatePolicy` (option A of IMP-C-022): could create a Pending entry for a run whose finalization later fails. A job after finalization (option C): a window where a Passed run has no entry. Not chosen.
- Reevaluation as a pg-boss job: leaves a window where a now-blocked run can be approved. Not chosen (OQ-21).
- Bind the policy at run creation: would need rebinding at reevaluation anyway. Not chosen (OQ-22).
- Copies of approval/policy state on `pipeline_runs`: a second truth that drifts on reevaluation and later human approval. Not chosen.

## Consequences
- Positive: the signer checks two plain persisted fields. One owner (M4) for approval. Concurrency is solved by one row lock. Reevaluation has no race.
- Negative: run lists need one batched M4 read. A newly blocked run shows "Passed" as its outcome next to a Blocked policy decision; the UI must show both clearly.
- Follow-ups (LATER, M4 backlog): LATER-M4-008 concurrent policy saves; LATER-M4-009 Approvals list columns; LATER-M4-011 reject-reason UI; LATER-M4-014 multi-approver voting after MVP.
- Errata (no decision needed): S-REQ texts saying "PM approval", "PM other than the initiator", "Not needed", "approval count" (IMP-C-045 list) are superseded by this ADR.
- RCR-06 (notify listed Developers) is applied in ADR-028.

## Security notes
- The signer trusts only `run_governance` as persisted, re-read immediately before signing (ADR-017). No frontend flag, artifact label or cache is trusted.
- Approval refusals are audited even though the business transaction rolls back (ADR-028).
- Org roles never satisfy `run.approve` (FR-M4-046); only PM and listed Developers.
- Governance settings are PM-only and every change is audited.
- Residual risk: a Local deploy that passed its pre-sign re-check just before a human rejection of an auto-approved run will still complete. Accepted (Local only, test chain).

## Verification
- Unit tests for the rule 3.2 table (every row) and the rule 2.5 eligibility.
- Integration test (Testcontainers PostgreSQL): two concurrent Approve requests → exactly one succeeds, one `ALREADY_DECIDED`; Approve concurrent with policy save + reevaluation → never both "Approved" and "closed by reevaluation".
- Tests: auto-approved run → human approve → Sepolia gate allowed; auto-approved → human reject → Local gate denied `APPROVAL_REJECTED`.
- Test: self-approval refused when option off and audited as `m4.run.approval_refused` (row survives the rollback).
- Test: Review required with human approval off → Pending Approval.
- AC mapping: AC-M4.3.F01-R1, AC-M4.4.F02-01…05, AC-M4.4.F03-04/05, AC-M4.5.F03-R1.

## Sources
- No library behaviour is relied on beyond PostgreSQL row locks (`SELECT … FOR UPDATE`), covered by ADR-004/ADR-006.
- Slither detector severities High, Medium, Low, Informational, Optimization: https://github.com/crytic/slither/wiki/Detector-Documentation (wiki, unversioned, checked 2026-12-02; re-check when the runner image pins Slither, ADR-015).
- Discovery: `discovery/P1-Modules.md` IMP-M4-001…004; `discovery/P1-Contracts.md` IMP-C-021…025; `discovery/P1-Platform-and-Data.md` IMP-D-018.
