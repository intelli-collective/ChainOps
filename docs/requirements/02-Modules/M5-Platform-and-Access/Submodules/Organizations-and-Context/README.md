# M5.3 — Organization tenancy and context

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. Infrastructure/storage failure cases are DERIVED engineering implications unless the source names them; exact error messages and recovery contracts remain UNRESOLVED. Ordered backend steps restate required behavior and do not finalize transport/schema. No implementation code was inspected. Figma is design evidence only.

Create and select the organization boundary that protects every project.

## Functional boundary and dependencies

This capability remains under M5 ownership. Owned records: organization_members, organizations, project_members, projects. Inputs and module dependencies are specified per feature; consumers use shared authorized contracts rather than duplicating persistence.

## Features

- M5.3.F01 — Create organization: PARTIALLY DEFINED
- M5.3.F02 — Select organizations and isolate resources: PARTIALLY DEFINED
- M5.3.F03 — Manage organization details and integration shell: PARTIALLY DEFINED

## M5.3.F01 — Create organization

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.3.F01 — Create organization |
| 2. Purpose | Create a distinct organization with an accountable Owner. |
| 3. User problem solved | A team needs its own workspace boundary before creating projects. |
| 4. Intended actor / role | Authenticated user |
| 5. Entry point | First-time setup; organization menu |
| 6. Preconditions | Authenticated identity |
| 7. Trigger | Submit organization creation |
| 8. Inputs | Name; unique slug; team size |
| 9. Validation | Slug unique; validation for name, slug syntax and team size unspecified |
| 10. Business rules | Creator becomes organization Owner; new users do this during first-time setup |
| 11. Main execution flow | Validate fields and uniqueness; create organization; add creator as Owner; make organization available for selection |
| 12. Alternative flows | Existing users create another organization through organization menu |
| 13. Failure conditions | Duplicate slug; invalid fields once limits decided; persistence failure |
| 14. Outputs | Organization and Owner membership |
| 15. Data created / modified | organizations; organization_members |
| 16. UI behavior | Create organization form; success makes the organization available; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Persist organization with owner_id and role membership consistently (atomicity is DERIVED requirement for coherent ownership) |
| 18. Required authorization | Authenticated creator |
| 19. Notifications | None specified |
| 20. Audit implications | Organization-created audit is not explicitly in §10.3 |
| 21. Related entities | organizations; organization_members |
| 22. Cross-module interactions | Organization context scopes M1 GitHub installation and all projects |
| 23. Related Figma frames/components | `5266:41270` 06 · M5 · orgSetup; `5266:46304` ChainOps / Organizations / Popup; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §9.3, §11; PDF pp. 17, 20; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | A successful creation records the creator as Owner.; Duplicate slugs are refused.; Existing users can create another organization. |
| 26. Unresolved details | Slug normalization and reserved names, team-size meaning/limits and ownership consistency transaction details. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-006`. Required capability contracts: `IF-M5-006`.

## M5.3.F02 — Select organizations and isolate resources

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.3.F02 — Select organizations and isolate resources |
| 2. Purpose | Select an authorized organization without mixing tenant data. |
| 3. User problem solved | A user working with several teams must not see or change the wrong team’s resources. |
| 4. Intended actor / role | Authenticated organization member |
| 5. Entry point | Organization menu/workspace |
| 6. Preconditions | Membership in the selected organization |
| 7. Trigger | List or switch organizations; request resource |
| 8. Inputs | Current identity; organization/project/resource identifiers |
| 9. Validation | Every resource access must remain inside user organizations; project-level checks also apply |
| 10. Business rules | A user may belong to several organizations; each organization sees only its own data |
| 11. Main execution flow | List organizations available to identity; select context; load organization projects; check membership for every resource request |
| 12. Alternative flows | A user switches to another organization they belong to |
| 13. Failure conditions | Unknown organization; removed membership; cross-organization resource ID |
| 14. Outputs | Authorized organization context |
| 15. Data created / modified | organizations; organization_members; projects; project_members |
| 16. UI behavior | Organization switcher and project list must reflect selected context; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Apply membership and organization/project isolation to all resource operations; selected UI context alone is not authority |
| 18. Required authorization | Membership required for private organization resources; specific action requires appropriate fixed role |
| 19. Notifications | Notification deep links must also be authorized |
| 20. Audit implications | No switch event explicitly listed |
| 21. Related entities | organizations; organization_members; projects; project_members |
| 22. Cross-module interactions | All module APIs consume verified organization/project scope |
| 23. Related Figma frames/components | `5266:46304` ChainOps / Organizations / Popup; `5266:41305` 07 · M5 · projects; `5266:41335` 08 · M5 · empty; `5266:46303` ChainOps / Projects / Popup; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §2, §9.3; PDF pp. 2, 17; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Switching organizations shows that organization’s accessible projects.; A resource from an unrelated organization is rejected even if its identifier is known.; Requests without the required current membership are refused. |
| 26. Unresolved details | Org Owner/Admin visibility relative to project membership, selection persistence and behavior after access removal. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-007`. Required capability contracts: `IF-M5-007`, `IF-M5-013`.

## M5.3.F03 — Manage organization details and integration shell

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.3.F03 — Manage organization details and integration shell |
| 2. Purpose | Maintain organization identity and expose owned integrations. |
| 3. User problem solved | An organization administrator needs to update team details and find its GitHub integration. |
| 4. Intended actor / role | Org Owner or Admin |
| 5. Entry point | Organization settings; organization integrations |
| 6. Preconditions | User belongs to organization with management role |
| 7. Trigger | Save organization details; open integrations |
| 8. Inputs | Supported organization details; integration context |
| 9. Validation | Owner/Admin required for organization updates; detailed edit constraints unspecified |
| 10. Business rules | M5 owns Integrations page; M1 owns GitHub card and actual GitHub connection |
| 11. Main execution flow | Load settings and integration shell; edit organization details; authorize save; invoke embedded M1 card for GitHub actions |
| 12. Alternative flows | Repo permissions and reconnect are handled by M1 instead of duplicated in M5 |
| 13. Failure conditions | Unauthorized mutation; conflicting slug if edited; M1 connection failure |
| 14. Outputs | Updated organization; integration surface |
| 15. Data created / modified | organizations |
| 16. UI behavior | Organization details form and GitHub integration card surface; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Persist owned details; delegate connection installation/metadata to M1 |
| 18. Required authorization | Owner/Admin management role; org Member cannot manage |
| 19. Notifications | None specified |
| 20. Audit implications | M1 writes GitHub connected/disconnected events through M5; organization-detail event not explicitly listed |
| 21. Related entities | organizations |
| 22. Cross-module interactions | M1 receives verified organization context; M5 must not store a separate GitHub connection |
| 23. Related Figma frames/components | `5266:41413` 10 · M5 · orgSettings; `5266:45347` 04 · M5 · orgIntegrations; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §3, §9.3; PDF pp. 3, 17; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Organization Owner/Admin can update details.; Member cannot update settings.; GitHub connection remains M1-owned within the M5 integration page. |
| 26. Unresolved details | Exact editable fields, transfer/delete organization behavior and integration availability/error presentation. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-008`. Required capability contracts: `IF-M5-008`, `IF-M1-GITHUB`.
