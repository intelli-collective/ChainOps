# Functional architecture and independent state models

The decomposition and contracts below are DERIVED from §§5.4, 8 and 10.2. The required behavior is SPEC-CONFIRMED. A transport/library choice is not implied.

| Submodule | Source of truth | Boundary |
|---|---|---|
| M4.1 Security analysis | Analyzer execution evidence tied to run/commit | M1 owns container lifecycle; M4 owns scanner meaning/results. |
| M4.2 Finding lifecycle | Finding history across scans and PM acknowledgement | Acknowledgement does not change policy results. |
| M4.3 Release policy | Versioned rules and separately stored evaluation evidence | Findings are inputs; policy is the project decision. |
| M4.4 Run approval | PM decisions and resulting run approval | A run is approved; deployments/artifacts are not separate approval subjects. |
| M4.5 Governance integration | Gate output and attributable governance side effects | M5 owns audit/notification storage; M2 owns deployment gate enforcement. |

## State axes that must stay separate

| Axis | Confirmed values/meaning | Entry and transition evidence | Unspecified behavior |
|---|---|---|---|
| Run execution/outcome (M1) | Queued/Running execution; immutable outcomes Passed, Policy blocked, Compile failed, Test failed, Cancelled, Execution error | Worker takes Queued → Running. Scanner failure/timeout → Execution error. Cleanup always runs. | Detailed stage status enum is not finalized here. |
| Scan execution | Status recorded separately from finding records; failure/timeout is failure, not a clean result | M1 reaches Slither → M4 executes → success output or explicit failed scan. | Exact scan status enum and retry transition names. |
| Finding presence | New, Still present, Fixed | First report → New; continued report → Still present; absent in a later successful scan → Fixed. | Correlation, branch baseline, reappearance after Fixed. |
| Finding risk acceptance | Acknowledged means PM accepted risk | PM acknowledgement records accepted risk and audit; policy unchanged. | Whether Acknowledged is orthogonal to presence or a mutually exclusive stored status; undo. |
| Policy decision | Allowed, Review required, Blocked | Exact-run evaluation produces one decision plus time/version/evidence. Allowed/Review required route to Approvals, Blocked does not. | Whether/how existing results may be reevaluated, which policy version a queued run uses. |
| Run approval | Not needed, Pending, Approved, Rejected | One run-level decision by the PM or a Developer on the run-approver list; the run initiator may approve only when the project's self-approval option is on. For Local Hardhat only, the system sets Approved when the PM has turned off "Require human approval" (BR-022). Rejected run requires a new run for subsequent deployment. (Updated Dec 2026 — RC-01/RC-04, E-0056; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | Exact entry into Not needed versus target-specific need; aggregate status under concurrent/mixed decisions. |

A policy result is an evaluation output, not a progression Allowed → Review required → Blocked. Those arrows would invent a lifecycle. Likewise New/Still present/Fixed describes comparison with scan evidence; Acknowledged describes risk acceptance. Do not draw a mandatory linear chain New → Acknowledged → Fixed.

## Approval boundary

**Agreed project decisions (updated 27–30 Nov 2026):** the PM and Developers on the project's run-approver list can approve or reject; exactly one decision per run in MVP (F7-D); the run initiator may approve only when the project's PM-controlled self-approval option is on (off by default, F7-B). Approval attaches to the Pipeline Run and its validated artifacts, not a deployment request or target network. The same approval record cannot be counted twice. With one decision per run, there is no aggregate count in MVP; future multi-approver voting is not decided (DEC-M4-006). (Updated Dec 2026 — RC-01/RC-02/RC-03, E-0057; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) (Updated Dec 2026 — RC-03, E-0058; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))

**UNRESOLVED:** §§8.4/8.5 prohibit all rejected deployments, while the §10.1 Local formula merely asks Passed, Deployable, matching fingerprint and any-passed environment. Do not use that omission to authorize rejected Local runs. A recommended product clarification is to add an explicit “not rejected” gate to the formula.

## Editable diagram sources

- [DIAG-M4-001: governance evidence sequence](Diagrams/DIAG-M4-001-Governance-Sequence.mmd)
- [DIAG-M4-002: independent policy and approval decisions](Diagrams/DIAG-M4-002-Policy-and-Approval.mmd)
- [DIAG-M4-003: finding comparison and risk acceptance](Diagrams/DIAG-M4-003-Finding-Evidence.mmd)

