# M5.6 — Project dashboard

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. Infrastructure/storage failure cases are DERIVED engineering implications unless the source names them; exact error messages and recovery contracts remain UNRESOLVED. Ordered backend steps restate required behavior and do not finalize transport/schema. No implementation code was inspected. Figma is design evidence only.

Assemble a current project view from the modules that own its evidence.

## Functional boundary and dependencies

This capability remains under M5 ownership. Owned records: projects. Inputs and module dependencies are specified per feature; consumers use shared authorized contracts rather than duplicating persistence.

## Features

- M5.6.F01 — Aggregate authorized project dashboard: PARTIALLY DEFINED

## M5.6.F01 — Aggregate authorized project dashboard

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.6.F01 — Aggregate authorized project dashboard |
| 2. Purpose | Present an authorized current view across module sources. |
| 3. User problem solved | A developer needs to know build, review and deployment progress without guessing from unrelated screens. |
| 4. Intended actor / role | User authorized to view selected project |
| 5. Entry point | Project dashboard; after project creation |
| 6. Preconditions | Selected accessible project |
| 7. Trigger | Load/refresh dashboard |
| 8. Inputs | Selected project and current identity |
| 9. Validation | Fetch and show only data user can access |
| 10. Business rules | Summary sources remain with owner modules; no independent release lifecycle |
| 11. Main execution flow | Retrieve project repository/framework/branch; M1 run/build data; M4 scan/approval data; M2 latest deployment/release; recent activity; present summary |
| 12. Alternative flows | New project may have no release/deployment; exact empty states undefined |
| 13. Failure conditions | Unauthorized project; one or more source modules unavailable; stale data |
| 14. Outputs | Authorized dashboard view |
| 15. Data created / modified | projects |
| 16. UI behavior | Repository/framework/branch, latest release, build/scan/approval/deploy status, pending reviews, recent runs with status/duration/date, latest deployment, activity; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Compose read models from module sources while preserving access rules |
| 18. Required authorization | Project read access per §3; pending-review action permission separate from viewing metric |
| 19. Notifications | Dashboard does not generate a new notification event |
| 20. Audit implications | Recent activity can consume audit but dashboard viewing not listed audit event |
| 21. Related entities | projects |
| 22. Cross-module interactions | M1 runs, M2 deployment/Registry, M4 scans/approval, M5 activity; M3 health where report/latest release exposes it |
| 23. Related Figma frames/components | `5266:41580` 15 · M5 · dashboard; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §9.6, §10.2; PDF pp. 17, 18, 19; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | All specified dashboard fields are sourced from appropriate owners.; No inaccessible project data appears.; Build/scan/approval/deployment remain separate statuses. |
| 26. Unresolved details | Refresh/live cadence, latest release definition, partial-source errors, empty states and dashboard metric aggregation. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-015`. Required capability contracts: `IF-M5-016`.
