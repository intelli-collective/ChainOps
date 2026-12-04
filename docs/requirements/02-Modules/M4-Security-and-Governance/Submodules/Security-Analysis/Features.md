# M4.1 — Security analysis and scan evidence

Classification: **DERIVED decomposition** of specification-confirmed capabilities. This is a logical ownership boundary, not a separate deployed service.

Run Slither on the exact source revision and preserve structured output separate from execution status.

| Field | Specification |
|---|---|
| Owner | Module 4 — Member 4 |
| Functional boundary | Run Slither on the exact source revision and preserve structured output separate from execution status. |
| Dependencies | M1 run/container; M5 access |
| Owned data | security_scans; findings input |
| Workflow | FLOW-M4-001 |
| Features | M4.1.F01 Execute Slither against the exact run revision; M4.1.F02 Normalize and preserve scan findings and evidence |
| UI source | Only ChainOps-Final-Nov-18, page 5266:40942. Full observed interaction contracts remain in the shared UI package. |

## M4.1.F01 — Execute Slither against the exact run revision

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.1.F01 — Execute Slither against the exact run revision |
| 2. Purpose | Run static security analysis as part of the same isolated CI execution that builds and tests the selected commit. |
| 3. User problem solved | A scan of a different revision or an unsuccessful scan presented as clean would invalidate deployment evidence. |
| 4. Intended actor or role | System worker; project members consume the result. |
| 5. Entry point | M1 Slither stage after Test; no independent manual scan capability is confirmed. |
| 6. Preconditions | M1 has started a run for an exact commit and provides its container/source and prior stage results. |
| 7. Trigger | The run reaches its Slither stage. |
| 8. Inputs | Run identity, exact commit SHA, source inside that run container, tool context, relevant build/test evidence. |
| 9. Validation | Results must remain attached to the run and commit. A failed or timed-out scanner is not a successful result with zero findings. |
| 10. Business rules | Use Slither in the same run container. If an earlier stage fails it skips Slither; M1 always runs Cleanup. Scanner failure produces Execution error. |
| 11. Main execution flow | M1 invokes the M4 stage; M4 runs Slither on provided exact source; classify execution success/failure; pass scan evidence and completion/failure to M1; M1 completes downstream policy only when prior execution permits, then Cleanup. |
| 12. Alternative flows | Successful scan may report no findings. An earlier Build/Test failure prevents this scan from executing; this must not be presented as a clean scan. |
| 13. Failure conditions | Slither failure, timeout, unavailable source/container or execution infrastructure failure; technical exception format and retry ownership are unresolved. |
| 14. Outputs | Scan execution status and analyzer output tied to run/commit; explicit scanner failure if analysis cannot complete. |
| 15. Data created or modified | security_scans, pipeline_runs, pipeline_stages |
| 16. UI behavior | Required: a separately visible scan status in run/security views, with actual failure distinguishable from a successful zero-finding result. Exact loading and skipped labels are undefined. |
| 17. Backend responsibility | Execute analyzer, capture completion/failure, preserve association, and give M1 a terminal stage result. M1 owns container lifecycle and run outcome. |
| 18. Required authorization | Stage execution is an internal M1/M4 operation; any user-facing trigger must obey project run permissions. Direct user scan endpoint is undefined. |
| 19. Notifications | Run failure notification is emitted by M1 to the person who pushed/started the run (§10.4). No separate scan-failure notification is specified. |
| 20. Audit implications | A scan-executed audit event is not listed in §10.3. Do not invent it; preserve scan records as evidence. |
| 21. Related entities | security_scans, pipeline_runs, pipeline_stages |
| 22. Cross-module interactions | Consumes M1 execution context and queue/container services. M1 owns the final Execution error outcome. M5 supplies membership checks. |
| 23. Related Figma frames/components | 5562:52438; 5562:52959; 5266:42791 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§5.4, 8.1, 12; PDF pages 6, 7, 15, 22. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. A scan run for commit a3f9c2e is attached to that same commit and run. 2. A Slither timeout produces a failed scan and Execution error, never a clean result. 3. M1 Cleanup executes after scan failure. |
| 26. Unresolved details | Direct call versus awaited job is open in §12. Failure response payload, scanner timeout and tool-version recording handoff require a contract. An observed Run Security Scan popup selects a pinned completed run; independent rescan lifecycle is unspecified and its current prototype destination changes run/commit context. |

