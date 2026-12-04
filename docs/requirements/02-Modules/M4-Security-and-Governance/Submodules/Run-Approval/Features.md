# M4.4 — Run review and approval

Classification: **DERIVED decomposition** of specification-confirmed capabilities. This is a logical ownership boundary, not a separate deployed service.

Provide one evidence-based approval queue and enforce the single run decision by the PM or a listed Developer, and the project's self-approval option. (Updated Dec 2026 — RC-01/RC-02, E-0076; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md))

| Field | Specification |
|---|---|
| Owner | Module 4 — Member 4 |
| Functional boundary | Provide one evidence-based approval queue and enforce the single run decision by the PM or a listed Developer, and the project's self-approval option. (Updated Dec 2026 — RC-01/RC-02, E-0076; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| Dependencies | M4.3; M1 run/artifacts; M5 projects/membership |
| Owned data | approvals; run approval status (logical owner M4) |
| Workflow | FLOW-M4-004 |
| Features | M4.4.F01 List eligible approval work and review complete evidence; M4.4.F02 Approve or reject a run; M4.4.F03 Enforce the single run decision and the self-approval option |
| UI source | Only ChainOps-Final-Nov-18, page 5266:40942. Full observed interaction contracts remain in the shared UI package. |

## M4.4.F01 — List eligible approval work and review complete evidence

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.4.F01 — List eligible approval work and review complete evidence |
| 2. Purpose | Give reviewers a single run-based approval queue and the evidence needed for a human decision. |
| 3. User problem solved | A reviewer must assess the tested/scanned revision and its artifact, rather than approve an unrelated deployment request. |
| 4. Intended actor or role | PM reviews and decides; other authorized finding/run readers may inspect evidence according to access rules. |
| 5. Entry point | Approvals list and run review. |
| 6. Preconditions | Run is a main-branch run that passed policy, with evidence available. |
| 7. Trigger | Open Approvals or open a listed run. |
| 8. Inputs | Run commit/author, stages/logs, findings, policy decision/version, artifacts/fingerprints, changes since last approved run. |
| 9. Validation | Exclude Blocked runs. Review required appears flagged. Preserve project scope. Exact "passed policy" wording is interpreted with §8.3 routing, not as exclusion of Review required. |
| 10. Business rules | One table with Pending, Approved and Rejected filters. Approval object is the run, not an artifact or deployment. |
| 11. Main execution flow | Fetch project run approvals; apply requested status filter; open selected run; assemble evidence from M1/M4 and comparison with last approved run; display evidence for PM decision. |
| 12. Alternative flows | No last approved run means no comparison baseline; exact display undefined. Missing evidence may be displayed as missing but must not grant deployment. |
| 13. Failure conditions | Unauthorized access, unavailable logs/artifacts/previous baseline or inconsistent evidence. Missing evidence is a gate failure, not approval success. |
| 14. Outputs | Reviewable run evidence and approval queue data. |
| 15. Data created or modified | pipeline_runs, pipeline_stages, artifacts, findings, policy_results, approvals |
| 16. UI behavior | Required queue filters and detailed evidence. Exact table columns, sorting/page size and diff algorithm are not specified by the PDF. |
| 17. Backend responsibility | Assemble authorized read model and maintain run-based identity across all evidence. Do not invent a deployment approval record. |
| 18. Required authorization | §3 allows PM approval/rejection; read access follows view runs/findings permission. Membership checks authoritative on backend. |
| 19. Notifications | Run waiting for approval is sent to project PMs. |
| 20. Audit implications | Opening review has no specified audit event; decisions are audited. |
| 21. Related entities | pipeline_runs, pipeline_stages, artifacts, findings, policy_results, approvals |
| 22. Cross-module interactions | M1 run/stages/logs/artifacts; M4 policy/findings/approvals; M5 membership and notifications. |
| 23. Related Figma frames/components | 5266:43138; 5266:43172; 5266:43289; 5266:43323 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§3, 8.4, 9.9; PDF pages 3, 16, 18. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. Queue contains Pending, Approved, Rejected filter capabilities. 2. Blocked runs never enter it. 3. Review shows commit/author, stages/logs, findings, policy version, artifact/fingerprint and changes since last approved run. 4. Evidence remains tied to the same run. |
| 26. Unresolved details | Non-release-branch runs never enter the queue (F7-E, resolved in principle). Diff baseline selection/scope and missing baseline UI need definition. Whether Developers see approval list/review read-only requires explicit access design. (Updated Dec 2026 — RC-06, E-0092; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |

## M4.4.F02 — Approve or reject a run

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.4.F02 — Approve or reject a run |
| 2. Purpose | Record a PM decision on a validated run and make its approval result available to deployment. |
| 3. User problem solved | Human approval must be attributable, auditable and enforceable for environments that require it. |
| 4. Intended actor or role | Project PM. |
| 5. Entry point | Review page Approve or Reject action. |
| 6. Preconditions | Actor is the project PM or a Developer on the run-approver list; run is eligible for review; the self-approval option applies; one decision per run. (Updated Dec 2026 — RC-01/RC-02/RC-03, E-0387; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 7. Trigger | PM submits Approve or Reject. |
| 8. Inputs | run_id, reviewer identity, decision, optional approval note or required rejection reason. |
| 9. Validation | Backend authorization; rejection reason required; reject approval when reviewer initiated the run; prevent duplicate counting. Missing evidence cannot establish deployment permission. |
| 10. Business rules | Approval records reviewer/time/note. Rejection records required reason and makes run non-deployable; developer fixes code and creates a new run. Approval applies to run and its artifacts, not a specific deployment. |
| 11. Main execution flow | Authorize and read run evidence/approval context; validate decision and note rules; store approval record; set the run Approved or Rejected (one decision per run); call audit; publish approved/rejected notification to run author; expose status to M2. (Updated Dec 2026 — RC-03, E-0388; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 12. Alternative flows | Approve with no note is allowed. Rejection with no reason fails validation. Several approvals can leave the aggregate Pending until the required count is met (DERIVED). |
| 13. Failure conditions | Unauthorized attempt must be refused and recorded. Duplicate/conflicting concurrent decisions, withdrawn decisions and reapproval after Rejected are unspecified; do not invent transitions. |
| 14. Outputs | Attributable approval decision, run approval status, audit record and notification event. |
| 15. Data created or modified | approvals, pipeline_runs, projects, project_members, audit_events, notifications |
| 16. UI behavior | Required Approve and Reject capability; Reject must demand a reason. Success updates run approval context; exact confirmations/loading/errors remain undefined unless observed in Figma. |
| 17. Backend responsibility | Validate and persist decisions, enforce constraints and publish side effects. Backend must deny blocked/rejected release attempts through M2 gate checks. |
| 18. Required authorization | PM only; Org Owner/Admin does not automatically gain PM approval rights. Backend checks authoritative. |
| 19. Notifications | Approved/rejected event delivered by M5 to run author. |
| 20. Audit implications | Mandatory run approved/rejected event via shared audit. Unauthorized approvals refused and recorded; exact action/detail schema unresolved. |
| 21. Related entities | approvals, pipeline_runs, projects, project_members, audit_events, notifications |
| 22. Cross-module interactions | M5 role check/audit/notification; M1 run identity; M2 consumes approval and rechecks eligibility before signing. |
| 23. Related Figma frames/components | 5266:43172; 5266:43289; 5266:43323 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§3, 8.4, 8.5, 10.1, 10.3, 10.4, 11; PDF pages 3, 4, 16, 19, 20, 21. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. Developer decision attempt is refused. 2. Reject with no reason fails validation. 3. Approve records reviewer and time and permits an omitted note. 4. Rejection is recorded and prevents deployment. 5. Decision notifies the run author and records shared audit. |
| 26. Unresolved details | Concurrent Approve/Reject precedence, rejection after partial approval and terminality rules are unspecified. The Local deployability formula omits the explicit rejection veto; see Open-Decisions. |

## M4.4.F03 — Enforce the single run decision and the self-approval option

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.4.F03 — Enforce the single run decision and the self-approval option |
| 2. Purpose | Enforce one decision per run, the project's self-approval option and the run-approver list, without double counting. (Updated Dec 2026 — RC-03, E-0077; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 3. User problem solved | A repeated request must not count twice, and a run initiator may approve themselves only when the project has chosen to allow it (e.g. solo projects). (Updated Dec 2026 — RC-01, E-0078; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 4. Intended actor or role | PM or a Developer on the run-approver list; the project PM manages the settings. (Updated Dec 2026 — RC-01/RC-02, E-0079; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 5. Entry point | Review decision; M5 project settings supply the self-approval option and the run-approver list. (Updated Dec 2026 — RC-01, E-0080; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 6. Preconditions | Project has approval settings; actor is the PM or a listed Developer and run initiator identity is known. (Updated Dec 2026 — RC-02, E-0081; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 7. Trigger | PM attempts approval; project approval settings are read. |
| 8. Inputs | run_id, reviewer_id, triggered_by, required_approvals, existing approvals. |
| 9. Validation | If the self-approval option is off, reject when the reviewer is the person who started the run; compare against triggered_by, not merely commit author. Same approval never counted twice. (Updated Dec 2026 — RC-01, E-0082; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 10. Business rules | Self-approval is a per-project option, PM-controlled, off by default (BR-021). One decision per run in MVP (F7-D); multi-approver voting is not decided. (Updated Dec 2026 — RC-01/RC-03, E-0083; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 11. Main execution flow | Fetch reviewer/run identities and project settings; reject the run initiator unless the self-approval option is on; accept one authorized decision; ignore duplicates; expose the resulting run approval status and audit the decision (marked as self-approval when applicable). (Updated Dec 2026 — RC-01/RC-03, E-0084; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 12. Alternative flows | In a solo project the PM can turn the self-approval option on and approve their own run; with it off, the run stays pending until another authorized approver decides. (Updated Dec 2026 — RC-01, E-0085; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 13. Failure conditions | Unknown run initiator, stale setting, duplicate submission and concurrent reviewers require safe validation; exact transaction/locking strategy is unspecified. |
| 14. Outputs | Run approval status (Approved or Rejected); reviewer identity, self-approval marker and decision audit evidence. (Updated Dec 2026 — RC-03, E-0086; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 15. Data created or modified | projects, approvals, pipeline_runs, project_members, audit_events |
| 16. UI behavior | Review explains whether the initiator can approve (depends on the project's self-approval option); Project Settings › Governance offers the option and the run-approver list to the PM. (Updated Dec 2026 — RC-01, E-0087; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 17. Backend responsibility | Enforce rules at write time and count approvals without duplicate effects. M5 owns project setting storage/permissions. |
| 18. Required authorization | PM decision; setting management follows §3 table/§9.4, with noted organization-role ambiguity for settings. |
| 19. Notifications | No separate self-approval notification; normal approval author notification still applies; the self-approval is visible in the audit trail. (Updated Dec 2026 — RC-01, E-0088; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 20. Audit implications | Record the approver, run, decision, timestamp and self-approval marker; attempts denied while the option is off are recorded as authorization events. (Updated Dec 2026 — RC-01, E-0089; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 21. Related entities | projects, approvals, pipeline_runs, project_members, audit_events |
| 22. Cross-module interactions | M5 owns settings and memberships; M1 supplies initiator; M2 relies on the persisted run approval status and its source. (Updated Dec 2026 — RC-03, E-0090; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 23. Related Figma frames/components | 5266:43172; 5266:45371 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§3, 8.4, 9.4, 11, 12; PDF pages 3, 4, 16, 17, 21, 22, 23. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. With the self-approval option off, the person who started a run is denied approval. 2. Another authorized approver (PM or listed Developer) can approve; with the option on, the initiator can too and it is audited as a self-approval. 3. Repeated same approval is counted once. 4. One decision makes the run Approved or Rejected (MVP). (Updated Dec 2026 — RC-01/RC-03, E-0389; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 26. Unresolved details | One decision per run in MVP (F7-D); multi-approver voting not decided (DEC-M4-006). Self-approval option decided 30 Nov 2026; storage/audit details OPEN (DEC-M4-009). Changing settings while a review is in progress needs a snapshot/recheck decision. (Updated Dec 2026 — RC-03/RC-01, E-0091; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
