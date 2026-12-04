# Acceptance and verification — M4

Criteria below are supported behavior, except explicit DERIVED qualifications. They are test expectations, not claims that an implementation exists. A unit test alone cannot establish cross-module correctness.

## M4.1.F01 — Execute Slither against the exact run revision

- **AC-M4.1.F01-01**: A scan run for commit a3f9c2e is attached to that same commit and run.
- **AC-M4.1.F01-02**: A Slither timeout produces a failed scan and Execution error, never a clean result.
- **AC-M4.1.F01-03**: M1 Cleanup executes after scan failure.

Verification: unit parsing/evaluation + integration evidence/failed-stage tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Direct call versus awaited job is open in §12. Failure response payload, scanner timeout and tool-version recording handoff require a contract. An independent Run Security Scan popup exists by name in Figma; required business behavior is not established by that name.

## M4.1.F02 — Normalize and preserve scan findings and evidence

- **AC-M4.1.F02-01**: Each normalized finding includes severity, title, source location and contract.
- **AC-M4.1.F02-02**: Scan records retain the exact run and commit.
- **AC-M4.1.F02-03**: A failed scanner and a successful zero-finding scan remain distinguishable.

Verification: unit parsing/evaluation + integration evidence/failed-stage tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Full severity enum and mapping from Slither severities are not finalized. Detailed result schema, malformed-output behavior and per-scan finding relationship need definition.

## M4.2.F01 — Track findings across scans and expose trends

- **AC-M4.2.F01-01**: A first report is New and records first_seen_run.
- **AC-M4.2.F01-02**: A continuing finding retains since-run context.
- **AC-M4.2.F01-03**: A later successful scan omitting the finding automatically records Fixed.
- **AC-M4.2.F01-04**: A failed scan does not substantiate a fix (DERIVED).

Verification: unit parsing/evaluation + integration evidence/failed-stage tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: (Dec 2026: correlation resolved in principle, F7-F1.) Identity/correlation algorithm and branch-baseline selection are unspecified. Reappearance after Fixed, acknowledgement interaction and week/time-zone aggregation rules are unspecified.

## M4.2.F02 — Inspect findings and acknowledge accepted risk

- **AC-M4.2.F02-01**: Developer acknowledgement request is refused.
- **AC-M4.2.F02-02**: PM acknowledgement records accepted risk and a shared audit event.
- **AC-M4.2.F02-03**: An existing Blocked policy result remains Blocked after acknowledgement.
- **AC-M4.2.F02-04**: Detail exposes severity, contract, source lines, explanation and history.

Verification: unit parsing/evaluation + integration evidence/failed-stage tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Acknowledgement reversal, required note and its storage are unspecified. How acknowledged risk appears together with New/Still present/Fixed is undefined.

## M4.3.F01 — Maintain versioned project release policy

- **AC-M4.3.F01-01**: A saved policy has a version and project association.
- **AC-M4.3.F01-02**: Evaluation can report the exact policy version used.
- **AC-M4.3.F01-03**: Changing policy produces the shared audit event.
- **AC-M4.3.F01-04**: Unauthorized actor is denied by backend.

Verification: unit parsing/evaluation + integration evidence/failed-stage tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: (Dec 2026: reevaluation prompt and human-approval toggle decided, FR-M4-048/049.) Policy mutation role ambiguity requires product clarification. Default rules, version selection time, retroactive reevaluation and concurrency semantics are unspecified.

## M4.3.F02 — Evaluate exact run evidence against policy

- **AC-M4.3.F02-01**: Allowed and Review required are distinguishable from Approved.
- **AC-M4.3.F02-02**: Review required reaches Approvals with reason.
- **AC-M4.3.F02-03**: Blocked is absent from Approvals and cannot deploy.
- **AC-M4.3.F02-04**: Each result preserves policy version, evidence and time.
- **AC-M4.3.F02-05**: Acknowledgement leaves the decision unchanged.

Verification: unit parsing/evaluation + integration evidence/failed-stage tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Rule precedence/combinations and policy-version selection instant are unspecified. Mapping missing evidence/evaluator crash into run/stage status and UI needs definition. Main-branch restriction versus generic routing text needs clarification for non-main manual runs.

## M4.4.F01 — List eligible approval work and review complete evidence

- **AC-M4.4.F01-01**: Queue contains Pending, Approved, Rejected filter capabilities.
- **AC-M4.4.F01-02**: Blocked runs never enter it.
- **AC-M4.4.F01-03**: Review shows commit/author, stages/logs, findings, policy version, artifact/fingerprint and changes since last approved run.
- **AC-M4.4.F01-04**: Evidence remains tied to the same run.

Verification: integration + security authorization + retry/concurrency tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: (Dec 2026: non-release-branch runs never enter the queue, F7-E.) Non-main manual run approval path conflicts with universal routing shorthand. Diff baseline selection/scope and missing baseline UI need definition. Whether Developers see approval list/review read-only requires explicit access design.

## M4.4.F02 — Approve or reject a run

