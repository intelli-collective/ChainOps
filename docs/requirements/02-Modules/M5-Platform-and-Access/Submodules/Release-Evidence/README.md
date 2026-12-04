# M5.9 — Release evidence report

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. Infrastructure/storage failure cases are DERIVED engineering implications unless the source names them; exact error messages and recovery contracts remain UNRESOLVED. Ordered backend steps restate required behavior and do not finalize transport/schema. No implementation code was inspected. Figma is design evidence only.

Follow a release from exact commit to deployed address and monitoring health.

## Functional boundary and dependencies

This capability remains under M5 ownership. Owned records: No dedicated entity confirmed. Inputs and module dependencies are specified per feature; consumers use shared authorized contracts rather than duplicating persistence.

## Features

- M5.9.F01 — Compose and export release evidence report: PARTIALLY DEFINED

## M5.9.F01 — Compose and export release evidence report

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.9.F01 — Compose and export release evidence report |
| 2. Purpose | Assemble and export one release’s evidence chain. |
| 3. User problem solved | A reviewer needs to connect the deployed address back to the exact source, checks and decisions. |
| 4. Intended actor / role | User authorized to release evidence; exact report role not separately listed |
| 5. Entry point | Audit trail; deployment record; contract page |
| 6. Preconditions | A release and traceable records exist |
| 7. Trigger | Open report; export |
| 8. Inputs | Release/deployment/Registry context |
| 9. Validation | Read each source only within authorized scope; no Release Candidate entity |
| 10. Business rules | One report per release; links connect commit→build→tests→scan→policy→approval→transaction→Registry→monitoring health |
| 11. Main execution flow | Resolve release identity; collect M1 build/tests/artifacts; M4 scan/policy/approval; M2 transaction/Registry; M3 operational health; render evidence links; export |
| 12. Alternative flows | Every deployment requires an Approved Pipeline Run regardless of target; watcher start follows Registry registration asynchronously when the environment's watcher setting is on. Show deployment, Registry and watcher statuses independently. (Updated Dec 2026 — RC-11, E-0243; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 13. Failure conditions | Missing evidence; inaccessible source; ambiguous release identity; export failure |
| 14. Outputs | Linked report and exported representation |
| 15. Data created / modified | No dedicated entity defined; read composition only where applicable |
| 16. UI behavior | Evidence report plus Export; links from audit/deployment/contract required; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Compose authorized read model from module-owned records; export format unspecified |
| 18. Required authorization | Report-specific permission unresolved; underlying evidence authorization remains authoritative |
| 19. Notifications | None specified |
| 20. Audit implications | Report read/export audit not listed |
| 21. Related entities | Consumes module-owned evidence; no report table confirmed |
| 22. Cross-module interactions | M1+M2+M3+M4 evidence; M5 report owner; monitoring health means watcher operation, not contract security |
| 23. Related Figma frames/components | `5266:43404` 44 · M4 · report; `5993:618` ChainOps / Release report sections; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §6.5, §9.9, §10.2; PDF pp. 9, 18, 19; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Each specified lifecycle step links to its actual evidence.; Report reachable from audit trail, deployment and contract page.; Export is available.; Approval Not needed and absent watcher are not fabricated as approvals or healthy contract results. |
| 26. Unresolved details | Release identifier/schema, version assignment, report permission, export format, snapshot vs live health, missing/inaccessible evidence display. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-020`. Required capability contracts: `IF-M5-021`.