These diagrams use source-confirmed responsibility/order. Labels marked DERIVED explain necessary consequences; they do not finalize unresolved payloads or states. Syntax review is static unless a parser validation result is supplied by the consolidated diagram package.

## State contract detail

Every named status is a separate dimension. The table describes supported entry/exit facts only; an unspecified transition is not permission to implement it.

| Axis/state | Meaning and entry evidence | Initiator | Supported exit/terminal behavior | Required/observed UI | Failure handling |
|---|---|---|---|---|---|
| Scan success (semantic; enum undefined) | Slither completed on exact run source; may include zero findings | System analyzer stage | Supplies normalized output and permits Policy stage when prior execution allows | Observed Completed list state and analysis-complete summary; successful zero state not explicitly verified | Parser/persistence failure cannot be presented as success; exact mapping open |
| Scan failure (semantic; enum undefined) | Slither fails or times out | Analyzer/system | M1 Execution error outcome; Cleanup always | Required failure distinct from no findings; full failure frame not observed | Do not auto-fix historical findings from absent failed output |
| Finding New | First report in the scan | Comparison process | Later scan may show continued report or no longer report it; exact stored transition model undefined | Observed New in “In this scan” column | Identity ambiguity needs an explicit algorithm |
| Finding Still present | Finding remains detected in later scan; since-run context retained | Comparison process | Later successful absence supports Fixed | Observed Since #122 beside separate Acknowledged status | Failed scan does not prove absence |
| Finding Fixed | Later scan no longer reports the finding | Comparison process | Reappearance/terminality unspecified | Observed Fixed list rows with Fixed in #128/#124 | Never substitute scanner failure for successful remediation evidence |
| Finding Acknowledged | PM accepted risk | Project PM | Undo and coexistence with Fixed unspecified; policy unchanged | Observed Acknowledge action; separate status/presence columns | Backend denies Developer; audit required |
| Policy Allowed | Versioned exact-run rules permit continuation | Policy evaluator | Routes to human approval; not automatically Approved | Observed policy Allowed and approval required | Missing evidence cannot establish permission |
| Policy Review required | Rules require human review with reason | Policy evaluator | Routes to Approvals flagged with reason | Required state; no complete example evidenced in M4 set | Human review cannot erase raw finding evidence |
| Policy Blocked | Policy denies continuation | Policy evaluator | No Approvals/deployment; fix and new commit | Observed Blocked scan detail with fix-new-commit guidance | Backend veto; no UI-only enforcement |
| Approval Not needed | Run-state value listed; all deployment targets require an Approved run. "Not needed" is not used for deployment eligibility (DEC-M4-008); with "Require human approval" off, Local runs become Approved automatically instead (BR-022) | Exact assignment rule unresolved (Updated Dec 2026 — RC-04, E-0059; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | Whether target-specific rendering or stored global state is used is unresolved | No complete M4 example confirmed | Must not erase future Sepolia requirement on same run |
| Approval Pending | Human approval requirement not yet satisfied | Queue/decision aggregation; exact entry timing undefined | One authorized decision (PM or listed Developer) moves it to Approved or Rejected | Observed 1 of 2 reviews pending (design example; not MVP behaviour, F7-024) (Updated Dec 2026 — RC-02/RC-03, E-0060; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | Deny wrong role/self-approval/duplicate effects |
| Approval Approved | One authorized decision recorded for the run, or automatic approval for Local Hardhat only | One authorized decision; system actor for automatic Local approval (Updated Dec 2026 — RC-03, E-0061; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | Reversal/revocation unspecified; M2 still rechecks eligibility | Observed 2 of 2 success state | Approval is not proof of artifact/network/funding integrity |
| Approval Rejected | PM records rejection with required reason | Project PM | Not deployable; new run required for code fix; reapproval transition undefined | Observed rejection success state with canned note; reason-entry flow missing | Do not allow Local formula omission to bypass explicit veto |

Historical evaluation version/evidence is recorded. The PDF does not define policy-result mutation transitions or approval revocation. Proposed reevaluation/revocation features must remain separate decisions rather than added arrows in the confirmed state models.
