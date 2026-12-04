# M4.2 — Finding history and risk review

Classification: **DERIVED decomposition** of specification-confirmed capabilities. This is a logical ownership boundary, not a separate deployed service.

Track reports across successful scans, explain findings and record PM risk acknowledgement without changing policy.

| Field | Specification |
|---|---|
| Owner | Module 4 — Member 4 |
| Functional boundary | Track reports across successful scans, explain findings and record PM risk acknowledgement without changing policy. |
| Dependencies | M4.1 scan evidence; M1 run order; M5 roles/audit |
| Owned data | findings |
| Workflow | FLOW-M4-002 |
| Features | M4.2.F01 Track findings across scans and expose trends; M4.2.F02 Inspect findings and acknowledge accepted risk |
| UI source | Only ChainOps-Final-Nov-18, page 5266:40942. Full observed interaction contracts remain in the shared UI package. |

## M4.2.F01 — Track findings across scans and expose trends

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.2.F01 — Track findings across scans and expose trends |
| 2. Purpose | Show whether a finding is new, remains present, or was fixed in a later scan. |
| 3. User problem solved | Repeated scan output alone cannot show remediation progress or when an issue first appeared. |
| 4. Intended actor or role | System comparison process; authorized project readers. |
| 5. Entry point | Scan completion; Security overview, scans and findings views. |
| 6. Preconditions | A later scan and relevant previous finding evidence exist. |
| 7. Trigger | A successfully completed later scan produces comparable results. |
| 8. Inputs | Current and prior successful scan findings, first_seen_run, last_seen_run, fixed_in_run. |
| 9. Validation | A missing report qualifies as Fixed only when a later scan genuinely no longer reports it. DERIVED: scanner failure must not imply remediation, because failure is not a clean result. |
| 10. Business rules | New means first reported in this scan; Still present retains since-run context; Fixed is automatically set when later scan no longer reports it. Show open-now, new/fixed this week and open-after-each-scan. |
| 11. Main execution flow | Compare the completed scan with relevant historical evidence; associate continued findings; record newly reported findings; automatically mark absent findings fixed; supply overview and scan comparison datasets. |
| 12. Alternative flows | First successful scan has no previous-scan baseline. Exact empty comparison display is undefined. |
| 13. Failure conditions | Ambiguous identity after line movement, renames, analyzer changes or partial scans; do not silently treat uncertain matches as confirmed. |
| 14. Outputs | Updated finding history and trend datasets. Exact cross-scan identity algorithm remains unresolved. |
| 15. Data created or modified | findings, security_scans, pipeline_runs |
| 16. UI behavior | Required overview metrics and trend, scan comparison, first-seen/last-scan columns and filters. Week boundary/time zone and aggregation of acknowledged findings are undefined. |
| 17. Backend responsibility | Correlate scan evidence and calculate supported trend data. Do not use failed scans as evidence of a fix. |
| 18. Required authorization | Read access follows project view rules. Automatic comparisons execute as trusted system work. |
| 19. Notifications | No new/fixed finding notification is specified. |
| 20. Audit implications | Automatic finding fix/new events are not listed in §10.3; acknowledgement audit is separate. |
| 21. Related entities | findings, security_scans, pipeline_runs |
| 22. Cross-module interactions | M1 gives authoritative run order/context; M4 owns finding history; M5 may show aggregate results. |
| 23. Related Figma frames/components | 5266:42621; 5266:42530; 5562:52438; 5562:52959 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§8.2, 11; PDF pages 15, 16, 21. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. A first report is New and records first_seen_run. 2. A continuing finding retains since-run context. 3. A later successful scan omitting the finding automatically records Fixed. 4. A failed scan does not substantiate a fix (DERIVED). |
| 26. Unresolved details | Dec 2026: correlation resolved in principle (F7-F1: normalized detector, contract/source context, stable code evidence; Fixed only from complete comparable scans). Original note: Identity/correlation algorithm and branch-baseline selection are unspecified. Reappearance after Fixed, acknowledgement interaction and week/time-zone aggregation rules are unspecified. |

## M4.2.F02 — Inspect findings and acknowledge accepted risk

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.2.F02 — Inspect findings and acknowledge accepted risk |
| 2. Purpose | Let authorized readers inspect the source and history of a finding, and PMs record acceptance of its risk. |
| 3. User problem solved | Teams need explanatory evidence and recorded risk acceptance without silently weakening the release gate. |
| 4. Intended actor or role | PM acknowledges; PM/Developer and other permitted readers inspect. |
| 5. Entry point | Finding list/detail. |
| 6. Preconditions | Finding belongs to a project the actor can access; acknowledgement actor is a project PM. |
| 7. Trigger | Open finding detail or invoke acknowledgement. |
| 8. Inputs | Finding identity, current actor and finding evidence. A required acknowledgement note is not specified. |
| 9. Validation | Backend checks project access and PM authority. Finding acknowledgement cannot mutate the evaluated policy result. |
| 10. Business rules | Detail exposes severity, contract, source lines, explanation and history. Acknowledged means PM accepted the risk; it does not change the policy result. |
| 11. Main execution flow | Read the finding in its project/run context; display source evidence/history; on acknowledgement verify PM; record acknowledgement and call shared audit; keep policy result unchanged. |
| 12. Alternative flows | Read-only viewers of findings may inspect without acknowledgement permission. Undo acknowledgement behavior is undefined. |
| 13. Failure conditions | Unauthorized acknowledgement is refused by backend; missing finding/source evidence should be represented honestly, with exact UI/recovery unspecified. |
| 14. Outputs | Finding detail and optional Acknowledged status; policy decision unchanged. |
| 15. Data created or modified | findings, security_scans, policy_results, audit_events |
| 16. UI behavior | Required details as above and an acknowledgement capability for PM. Whether action is hidden or disabled for Developer is an unresolved UI design decision; backend refusal is mandatory. |
| 17. Backend responsibility | Serve scope-authorized evidence, apply acknowledgement, preserve policy isolation and call recordAudit. |
| 18. Required authorization | Only project PM may acknowledge (§3). Org Owner/Admin has no automatic PM approval/acknowledgement authority. |
| 19. Notifications | No finding-acknowledged notification is specified. |
| 20. Audit implications | Mandatory finding acknowledged event through M5 recordAudit. |
| 21. Related entities | findings, security_scans, policy_results, audit_events |
| 22. Cross-module interactions | M5 role/membership check and single shared audit table; M4 policy remains independent. |
| 23. Related Figma frames/components | 5266:42792; 5266:42530 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§3, 8.2, 8.5, 10.3, 11; PDF pages 3, 15, 16, 19, 21. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. Developer acknowledgement request is refused. 2. PM acknowledgement records accepted risk and a shared audit event. 3. An existing Blocked policy result remains Blocked after acknowledgement. 4. Detail exposes severity, contract, source lines, explanation and history. |
| 26. Unresolved details | Acknowledgement reversal, required note and its storage are unspecified. How acknowledged risk appears together with New/Still present/Fixed is undefined. |