- **AC-M4.4.F02-01**: Developer decision attempt is refused.
- **AC-M4.4.F02-02**: Reject with no reason fails validation.
- **AC-M4.4.F02-03**: Approve records reviewer and time and permits an omitted note.
- **AC-M4.4.F02-04**: Rejection is recorded and prevents deployment.
- **AC-M4.4.F02-05**: Decision notifies the run author and records shared audit.

Verification: integration + security authorization + retry/concurrency tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Concurrent Approve/Reject precedence, rejection after partial approval and terminality rules are unspecified. The agreed run-level approval rule and rejection veto apply to every target; the earlier Local formula ambiguity is superseded.

## M4.4.F03 — Enforce the single run decision and the self-approval option

- **AC-M4.4.F03-01**: With the self-approval option off, the person who started a run is denied approval; another authorized approver must decide. With it on, an authorized initiator can approve and the audit entry is marked as a self-approval. (Updated Dec 2026 — RC-01, E-0093; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
- **AC-M4.4.F03-02**: Default flag is off.
- **AC-M4.4.F03-03**: Only the project PM can change the self-approval option or the run-approver list; other actors are denied. (Updated Dec 2026 — RC-01, E-0094; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
- **AC-M4.4.F03-04**: Repeated same approval is counted once.
- **AC-M4.4.F03-05**: One authorized decision makes the run Approved or Rejected (MVP, F7-D); a second decision can't overwrite it. (Updated Dec 2026 — RC-03, E-0095; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))

Verification: integration + security authorization + retry/concurrency tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: One decision per run in MVP; voting not decided (DEC-M4-006). Self-approval option storage/audit details OPEN (DEC-M4-009). Changing settings while a review is in progress needs a snapshot/recheck decision. (Updated Dec 2026 — RC-03/RC-01, E-0096; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))

## M4.5.F01 — Write governance audit evidence through the shared service

- **AC-M4.5.F01-01**: Each listed governance event reaches the shared audit function.
- **AC-M4.5.F01-02**: M4 has no separate audit table.
- **AC-M4.5.F01-03**: Unauthorized approval attempt is both refused and recorded.
- **AC-M4.5.F01-04**: Governance links preserve project/resource identity.

Verification: integration + security authorization + retry/concurrency tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Exact action names/details, failure atomicity and audit delivery deduplication need shared contracts.

## M4.5.F02 — Publish governance notification events

- **AC-M4.5.F02-01**: A waiting run notifies project PMs (PROPOSED: also listed Developers, DEC-M4-012). (Updated Dec 2026 — CF-06, E-0097; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
- **AC-M4.5.F02-02**: An approved/rejected run notifies its author.
- **AC-M4.5.F02-03**: Notification is an in-app item with related context.
- **AC-M4.5.F02-04**: M4 does not maintain a separate notification table.

Verification: integration + security authorization + retry/concurrency tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Precise publication/deduplication payload requires definition; aggregate timing not applicable in MVP. (Updated Dec 2026 — RC-03, E-0098; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))

## M4.5.F03 — Expose governance gate and reject unsafe bypasses

- **AC-M4.5.F03-01**: A Blocked run is denied even if UI requests deployment.
- **AC-M4.5.F03-02**: A Rejected run is denied per §8.4.
- **AC-M4.5.F03-03**: Sepolia refuses a run not Approved.
- **AC-M4.5.F03-04**: Local does not require prior approval for an otherwise eligible non-rejected run.
- **AC-M4.5.F03-05**: Missing evidence never authorizes deployment.
- **AC-M4.5.F03-06**: Artifact state is not used as an approval lifecycle.

Verification: integration + security authorization + retry/concurrency tests.

Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Reconcile §10.1 formula with rejected-run veto. Exact M4→M2 gate payload and concurrency/snapshot semantics are undefined.

## Proposed additional verification

**PROPOSED** tests should cover scanner partial output, malicious source text in finding display, evidence cross-project substitution, approval retries/concurrent decisions, changing required approval settings mid-review, shared audit failure and notification retry deduplication. The required safe outcomes derive from role isolation, attributable evidence and no duplicate counting; exact transaction and UI security controls must be finalized with the architecture owner.


Current agreed decisions in [confirmed shared invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern this document: every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced. (Updated Dec 2026 — RC-01/RC-04/RC-11, E-0024; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))


## December 2026 additions (RC-02, RC-04, RC-05)

- **AC-M4.4.F02-R1**: A Developer on the run-approver list can approve and reject; an unlisted Developer is denied (FR-M4-033).
- **AC-M4.3.F01-R1**: With "Require human approval" off (PM only), an eligible run is Approved automatically with the system as actor and an audit entry naming the policy version; it deploys to Local Hardhat and is refused on Sepolia until a human approves it (FR-M4-048).
- **AC-M4.3.F01-R2**: Saving a policy asks whether to reevaluate pending runs; Yes reevaluates only pending runs, No leaves them; approved runs are never changed (FR-M4-049).
- **AC-M4.5.F03-R1**: The signer refuses any deployment without a persisted Approved state of the required source (F7-010).
