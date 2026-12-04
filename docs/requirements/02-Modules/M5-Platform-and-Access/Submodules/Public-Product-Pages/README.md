# M5.1 — Public entry and explanation

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. Infrastructure/storage failure cases are DERIVED engineering implications unless the source names them; exact error messages and recovery contracts remain UNRESOLVED. Ordered backend steps restate required behavior and do not finalize transport/schema. No implementation code was inspected. Figma is design evidence only.

Explain the product and provide account entry without exposing private project data.

## Functional boundary and dependencies

This capability remains under M5 ownership. Owned records: No dedicated entity confirmed. Inputs and module dependencies are specified per feature; consumers use shared authorized contracts rather than duplicating persistence.

## Features

- M5.1.F01 — Public product pages: PARTIALLY DEFINED

## M5.1.F01 — Public product pages

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.1.F01 — Public product pages |
| 2. Purpose | Explain ChainOps and provide account entry. |
| 3. User problem solved | A visitor needs a clear product explanation and a way into their workspace. |
| 4. Intended actor / role | Unauthenticated visitor |
| 5. Entry point | Homepage; Workflow, Security, Documentation |
| 6. Preconditions | None stated |
| 7. Trigger | Open public page or account entry |
| 8. Inputs | Page selection |
| 9. Validation | No form validation defined |
| 10. Business rules | Public page set is Homepage, Workflow, Security and Documentation; account actions Get Started and Sign in |
| 11. Main execution flow | Show the requested explanation page; expose account entry actions |
| 12. Alternative flows | Visitor chooses Sign in or Get Started |
| 13. Failure conditions | Content-fetch and navigation failures not defined |
| 14. Outputs | Public product information |
| 15. Data created / modified | No dedicated entity defined; read composition only where applicable |
| 16. UI behavior | Required pages and account actions; exact routes are undefined; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Serve public content independently of private workspace data |
| 18. Required authorization | No authentication prerequisite is stated |
| 19. Notifications | None specified |
| 20. Audit implications | None specified |
| 21. Related entities | Consumes module-owned evidence; no report table confirmed |
| 22. Cross-module interactions | Account actions hand off to M5.2 |
| 23. Related Figma frames/components | `5266:40943` 01 · M5 · landing; `5266:46026` Public · Workflow; `5266:46059` Public · Security; `5266:46093` Public · Documentation; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §9.1; PDF pp. 17; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | All four specified public pages are available; account entry actions reach the appropriate account capability. |
| 26. Unresolved details | Content ownership, exact copy, accessibility target and routes. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-001`. Required capability contracts: `IF-M5-001`.
