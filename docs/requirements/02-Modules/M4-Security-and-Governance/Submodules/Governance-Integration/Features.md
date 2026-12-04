# M4.5 — Governance evidence and gate integration

Classification: **DERIVED decomposition** of specification-confirmed capabilities. This is a logical ownership boundary, not a separate deployed service.

Publish audit/notification evidence and supply authoritative approval/gate information to M2.

| Field | Specification |
|---|---|
| Owner | Module 4 — Member 4 |
| Functional boundary | Publish audit/notification evidence and supply authoritative approval/gate information to M2. |
| Dependencies | M5 audit/notifications/roles; M1 run and jobs; M2 deployment consumer |
| Owned data | Governance evidence; audit/notification storage stays M5 |
| Workflow | FLOW-M4-005 |
| Features | M4.5.F01 Write governance audit evidence through the shared service; M4.5.F02 Publish governance notification events; M4.5.F03 Expose governance gate and reject unsafe bypasses |
| UI source | Only ChainOps-Final-Nov-18, page 5266:40942. Full observed interaction contracts remain in the shared UI package. |

## M4.5.F01 — Write governance audit evidence through the shared service

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.5.F01 — Write governance audit evidence through the shared service |
| 2. Purpose | Make sensitive governance decisions traceable in one platform audit log. |
| 3. User problem solved | Separate module logs would break the release evidence chain and hide unauthorized attempts. |
| 4. Intended actor or role | M4 services emit audit; authorized PM/Org Owner/Admin readers use M5 audit UI. |
| 5. Entry point | Policy change, approval/rejection, self-approval used, self-approval setting change, run-approver list change, automatic Local approval, finding acknowledgement and unauthorized approval attempt. (Updated Dec 2026 — RC-01, E-0071; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 6. Preconditions | Actor/resource/project context is available; shared M5 audit capability is reachable. |
| 7. Trigger | A specified governance event occurs. |
| 8. Inputs | recordAudit(actor, action, resource, project, details); exact payload values remain open. |
| 9. Validation | Preserve actor/project/resource context. No independent M4 audit table. Unauthorized approvals are refused and recorded. |
| 10. Business rules | Mandatory events: policy changed, approved, rejected, run approval decision recorded, finding acknowledged. The shared function belongs to M5. |
| 11. Main execution flow | Perform authorized business operation or deny unauthorized approval; assemble attributable evidence; call M5 recordAudit; expose stored evidence for audit and release report readers. |
| 12. Alternative flows | A self-approval attempt while the project's option is off is rejected; audit the denied attempt through the shared M5 audit capability as an authorization/security event where applicable. Do not claim successful audit if write failed. (Updated Dec 2026 — RC-01, E-0072; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 13. Failure conditions | Audit persistence failure or partial business/audit commit needs an atomicity/retry contract, not a made-up transport or outbox implementation. |
| 14. Outputs | Shared audit evidence linked to governance resources. |
| 15. Data created or modified | audit_events, policy_results, release_policies, approvals, findings |
| 16. UI behavior | Audit page and release report are owned by M5 even when Figma frame names contain M4. M4 supplies resource links and evidence. |
| 17. Backend responsibility | Emit shared audit calls and maintain governance evidence. M5 owns audit storage, filtering and resource navigation. |
| 18. Required authorization | Backend mutation authorization remains M4/M5 collaboration; audit read permissions are Org Owner/Admin and PM (§3). Developer audit read is not granted. |
| 19. Notifications | Audit logging itself has no specified notification. |
| 20. Audit implications | This feature defines the mandatory audit integration; payload/atomicity unresolved. |
| 21. Related entities | audit_events, policy_results, release_policies, approvals, findings |
| 22. Cross-module interactions | All M4 mutations call M5; release report consumes evidence across modules. M4 must not create a separate audit silo. |
| 23. Related Figma frames/components | 5266:43356; 5266:43404 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§8.5, 9.8, 10.2, 10.3, 11; PDF pages 16, 18, 19, 21. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. Each listed governance event reaches the shared audit function. 2. M4 has no separate audit table. 3. Unauthorized approval attempt is both refused and recorded. 4. Governance links preserve project/resource identity. |
| 26. Unresolved details | Exact action names/details, failure atomicity and audit delivery deduplication need shared contracts. |

## M4.5.F02 — Publish governance notification events

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.5.F02 — Publish governance notification events |
| 2. Purpose | Inform reviewers and run authors when governance work is ready or decided. |
| 3. User problem solved | Approval queues are ineffective if reviewers do not discover pending work and authors do not learn decisions. |
| 4. Intended actor or role | M4 producer; M5 recipient resolution/delivery; project PMs and run author recipients. |
| 5. Entry point | Run begins waiting for approval or an approval/rejection is recorded. |
| 6. Preconditions | Run/project and relevant actor/author identities exist. |
| 7. Trigger | Waiting-for-approval, run approved or run rejected event. |
| 8. Inputs | Event meaning and resource context; exact event payload remains undefined. |
| 9. Validation | M5 determines recipients and stores read/unread state. Required recipients: project PMs for waiting; run author for approved/rejected. |
| 10. Business rules | Use in-app notifications. Email later when provider configured. Do not send direct emails or create an M4 notification inbox. |
| 11. Main execution flow | M4 signals the event with run/project context; M5 resolves permitted recipients, queues/delivers stored in-app items and links them to the related page. |
| 12. Alternative flows | Multiple required approvals may raise duplicate/premature decision notifications unless aggregate-status semantics are resolved. |
| 13. Failure conditions | Temporary delivery errors retry through shared queue. Exact dedup key and partial-decision trigger semantics are unresolved. |
| 14. Outputs | Governance events for M5 and resulting in-app notifications. |
| 15. Data created or modified | approvals, pipeline_runs, notifications, project_members |
| 16. UI behavior | M5 bell/popup/inbox provides read/unread presentation and related-page links; M4 owns destination evidence, not global notification components. |
| 17. Backend responsibility | Produce notification semantics and identity context; M5 owns recipient resolution and notification persistence. |
| 18. Required authorization | Recipients must remain in permitted organization/project context; read/unread changes belong to M5. |
| 19. Notifications | Waiting → project PMs. Approved/rejected → run author. |
| 20. Audit implications | Decision itself is audited; notification delivery audit event is not specified. |
| 21. Related entities | approvals, pipeline_runs, notifications, project_members |
| 22. Cross-module interactions | M4 sends to M5; M5 uses M1 queue. No new message broker/Redis service is specified. |
| 23. Related Figma frames/components | 5266:41784; 5266:46307 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§10.2, 10.4; PDF pages 19, 20. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. A waiting run notifies project PMs (PROPOSED: also listed Developers, DEC-M4-012). 2. An approved/rejected run notifies its author. 3. Notification is an in-app item with related context. 4. M4 does not maintain a separate notification table. (Updated Dec 2026 — CF-06, E-0073; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 26. Unresolved details | Precise publication/deduplication payload requires definition. Aggregate notification timing is not applicable in MVP (one decision per run, F7-D). (Updated Dec 2026 — RC-03, E-0074; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |

## M4.5.F03 — Expose governance gate and reject unsafe bypasses

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.5.F03 — Expose governance gate and reject unsafe bypasses |
| 2. Purpose | Provide the run policy and approval truth consumed by deployment and enforce governance denials. |
| 3. User problem solved | A disabled Deploy button can be bypassed; deployment must check authoritative run evidence immediately before signing. |
| 4. Intended actor or role | M2 deployment worker consumes M4; unauthorized user requests are rejected. |
| 5. Entry point | M2 pre-sign eligibility recheck. |
| 6. Preconditions | M2 has identified run/artifact/environment and requests current gate evidence. |
| 7. Trigger | Deployment request reaches backend eligibility checks. |
| 8. Inputs | Run outcome, policy result, approval status and evidence; environment deploy rule; artifact kind/fingerprint from M1. |
| 9. Validation | A Blocked or Rejected run cannot deploy; missing evidence never allows deployment. Passed + Deployable + matching fingerprint + target approval rule are required under §10.1. |
| 10. Business rules | Approval and deployability live on the Pipeline Run and its validated artifacts, not on a Deployment Request or target network. Every deployment target requires run-level PM approval. Rejected/Blocked/Failed runs are vetoed for every target. |
| 11. Main execution flow | M2 obtains authoritative M4 gate evidence; refuses missing/blocked/rejected context; applies target environment rule with run/artifact integrity checks; only then calls M1 signing. M4 supplies denial reasons/evidence. |
| 12. Alternative flows | An approved run can be deployed to any network permitted by Release Policy, subject to fresh environment checks. Acknowledging findings does not turn Blocked into Allowed. |
| 13. Failure conditions | Stale/absent approval, revoked membership, conflicting state and missing evidence deny unsafe progress. Race handling and current-versus-snapshot policy semantics remain open. |
| 14. Outputs | Approval/gate read contract and actionable denial evidence. M2 owns final deployment decision and transaction records. |
| 15. Data created or modified | pipeline_runs, policy_results, approvals, artifacts, environments |
| 16. UI behavior | Deploy controls should reflect eligibility with reasons; exact hide/disable choice is a UI decision. Backend denial is mandatory regardless of presentation. |
| 17. Backend responsibility | Expose M4 policy/approval evidence; prevent approval bypass. M2 combines checks and signs only through M1. |
| 18. Required authorization | M2 must recheck project PM/Developer deployment permission; M4 approval mutation is limited to the PM and Developers on the run-approver list. (Updated Dec 2026 — RC-02, E-0386; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 19. Notifications | No denied-deploy notification is specified. Approval decision notification remains separate. |
| 20. Audit implications | Deployment requested/submitted/failure audit is M2; M4 audits governance decisions and unauthorized approvals. |
| 21. Related entities | pipeline_runs, policy_results, approvals, artifacts, environments |
| 22. Cross-module interactions | M1 outcome/artifacts/environment + M4 policy/approvals + M5 access → M2 gate → M1 signing. No direct M4 key access. |
| 23. Related Figma frames/components | 5266:43172; 5266:43768; 5965:4031 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§4, 8.3, 8.4, 8.5, 10.1, 10.2; PDF pages 5, 16, 18, 19. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. A Blocked run is denied even if UI requests deployment. 2. A Rejected run is denied per §8.4. 3. Every target refuses a run that is not Approved. Local and Sepolia differ in confirmation depth, not approval requirement. 5. Missing evidence never authorizes deployment. 6. Artifact state is not used as an approval lifecycle. |
| 26. Unresolved details | Reconcile §10.1 formula with rejected-run veto. Contract obligations resolved in principle (F7-F2, DEC-M4-007); exact M4→M2 gate payload, endpoints and concurrency/snapshot semantics remain OPEN. (Updated Dec 2026 — RC-08, E-0075; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
