# M5.5 — Membership, invitations and fixed access

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. Infrastructure/storage failure cases are DERIVED engineering implications unless the source names them; exact error messages and recovery contracts remain UNRESOLVED. Ordered backend steps restate required behavior and do not finalize transport/schema. No implementation code was inspected. Figma is design evidence only.

Apply separate organization and project roles through shared backend checks.

## Functional boundary and dependencies

This capability remains under M5 ownership. Owned records: invitations, organization_members, organizations, project_members, projects. Inputs and module dependencies are specified per feature; consumers use shared authorized contracts rather than duplicating persistence.

## Features

- M5.5.F01 — Fixed roles and shared backend authorization: PARTIALLY DEFINED
- M5.5.F02 — Invite and accept memberships: PARTIALLY DEFINED
- M5.5.F03 — Manage members and fixed role assignments: PARTIALLY DEFINED

## M5.5.F01 — Fixed roles and shared backend authorization

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.5.F01 — Fixed roles and shared backend authorization |
| 2. Purpose | Provide consistent fixed role and membership checks to every module. |
| 3. User problem solved | A caller must not gain privileges through a screen, stale role label or unrelated organization role. |
| 4. Intended actor / role | All authenticated users; calling modules |
| 5. Entry point | Every protected resource operation |
| 6. Preconditions | Authenticated identity and target context |
| 7. Trigger | Protected read or mutation |
| 8. Inputs | User; organization/project; required operation |
| 9. Validation | Only organization Owner/Admin/Member and project PM/Developer; no custom/per-person permission |
| 10. Business rules | Org Owner/Admin are not automatically PMs; solo user is org Owner plus project PM; backend authoritative |
| 11. Main execution flow | Resolve organization membership; resolve project role when required; evaluate fixed operation permission; allow or refuse; calling module executes domain action |
| 12. Alternative flows | One user can hold different project roles and multiple organization memberships |
| 13. Failure conditions | Unknown resource; wrong organization; missing project membership/role; revoked access |
| 14. Outputs | Allow/refuse result; authoritative context |
| 15. Data created / modified | organization_members; project_members; organizations; projects |
| 16. UI behavior | Hide/disable policy itself unspecified; visible controls never replace backend checks; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Provide one reusable role/membership capability consumed by every module; domain-specific conditions remain module-owned |
| 18. Required authorization | Exact matrix in §3; no Viewer/Security Reviewer/Operations User roles in current scope |
| 19. Notifications | Recipient routing rechecks authorized members (DERIVED from isolation and authorized dashboard requirements; implementation detail unresolved) |
| 20. Audit implications | Role changed required; unauthorized approvals specifically refused/recorded by M4 |
| 21. Related entities | organization_members; project_members; organizations; projects |
| 22. Cross-module interactions | M1 run/config; M2 deploy; M3 monitoring/alerts; M4 governance; M5 administration all call shared check |
| 23. Related Figma frames/components | `5266:41361` 09 · M5 · orgPeople; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §3, §9.3, §9.4, §10.2, §11; PDF pp. 3, 4, 17, 19, 20; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Custom roles and per-person permissions are not accepted.; Developer cannot approve runs (unless on the project's run-approver list), acknowledge findings or read audit trail under §3.; The run initiator can approve only when the project's self-approval option is on; Forged UI role state cannot authorize protected backend operations. (Updated Dec 2026 — RC-01/RC-02, E-0383; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 26. Unresolved details | Org Owner/Admin matrix-versus-prose boundaries; inherited org Member read wording; authorization interface payload; access-revocation caching. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-012`. Required capability contracts: `IF-M5-013`.

## M5.5.F02 — Invite and accept memberships

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.5.F02 — Invite and accept memberships |
| 2. Purpose | Offer and accept a specific membership grant. |
| 3. User problem solved | An inviter needs to reserve a role without granting access before the intended recipient accepts. |
| 4. Intended actor / role | Inviter with member-management permission; invited email holder |
| 5. Entry point | Project team setup/Team Info; invitation link |
| 6. Preconditions | Inviter authorized; invitation identifies one email and role |
| 7. Trigger | Send invitation; accept invitation |
| 8. Inputs | Organization/project; email; exactly one applicable role |
| 9. Validation | Invitation email and role are fixed; user signs in or creates account before accepting; access only after acceptance |
| 10. Business rules | Pending invitations are listed in Team Info; invitation expiry is a baseline field but expiry duration is unspecified |
| 11. Main execution flow | Authorize inviter; record invitation; display pending item; invitee authenticates; validate invitation; accept; create applicable membership |
| 12. Alternative flows | New invitee creates account first; existing user signs in |
| 13. Failure conditions | Unauthorized inviter; wrong email identity; expired/duplicate invitation semantics unresolved |
| 14. Outputs | Accepted membership or pending invitation |
| 15. Data created / modified | invitations; organization_members; project_members |
| 16. UI behavior | Pending invitations in Team Info; accept flow; delivery channel unspecified; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Bind invitation to email/role and gate membership grant on valid acceptance |
| 18. Required authorization | Org member management Owner/Admin; project invite Owner/Admin/PM per §3 |
| 19. Notifications | Invitation delivery required by workflow implication but email/channel explicitly unresolved; not a §10.4 notification event |
| 20. Audit implications | Member invited; subsequent role changed if separate action |
| 21. Related entities | invitations; organization_members; project_members |
| 22. Cross-module interactions | M5 memberships become input to all modules only after acceptance |
| 23. Related Figma frames/components | `5266:41361` 09 · M5 · orgPeople; `5266:41488` 12 · M5 · team; `5266:41537` 13 · M5 · projectReview; `5266:45295` 31 · M5 · teamInfo; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §9.5, §11; PDF pp. 17, 20; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Pending invitations confer no access.; Existing user accepts after sign-in; new user creates account first.; Accepted membership uses invitation role.; Team Info lists pending invitations. |
| 26. Unresolved details | Invitation channel, token/expiry policy, account-email matching normalization, resend/revoke/decline/duplicate behavior. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-013`. Required capability contracts: `IF-M5-014`.

## M5.5.F03 — Manage members and fixed role assignments

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.5.F03 — Manage members and fixed role assignments |
| 2. Purpose | Maintain scoped organization and project role assignments. |
| 3. User problem solved | A team needs to change access responsibilities without mixing organization administration and project work. |
| 4. Intended actor / role | Org Owner/Admin; project PM for project members |
| 5. Entry point | Organization people; project Team Info/settings |
| 6. Preconditions | Authorized membership administration |
| 7. Trigger | Invite or change role |
| 8. Inputs | Member identity; organization/project; applicable fixed role |
| 9. Validation | Org role values owner/admin/member; project pm/developer; no custom roles |
| 10. Business rules | Role assignment per project; org management does not imply PM |
| 11. Main execution flow | Load members in correct context; authorize operation; select applicable fixed role; persist assignment; record role changed |
| 12. Alternative flows | Project roles differ between projects; pending invitations remain separate |
| 13. Failure conditions | Unauthorized role change; invalid role; last-owner/ownership-transfer behavior unspecified |
| 14. Outputs | Updated membership roles |
| 15. Data created / modified | organization_members; project_members |
| 16. UI behavior | Organization people and project team views; supported remove action not fully defined by final specification; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Validate context and role assignment server-side and notify other module authorization reads |
| 18. Required authorization | Owner/Admin manage org roles; Owner/Admin/PM invite/set project roles per matrix |
| 19. Notifications | No role-change notification specified |
| 20. Audit implications | Role changed; member invited when applicable |
| 21. Related entities | organization_members; project_members |
| 22. Cross-module interactions | M4 approval identity and M2/M3 capabilities consume current role |
| 23. Related Figma frames/components | `5266:41361` 09 · M5 · orgPeople; `5266:45295` 31 · M5 · teamInfo; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §3, §9.3, §9.4, §10.3, §11; PDF pp. 3, 17, 19, 20; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Organization and project role vocabularies remain separate.; Project role change affects correct project only.; Authorized change records role changed audit event. |
| 26. Unresolved details | Owner transfer/removal, member removal semantics, role changes during active work, email changes and pending invitations. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-014`. Required capability contracts: `IF-M5-015`, `IF-M5-013`.
