# M5.4 — Project lifecycle

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. Infrastructure/storage failure cases are DERIVED engineering implications unless the source names them; exact error messages and recovery contracts remain UNRESOLVED. Ordered backend steps restate required behavior and do not finalize transport/schema. No implementation code was inspected. Figma is design evidence only.

Compose M1 setup capabilities into a project and manage its settings.

## Functional boundary and dependencies

This capability remains under M5 ownership. Owned records: audit_events, invitations, project_members, projects. Inputs and module dependencies are specified per feature; consumers use shared authorized contracts rather than duplicating persistence.

## Features

- M5.4.F01 — Create project through five-step setup: PARTIALLY DEFINED
- M5.4.F02 — Manage project settings and governance controls: PARTIALLY DEFINED
- M5.4.F03 — Delete project with confirmation: BLOCKED BY DECISION

## M5.4.F01 — Create project through five-step setup

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.4.F01 — Create project through five-step setup |
| 2. Purpose | Compose repository, pipeline and membership setup into one project. |
| 3. User problem solved | An authorized project creator needs a complete setup path rather than disconnected module forms. |
| 4. Intended actor / role | Org Owner or Admin |
| 5. Entry point | Create project |
| 6. Preconditions | Authorized organization; GitHub repository access when selected |
| 7. Trigger | Review and create |
| 8. Inputs | Details: name, description, Hardhat; M1 repository; M1 pipeline configuration; invitees with PM/Developer roles |
| 9. Validation | Organization Owner/Admin creation permission; repository and pipeline validation delegated to M1; invitation tied to email/role |
| 10. Business rules | Steps are Details → Repository → Pipeline → Invite members → Review; no repository branch picker; first run starts after creation |
| 11. Main execution flow | Capture details; choose repository via M1; configure pipeline via M1; invite members; review; persist project; land on dashboard; request first run on latest main commit, recorded Manual by creator. The dashboard shows Run #1 running; the Run #1 detail is reachable from it. |
| 12. Alternative flows | GitHub not connected: M1 Install GitHub App flow; existing connection permits repository selection |
| 13. Failure conditions | Unauthorized creator; no repository access; invalid settings; project save or first-run enqueue failure |
| 14. Outputs | Project dashboard; initial M1 run; invitation records |
| 15. Data created / modified | projects; project_members; invitations |
| 16. UI behavior | Five-step wizard; branch selection belongs only to manual run, not repository step; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Coordinate project persistence and M1 repository/config association and initial-run handoff |
| 18. Required authorization | Org Owner/Admin per §§3/9.4; §5.1 Developer-picker wording conflicts and requires decision |
| 19. Notifications | Initial-run failure follows M1 failure notification; no invitation channel specified |
| 20. Audit implications | Project created; member invited (§10.3) |
| 21. Related entities | projects; project_members; invitations |
| 22. Cross-module interactions | M1 owns repository and pipeline steps/first run; M5 owns wizard, memberships and project |
| 23. Related Figma frames/components | `5266:41305` 07 · M5 · projects; `5266:41335` 08 · M5 · empty; `5266:41447` 11 · M5 · projectDetails; `5266:42006` 21 · M1 · repo; `5266:42048` 22 · M1 · ciSetup; `5266:41488` 12 · M5 · team; `5266:41537` 13 · M5 · projectReview; `5266:46303` ChainOps / Projects / Popup; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §4, §5.1, §5.2, §5.3, §9.4, §11; PDF pp. 4, 5, 6, 17, 20; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Only authorized organization creators can create projects.; Wizard follows the specified five steps.; Successful creation lands on project dashboard and starts first run.; Invitees have no project access until acceptance. |
| 26. Unresolved details | Creator project-role assignment; §5.1 Developer wording; transaction/compensation for failed first-run enqueue; default branch other than main. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-009`. Required capability contracts: `IF-M5-009`, `IF-M1-REPOSITORY`, `IF-M1-PIPELINE`, `IF-M1-FIRST-RUN`.

## M5.4.F02 — Manage project settings and governance controls

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.4.F02 — Manage project settings and governance controls |
| 2. Purpose | Maintain project identity and governance configuration. |
| 3. User problem solved | The PM needs governance settings M4 can enforce: who can approve runs (run-approver list) and whether an initiator may approve their own run (self-approval option). (Updated Dec 2026 — RC-01, E-0127; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 4. Intended actor / role | PM; Org Owner/Admin according to §3 matrix |
| 5. Entry point | Project settings: General, Integrations |
| 6. Preconditions | Authorized access to project |
| 7. Trigger | Save settings |
| 8. Inputs | Project details; required approval count; membership management handed to M5.5 |
| 9. Validation | Only the PM changes governance settings; role checks backend; one decision per run in MVP (Updated Dec 2026 — RC-01, E-0128; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 10. Business rules | Project settings include General, Integrations and Danger zone; no custom per-person permissions |
| 11. Main execution flow | Load current settings; present editable fields; authorize change; persist project values; M4 consumes governance settings |
| 12. Alternative flows | Integrations page delegates module-specific GitHub behavior to M1 |
| 13. Failure conditions | Unauthorized save; invalid approval count once limits defined; concurrent changes behavior undefined |
| 14. Outputs | Updated project and governance configuration |
| 15. Data created / modified | projects |
| 16. UI behavior | Governance tab shows the run-approver list and the self-approval option (off by default); observed design evidence is listed in the module UI specification. (Updated Dec 2026 — RC-01, E-0129; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 17. Backend responsibility | Persist project settings as owner of projects; supply current governance values to M4 |
| 18. Required authorization | §3 matrix grants Owner/Admin/PM; prose says Owner/Admin do not automatically get PM rights; narrow settings authority needs resolution |
| 19. Notifications | No settings notification specified |
| 20. Audit implications | Role changes separate; policy changed is M4; project-settings-change event unspecified |
| 21. Related entities | projects |
| 22. Cross-module interactions | M4 applies the self-approval option and the run-approver list; M1 owns environment/wallet settings (Updated Dec 2026 — RC-01, E-0130; previous wording in [Superseded-Wording](../../../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| 23. Related Figma frames/components | `5266:45371` 05 · M5 · projectSettings; `5266:45450` 05 · M5 · projectSettings / integrations; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §3, §9.4, §11, §12; PDF pp. 3, 4, 17, 20, 22, 23; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | Self-approval is prohibited; no project setting can enable it.; Configured required approvals are supplied to M4.; Backend rejects unauthorized setting changes. |
| 26. Unresolved details | Approval-count default/range, effect on existing pending/approved runs, settings authority conflict, exact integration operations. |

Readiness: **PARTIALLY DEFINED**. Related workflow: `FLOW-M5-010`. Required capability contracts: `IF-M5-010`, `IF-M5-013`.

## M5.4.F03 — Delete project with confirmation

| Specification field | Definition |
|---|---|
| 1. Feature ID and name | M5.4.F03 — Delete project with confirmation |
| 2. Purpose | Remove project access/configuration through a confirmed operation. |
| 3. User problem solved | A project administrator needs a deliberate deletion path whose evidence consequences are understood. |
| 4. Intended actor / role | Project settings administrator; precise deletion actor unresolved |
| 5. Entry point | Project settings Danger zone |
| 6. Preconditions | Authorized project context |
| 7. Trigger | Confirm project deletion |
| 8. Inputs | Target project; confirmation data format unspecified |
| 9. Validation | Delete confirmation is mandatory; exact wording/type-to-confirm undefined |
| 10. Business rules | Deleting a project is in scope; runs never edited/deleted (§5.4), so cascade/retention behavior cannot be guessed |
| 11. Main execution flow | Open Danger zone; request deletion; show confirmation; authorize confirmed operation; record project deleted audit; execute agreed deletion policy |
| 12. Alternative flows | User declines confirmation: no deletion (DERIVED from confirmation requirement) |
| 13. Failure conditions | Unauthorized delete; deletion conflicts with immutable evidence; worker/deployment in progress |
| 14. Outputs | Project deletion result and audit record |
| 15. Data created / modified | projects; audit_events |
| 16. UI behavior | Danger zone and confirmation popup required; safe cancellation; observed design evidence is listed in the module UI specification. |
| 17. Backend responsibility | Enforce authorization and confirmed intent; preserve evidence according to an unresolved deletion model |
| 18. Required authorization | Settings privileges suggest Owner/Admin/PM; explicit destructive permission not separately enumerated |
| 19. Notifications | No deletion notification specified |
| 20. Audit implications | Project deleted required (§10.3) |
| 21. Related entities | projects; audit_events |
| 22. Cross-module interactions | All modules reference project and historical evidence; no foreign-key cascade has been approved |
| 23. Related Figma frames/components | `5266:45549` 05 · M5 · projectSettings / danger zone; `5266:46308` ChainOps / Delete Project / Popup; FIGMA-OBSERVED design evidence only. |
| 24. Source evidence | Updated specification §3, §9.4, §10.3; PDF pp. 3, 17, 19; classification SPEC-CONFIRMED unless the individual claim is marked otherwise |
| 25. Acceptance criteria | A project is not deleted without confirmation.; Authorized deletion produces project deleted audit.; Immutable run/history requirements are reconciled before physical cascade is implemented. |
| 26. Unresolved details | Soft versus hard delete, retained evidence access, running-job handling, exact authorized roles and confirmation contract. |

Readiness: **BLOCKED BY DECISION**. Related workflow: `FLOW-M5-011`. Required capability contracts: `IF-M5-011`.