## M4.1.F02 — Normalize and preserve scan findings and evidence

Readiness: **PARTIALLY DEFINED**. Feature existence and named baseline behaviors are SPEC-CONFIRMED; implementation mechanics remain unresolved as stated.

| Field | Specification |
|---|---|
| 1. Feature ID and name | M4.1.F02 — Normalize and preserve scan findings and evidence |
| 2. Purpose | Convert Slither output into structured finding records while keeping scan status separate. |
| 3. User problem solved | Developers and reviewers need searchable findings with source locations, rather than only an analyzer log. |
| 4. Intended actor or role | System normalization process; PM and Developer readers. |
| 5. Entry point | Successful Slither stage; security scan list/detail for inspection. |
| 6. Preconditions | A completed analyzer result is available for an identified run and commit. |
| 7. Trigger | Analyzer returns output. |
| 8. Inputs | Slither output, run_id, commit_sha, severity, title, file, line and contract. |
| 9. Validation | Keep scan execution status independently of finding count. Required field normalization failure handling is unspecified; it cannot substantiate a clean scan. |
| 10. Business rules | Persist severity, title, file/line and contract. Retain run/commit association and provide scans with previous-scan comparison and scan detail. |
| 11. Main execution flow | Create/update scan execution record; normalize reported results into ChainOps findings; expose the records and scan evidence; allow detail inspection against exact run context. |
| 12. Alternative flows | Successful zero-finding scan has a valid successful status and empty findings; failed scan remains failed even if no findings were parsed. |
| 13. Failure conditions | Malformed or incomplete analyzer output, missing run context and persistence failures require explicit handling; exact resulting error taxonomy is undefined. |
| 14. Outputs | Structured finding records and scan records; scan detail showing scan context. |
| 15. Data created or modified | security_scans, findings, pipeline_runs, artifacts |
| 16. UI behavior | Required scan list with comparison against previous scan, scan detail and finding details; pagination/sorting and exact columns beyond named requirements are undefined. |
| 17. Backend responsibility | Normalize analyzer fields and provide authorized read capabilities. Detailed schema and parsing strategy remain design work. |
| 18. Required authorization | Readers follow the view findings permission in §3. Other organizations/projects must remain isolated. |
| 19. Notifications | No finding-created notification is specified. Run-related failure/waiting-for-approval events belong to their respective owners. |
| 20. Audit implications | No finding-created audit event is explicitly listed. Acknowledgement has its own mandatory audit event. |
| 21. Related entities | security_scans, findings, pipeline_runs, artifacts |
| 22. Cross-module interactions | M1 supplies run/commit/artifacts; M5 supplies identity/access. M4 supplies evidence to policy, review and M5 release report. |
| 23. Related Figma frames/components | 5266:42530; 5266:42792; 5562:52438; 5562:52959 — page ChainOps-Final-Nov-18. Nested text/structure/reactions inspected from stable page export; source associations are DERIVED. Actual prototype behavior and gaps are specified in UI-Specification.md. Rendering was not visually verified. |
| 24. Source evidence | SPEC-CONFIRMED: updated PDF §§8, 8.1, 8.2, 11; PDF pages 15, 16, 21. Derived/proposed/unresolved qualifications appear explicitly in the fields. |
| 25. Acceptance criteria | 1. Each normalized finding includes severity, title, source location and contract. 2. Scan records retain the exact run and commit. 3. A failed scanner and a successful zero-finding scan remain distinguishable. |
| 26. Unresolved details | Full severity enum and mapping from Slither severities are not finalized. Detailed result schema, malformed-output behavior and per-scan finding relationship need definition. |
