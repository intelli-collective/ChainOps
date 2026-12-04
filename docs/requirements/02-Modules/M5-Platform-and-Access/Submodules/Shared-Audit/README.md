# M5.8 — Shared audit

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. Infrastructure/storage failure cases are DERIVED engineering implications unless the source names them; exact error messages and recovery contracts remain UNRESOLVED. Ordered backend steps restate required behavior and do not finalize transport/schema. No implementation code was inspected. Figma is design evidence only.

Provide a single attributable record and authorized evidence explorer.

## Functional boundary and dependencies

This capability remains under M5 ownership. Owned records: audit_events. Inputs and module dependencies are specified per feature; consumers use shared authorized contracts rather than duplicating persistence.

## Features

- M5.8.F01 — Record shared cross-module audit events: PARTIALLY DEFINED
- M5.8.F02 — Search audit trail and follow evidence: PARTIALLY DEFINED

## M5.8.F01 — Record shared cross-module audit events

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.8.F01 — Record shared cross-module audit events |
| 2. Purpose | Record cross-module actions through one attributable audit capability. |
| 3. User problem solved | Reviewers need one coherent account of who changed or executed a resource across the product. |
| 4. Intended actor / role | Every module via shared internal function |
| 5. Entry point | recordAudit(actor, action, resource, project, details) |
| 6. Preconditions | An audited domain action occurs or unauthorized approval is refused |
| 7. Trigger | Module calls audit function |
| 8. Inputs | Actor, action, resource, project, details |
| 9. Validation | Resource and project context; exact validation/payload open |
| 10. Business rules | One shared table and function; no module-specific audit tables |
| 11. Main execution flow | Caller supplies attributable action/context; M5 validates agreed contract; write shared audit_events record; expose to permitted explorer/report |
| 12. Alternative flows | System/worker action actor representation unresolved; unauthorized approvals specifically recorded |
| 13. Failure conditions | Audit write failure; absent actor or project; transaction coupling unspecified |
| 14. Outputs | Shared attributable evidence |
| 15. Data created / modified | audit_events |
| 16. UI behavior | Audit explorer and release evidence consume records; no separate module log UI needed; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Own single audit storage and shared write API; retain actor/resource/project/details attribution |
| 18. Required authorization | All modules call internally; user audit read permission is separate |
| 19. Notifications | No audit-generated notification specified |
| 20. Audit implications | Exact events are in §10.3; M4 also records unauthorized approvals under §8.5 |
| 21. Related entities | audit_events |
| 22. Cross-module interactions | M1 integration/config/manual/cancel/env/key; M2 request/submit/confirm/fail; M3 watcher/rules/alert ack/resolve; M4 policy/approval/risk/self; M5 invited/role/project create-delete |
| 23. Related Figma frames/components | No dedicated UI frame: internal service; downstream read UI is mapped separately.; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §8.5, §9.8, §10.2, §10.3, §11; PDF pp. 16, 18, 19, 20; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | All listed event categories use the same audit storage.; Actor/action/resource/project/details are passed through shared function.; Unauthorized approval is recorded.; No module keeps a competing audit table. |
| 26. Unresolved details | System actor model, audit immutability/retention, append privileges, failure coupling to domain mutation, payload details and redaction. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-018`. Required capability contracts: `IF-M5-019`.

## M5.8.F02 — Search audit trail and follow evidence

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.8.F02 — Search audit trail and follow evidence |
| 2. Purpose | Find authorized audit evidence by actor, action, project and date. |
| 3. User problem solved | An authorized reviewer needs to investigate a specific action and follow its underlying resource. |
| 4. Intended actor / role | Org Owner/Admin; project PM |
| 5. Entry point | Audit page |
| 6. Preconditions | Authorized audit scope |
| 7. Trigger | Search/filter; select resource |
| 8. Inputs | Search; actor/event/project/date filters |
| 9. Validation | Enforce audit read permission; Developer denied under §3 |
| 10. Business rules | Audit links must preserve resource permissions |
| 11. Main execution flow | Authorize audit read; apply actor/event/project/date filters and search; show records; follow resource link with resource authorization |
| 12. Alternative flows | No matching entries; inaccessible historical resource after deletion |
| 13. Failure conditions | Unauthorized reader; invalid date semantics; query failure; missing resource |
| 14. Outputs | Filtered audit view |
| 15. Data created / modified | audit_events |
| 16. UI behavior | Searchable/filterable table and resource links; columns beyond baseline event fields undefined; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Query authorized audit evidence and resolve links without permitting unauthorized resource access |
| 18. Required authorization | Owner/Admin and PM per §3; Org Member/Developer denied |
| 19. Notifications | None specified |
| 20. Audit implications | Viewing audit itself not explicitly audited |
| 21. Related entities | audit_events |
| 22. Cross-module interactions | Resources from all modules and release report may be targets |
| 23. Related Figma frames/components | `5266:43356` 43 · M4 · audit; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §3, §9.8; PDF pp. 3, 18; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Developer cannot read audit by directly calling backend.; Authorized filters restrict displayed records.; Resource links do not grant permissions beyond target checks. |
| 26. Unresolved details | Organization vs project audit scope, date timezone/bounds, search matching, sorting/pagination/export and historical-resource links. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-019`. Required capability contracts: `IF-M5-020`.
