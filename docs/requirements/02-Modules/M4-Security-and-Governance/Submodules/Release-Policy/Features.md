# M4.3 — Release policy and evaluation

Classification: **DERIVED decomposition** of specification-confirmed capabilities. This is a logical ownership boundary, not a separate deployed service.

Maintain versioned project rules and separate governance decisions from raw scanner findings.

| Field | Specification |
|---|---|
| Owner | Module 4 — Member 4 |
| Functional boundary | Maintain versioned project rules and separate governance decisions from raw scanner findings. |
| Dependencies | M1 build/test/artifact evidence; M4.1/M4.2; M5 settings/access |
| Owned data | release_policies; policy_results |
| Workflow | FLOW-M4-003 |
| Features | M4.3.F01 Maintain versioned project release policy; M4.3.F02 Evaluate exact run evidence against policy |
| UI source | Only ChainOps-Final-Nov-18, page 5266:40942. Full observed interaction contracts remain in the shared UI package. |

## M4.3.F01 — Maintain versioned project release policy

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.3.F01 — Maintain versioned project release policy |
| 2. Purpose | Record the release checks governing a project as versioned rules. |
| 3. User problem solved | A team needs an explicit, reviewable gate and must know which policy governed each run. |
| 4. Intended actor or role | PM; Org Owner/Admin configuration scope needs clarification against §3 table. |
| 5. Entry point | Project Release Policy settings. |
| 6. Preconditions | Project exists; actor has policy-configuration authority. |
| 7. Trigger | Save a changed project policy. |
| 8. Inputs | Project identity, rule definitions and actor; example rules are compile success, all tests pass, high blocks and medium requires review. |
| 9. Validation | Validate actor on backend. Exact rule schema, supported severities/operators and invalid-rule messages are undefined. |
| 10. Business rules | Policy is project-level and versioned. Examples are supported examples, not a complete default policy. A stored evaluation records the version applied. |
| 11. Main execution flow | Read current policy; authorize change; validate rule configuration according to a contract still to be defined; save a versioned policy; record policy changed audit event. |
| 12. Alternative flows | No change/Cancel semantics or enable/disable model are confirmed. Existing run evidence must retain recorded version references. |
| 13. Failure conditions | Unauthorized changes rejected; malformed/inconsistent rules and concurrent changes need contract decisions. |
| 14. Outputs | A versioned project policy available to evaluation, plus shared audit evidence. |
| 15. Data created or modified | release_policies, policy_results, projects, audit_events |
| 16. UI behavior | Required editable release policy configuration and visible policy version. Exact fields, labels, defaults, confirmation, success and error presentation remain undefined. |
| 17. Backend responsibility | Maintain policy versions, authorized writes and read access. Do not rewrite historical results to match the current policy. |
| 18. Required authorization | §8.3 says PM sets rules; §3 table also grants Owner/Admin project settings/environments/wallets/release-policy rights. Preserve both evidence and resolve scope before implementing final access tests. |
| 19. Notifications | No policy-changed notification is specified. |
| 20. Audit implications | Mandatory policy changed event through M5 audit. |
| 21. Related entities | release_policies, policy_results, projects, audit_events |
| 22. Cross-module interactions | M5 project/access configuration; M1 runs consume M4 policy stage; M2 consumes resulting approval/gate information. |
| 23. Related Figma frames/components | 5266:42989; 5266:43043 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§3, 4, 8.3, 10.3, 11; PDF pages 3, 4, 16, 19, 21. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. A saved policy has a version and project association. 2. Evaluation can report the exact policy version used. 3. Changing policy produces the shared audit event. 4. Unauthorized actor is denied by backend. |
| 26. Unresolved details | Dec 2026: save asks whether to reevaluate pending runs (FR-M4-049); "Require human approval" is PM-only and Local-only (FR-M4-048). Original note: Policy mutation role ambiguity requires product clarification. Default rules, version selection time, retroactive reevaluation and concurrency semantics are unspecified. |

## M4.3.F02 — Evaluate exact run evidence against policy

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.3.F02 — Evaluate exact run evidence against policy |
| 2. Purpose | Apply the project policy to a run and retain the resulting gate decision and its reasons. |
| 3. User problem solved | A successful analyzer run does not itself answer whether project governance permits a release. |
| 4. Intended actor or role | System policy stage; PM reviews flagged decisions. |
| 5. Entry point | M1 Policy stage after Slither. |
| 6. Preconditions | Exact run build/test/scan evidence, artifact references and applicable policy version are available. |
| 7. Trigger | M1 reaches Policy stage. |
| 8. Inputs | Run/commit identity, build/test results, scan evidence/findings, versioned project policy. |
| 9. Validation | Evaluate the exact run results. Missing evidence must never allow deployment. Do not overwrite raw findings with the policy decision. |
| 10. Business rules | Results are Allowed, Review required or Blocked. Allowed and Review required go to Approvals; review-required carries its reason. Blocked never enters Approvals and cannot deploy. Store decision/time/policy version/evidence separately. |
| 11. Main execution flow | Resolve applicable policy version; evaluate run evidence; persist decision/evaluation time/version/evidence; return result to M1; provide eligible approval queue data or a block reason. |
| 12. Alternative flows | Allowed is not the same as Approved. Review required can receive PM review. A blocked run needs code fix and new commit; acknowledgement cannot bypass it. |
| 13. Failure conditions | Missing evidence or evaluation infrastructure failure cannot establish eligibility. Exact policy-engine failure status mapping is unresolved. |
| 14. Outputs | policy_results record and run policy result; no independent release-candidate/artifact approval lifecycle. |
| 15. Data created or modified | policy_results, release_policies, findings, security_scans, pipeline_runs |
| 16. UI behavior | Required decision and reason/version/evidence in run review and policy detail. Blocked action must be denied backend-side; disabled-button styling alone is insufficient. |
| 17. Backend responsibility | Evaluate, persist evidence and expose decision; coordinate with M1 immutable run outcome assignment and M2 eligibility recheck. |
| 18. Required authorization | Internal evaluation, with scope-authorized reads. Rule edits governed by M4.3.F01; human approval governed separately. |
| 19. Notifications | Run waiting for approval goes to PMs. Policy-block/run-failure notification interaction is not explicitly defined beyond M1 Run failed event. |
| 20. Audit implications | Policy evaluated is not explicitly listed as an audit event; stored policy_results provides evaluation evidence. Policy changes and approval decisions have mandatory events. |
| 21. Related entities | policy_results, release_policies, findings, security_scans, pipeline_runs |
| 22. Cross-module interactions | M1 supplies exact run evidence and receives gate result; M2 reads gate/approval before signing; M5 supplies notification delivery and report evidence. |
| 23. Related Figma frames/components | 5531:13238; 5266:42530; 5266:43172 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§5.4, 8.3, 8.5, 10.1, 11; PDF pages 6, 7, 16, 18, 19, 21. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. Allowed and Review required are distinguishable from Approved. 2. Review required reaches Approvals with reason. 3. Blocked is absent from Approvals and cannot deploy. 4. Each result preserves policy version, evidence and time. 5. Acknowledgement leaves the decision unchanged. |
| 26. Unresolved details | Rule precedence/combinations and policy-version selection instant are unspecified. Mapping missing evidence/evaluator crash into run/stage status and UI needs definition. Main-branch restriction resolved in principle: non-release-branch runs are evaluated but never approved (F7-E). |
