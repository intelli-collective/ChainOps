# M5 workflows

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. No implementation code was inspected. Figma is design evidence only.

## FLOW-M5-001 — Public product pages

- Objective: Public product pages.
- Actor: Unauthenticated visitor.
- Preconditions: None stated.
- Trigger: Open public page or account entry.
- Steps: Show the requested explanation page; expose account entry actions.
- Data passed: Page selection → Public product information.
- Module boundaries: Account actions hand off to M5.2.
- UI: Required pages and account actions; exact routes are undefined.
- Backend: Serve public content independently of private workspace data.
- State changes: Public page set is Homepage, Workflow, Security and Documentation; account actions Get Started and Sign in; no additional enum/transition asserted.
- Alternatives: Visitor chooses Sign in or Get Started.
- Failure/recovery: Content-fetch and navigation failures not defined; exact recovery contract: Content ownership, exact copy, accessibility target and routes..
- Evidence: Updated specification §9.1; PDF pp. 17.

## FLOW-M5-002 — Create account

- Objective: Create account.
- Actor: New user.
- Preconditions: User is registering a new identity.
- Trigger: Submit account form.
- Steps: Validate submitted fields; reject invalid input; hash password; store identity and acceptance evidence; continue to first-time organization setup as applicable.
- Data passed: Full name; email; password; acceptance of terms and privacy policy → Account identity.
- Module boundaries: Invitation acceptance is a distinct subsequent operation; organization setup follows for new users.
- UI: Show registration fields and validation; error text beyond wrong credentials is unspecified.
- Backend: Enforce the same validations server-side and store password_hash.
- State changes: Plaintext password is not the stored identity credential; no additional enum/transition asserted.
- Alternatives: Invited user creates an account before accepting the invitation.
- Failure/recovery: Duplicate email; insufficient password; missing acceptance; storage failure; exact recovery contract: Email normalization, password hash algorithm, terms versioning, session creation and verification policy..
- Evidence: Updated specification §9.2, §11; PDF pp. 17, 20.

## FLOW-M5-003 — Sign in

- Objective: Sign in.
- Actor: Existing user.
- Preconditions: Stored account exists.
- Trigger: Submit credentials.
- Steps: Receive credentials; locate identity; verify password hash; establish authenticated access according to the chosen authentication mechanism.
- Data passed: Email and password → Authenticated identity; error on failure.
- Module boundaries: All modules consume the resulting identity through shared authorization.
- UI: Email/password form; wrong-credential error required.
- Backend: Verify credential and provide authenticated identity for M5 authorization.
- State changes: Wrong credentials show an error; authentication does not expand membership; no additional enum/transition asserted.
- Alternatives: Invitation flow signs in before acceptance.
- Failure/recovery: Wrong credentials; account lookup/storage/authentication mechanism failure; exact recovery contract: Session versus token mechanism, expiry, throttling, credential-error specificity and sign-in recovery details..
- Evidence: Updated specification §9.2, §11; PDF pp. 17, 20.

## FLOW-M5-004 — Recover password

- Objective: Recover password.
- Actor: Account holder.
- Preconditions: User can receive the reset link for their email.
- Trigger: Request link; submit new password through link.
- Steps: Accept email; create secure time-limited reset token; send link; user opens link; validate token; replace password hash; invalidate token.
- Data passed: Email; secure token; new password → Password changed once for valid reset.
- Module boundaries: External reset email transport is needed independently of optional later notification email.
- UI: Request-email, link-entry and new-password states required; precise confirmations and expiry messages unspecified.
- Backend: Generate and validate reset token; hash new credential; prevent token reuse.
- State changes: Reset email is current required behavior, despite general notification email being later scope; no additional enum/transition asserted.
- Alternatives: Invalid/expired/used token must not complete a reset (DERIVED from token validity requirement).
- Failure/recovery: Email delivery failure; expired token; replay; storage failure; exact recovery contract: Provider and delivery setup, token lifetime, token format, invalid-token UI, whether new password repeats registration policy, and account-enumeration behavior..
- Evidence: Updated specification §9.2, §11; PDF pp. 17, 20.

## FLOW-M5-005 — Profile, own account settings and sign out

- Objective: Profile, own account settings and sign out.
- Actor: Authenticated user.
- Preconditions: Signed in.
- Trigger: View or save own details; sign out.
- Steps: Load own details; accept supported edits; save; sign out when requested.
- Data passed: Own account details; exact editable fields unspecified → Own profile update; ended authenticated access.
- Module boundaries: Other modules obtain updated identity via M5; no domain ownership transfer.
- UI: Profile/account UI; exact fields, confirmation and loading states undefined.
- Backend: Return and update only the authenticated user record; invalidate authentication on sign out using chosen mechanism.
- State changes: A user can view and edit own details and sign out; no additional enum/transition asserted.
- Alternatives: User leaves the form without submitting; cancellation semantics undefined.
- Failure/recovery: Unauthorized account edit; invalid data once validation is agreed; persistence failure; exact recovery contract: Editable fields, email-change verification, credential-change flow and sign-out session scope..
- Evidence: Updated specification §9.2; PDF pp. 17.

## FLOW-M5-006 — Create organization

- Objective: Create organization.
- Actor: Authenticated user.
- Preconditions: Authenticated identity.
- Trigger: Submit organization creation.
- Steps: Validate fields and uniqueness; create organization; add creator as Owner; make organization available for selection.
- Data passed: Name; unique slug; team size → Organization and Owner membership.
- Module boundaries: Organization context scopes M1 GitHub installation and all projects.
- UI: Create organization form; success makes the organization available.
- Backend: Persist organization with owner_id and role membership consistently (atomicity is DERIVED requirement for coherent ownership).
- State changes: Creator becomes organization Owner; new users do this during first-time setup; no additional enum/transition asserted.
- Alternatives: Existing users create another organization through organization menu.
- Failure/recovery: Duplicate slug; invalid fields once limits decided; persistence failure; exact recovery contract: Slug normalization and reserved names, team-size meaning/limits and ownership consistency transaction details..
- Evidence: Updated specification §9.3, §11; PDF pp. 17, 20.

## FLOW-M5-007 — Select organizations and isolate resources

- Objective: Select organizations and isolate resources.
- Actor: Authenticated organization member.
- Preconditions: Membership in the selected organization.
- Trigger: List or switch organizations; request resource.
- Steps: List organizations available to identity; select context; load organization projects; check membership for every resource request.
- Data passed: Current identity; organization/project/resource identifiers → Authorized organization context.
- Module boundaries: All module APIs consume verified organization/project scope.
- UI: Organization switcher and project list must reflect selected context.
- Backend: Apply membership and organization/project isolation to all resource operations; selected UI context alone is not authority.
- State changes: A user may belong to several organizations; each organization sees only its own data; no additional enum/transition asserted.
- Alternatives: A user switches to another organization they belong to.
- Failure/recovery: Unknown organization; removed membership; cross-organization resource ID; exact recovery contract: Org Owner/Admin visibility relative to project membership, selection persistence and behavior after access removal..
- Evidence: Updated specification §2, §9.3; PDF pp. 2, 17.

## FLOW-M5-008 — Manage organization details and integration shell

- Objective: Manage organization details and integration shell.
- Actor: Org Owner or Admin.
- Preconditions: User belongs to organization with management role.
- Trigger: Save organization details; open integrations.
- Steps: Load settings and integration shell; edit organization details; authorize save; invoke embedded M1 card for GitHub actions.
- Data passed: Supported organization details; integration context → Updated organization; integration surface.
- Module boundaries: M1 receives verified organization context; M5 must not store a separate GitHub connection.
- UI: Organization details form and GitHub integration card surface.
- Backend: Persist owned details; delegate connection installation/metadata to M1.
- State changes: M5 owns Integrations page; M1 owns GitHub card and actual GitHub connection; no additional enum/transition asserted.
- Alternatives: Repo permissions and reconnect are handled by M1 instead of duplicated in M5.
- Failure/recovery: Unauthorized mutation; conflicting slug if edited; M1 connection failure; exact recovery contract: Exact editable fields, transfer/delete organization behavior and integration availability/error presentation..
- Evidence: Updated specification §3, §9.3; PDF pp. 3, 17.

## FLOW-M5-009 — Create project through five-step setup

- Objective: Create project through five-step setup.
- Actor: Org Owner or Admin.
- Preconditions: Authorized organization; GitHub repository access when selected.
- Trigger: Review and create.
- Steps: Capture details; choose repository via M1; configure pipeline via M1; invite members; review; persist project; land on dashboard; request first run on latest main commit, recorded Manual by creator.
- Data passed: Details: name, description, Hardhat; M1 repository; M1 pipeline configuration; invitees with PM/Developer roles → Project dashboard; initial M1 run; invitation records.
- Module boundaries: M1 owns repository and pipeline steps/first run; M5 owns wizard, memberships and project.
- UI: Five-step wizard; branch selection belongs only to manual run, not repository step.
- Backend: Coordinate project persistence and M1 repository/config association and initial-run handoff.
- State changes: Steps are Details → Repository → Pipeline → Invite members → Review; no repository branch picker; first run starts after creation; no additional enum/transition asserted.
- Alternatives: GitHub not connected: M1 Install GitHub App flow; existing connection permits repository selection.
- Failure/recovery: Unauthorized creator; no repository access; invalid settings; project save or first-run enqueue failure; exact recovery contract: Creator project-role assignment; §5.1 Developer wording; transaction/compensation for failed first-run enqueue; default branch other than main..
- Evidence: Updated specification §4, §5.1, §5.2, §5.3, §9.4, §11; PDF pp. 4, 5, 6, 17, 20.

## FLOW-M5-010 — Manage project settings and governance controls

- Objective: Manage project settings and governance controls.
- Actor: PM; Org Owner/Admin according to §3 matrix.
- Preconditions: Authorized access to project.
- Trigger: Save settings.
- Steps: Load current settings; present editable fields; authorize change; persist project values; M4 consumes governance settings.
- Data passed: Project details; run-approver list; self-approval option (PM only, off by default); membership management handed to M5.5 → Updated project and governance configuration. (Updated Dec 2026 — RC-01, E-0124; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
- Module boundaries: M4 applies the self-approval option and the run-approver list (one decision per run); M1 owns environment/wallet settings. (Updated Dec 2026 — RC-01/RC-03, E-0384; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
- UI: Project Settings › Governance shows the run-approver list and the self-approval option to the PM; one decision per run in MVP. (Updated Dec 2026 — RC-01, E-0125; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
- Backend: Persist project settings as owner of projects; supply current governance values to M4.
- State changes: Project settings include General, Integrations, Governance and Danger zone; no custom per-person permissions except the run-approver list; Archive/Restore adds an archived project state (BR-023). (Updated Dec 2026 — RC-02/OD-01, E-0126; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
- Alternatives: Integrations page delegates module-specific GitHub behavior to M1.
- Failure/recovery: Unauthorized save; invalid approval count once limits defined; concurrent changes behavior undefined; exact recovery contract: Approval-count default/range, effect on existing pending/approved runs, settings authority conflict, exact integration operations..
- Evidence: Updated specification §3, §9.4, §11, §12; PDF pp. 3, 4, 17, 20, 22, 23.

## FLOW-M5-011 — Delete project with confirmation

- Objective: Delete project with confirmation.
- Actor: Project settings administrator; precise deletion actor unresolved.
- Preconditions: Authorized project context.
- Trigger: Confirm project deletion.
- Steps: Open Danger zone; request deletion; show confirmation; authorize confirmed operation; record project deleted audit; execute agreed deletion policy.
- Data passed: Target project; confirmation data format unspecified → Project deletion result and audit record.
- Module boundaries: All modules reference project and historical evidence; no foreign-key cascade has been approved.
- UI: Danger zone and confirmation popup required; safe cancellation.
- Backend: Enforce authorization and confirmed intent; preserve evidence according to an unresolved deletion model.
- State changes: Deleting a project is in scope; runs never edited/deleted (§5.4), so cascade/retention behavior cannot be guessed; no additional enum/transition asserted.
- Alternatives: User declines confirmation: no deletion (DERIVED from confirmation requirement).
- Failure/recovery: Unauthorized delete; deletion conflicts with immutable evidence; worker/deployment in progress; exact recovery contract: Soft versus hard delete, retained evidence access, running-job handling, exact authorized roles and confirmation contract..
- Evidence: Updated specification §3, §9.4, §10.3; PDF pp. 3, 17, 19.

## FLOW-M5-012 — Fixed roles and shared backend authorization

- Objective: Fixed roles and shared backend authorization.
- Actor: All authenticated users; calling modules.
- Preconditions: Authenticated identity and target context.
- Trigger: Protected read or mutation.
- Steps: Resolve organization membership; resolve project role when required; evaluate fixed operation permission; allow or refuse; calling module executes domain action.
- Data passed: User; organization/project; required operation → Allow/refuse result; authoritative context.
- Module boundaries: M1 run/config; M2 deploy; M3 monitoring/alerts; M4 governance; M5 administration all call shared check.
- UI: Hide/disable policy itself unspecified; visible controls never replace backend checks.
- Backend: Provide one reusable role/membership capability consumed by every module; domain-specific conditions remain module-owned.
- State changes: Org Owner/Admin are not automatically PMs; solo user is org Owner plus project PM; backend authoritative; no additional enum/transition asserted.
- Alternatives: One user can hold different project roles and multiple organization memberships.
- Failure/recovery: Unknown resource; wrong organization; missing project membership/role; revoked access; exact recovery contract: Org Owner/Admin matrix-versus-prose boundaries; inherited org Member read wording; authorization interface payload; access-revocation caching..
- Evidence: Updated specification §3, §9.3, §9.4, §10.2, §11; PDF pp. 3, 4, 17, 19, 20.

## FLOW-M5-013 — Invite and accept memberships

- Objective: Invite and accept memberships.
- Actor: Inviter with member-management permission; invited email holder.
- Preconditions: Inviter authorized; invitation identifies one email and role.
- Trigger: Send invitation; accept invitation.
- Steps: Authorize inviter; record invitation; display pending item; invitee authenticates; validate invitation; accept; create applicable membership.
- Data passed: Organization/project; email; exactly one applicable role → Accepted membership or pending invitation.
- Module boundaries: M5 memberships become input to all modules only after acceptance.
- UI: Pending invitations in Team Info; accept flow; delivery channel unspecified.
- Backend: Bind invitation to email/role and gate membership grant on valid acceptance.
- State changes: Pending invitations are listed in Team Info; invitation expiry is a baseline field but expiry duration is unspecified; no additional enum/transition asserted.
- Alternatives: New invitee creates account first; existing user signs in.
- Failure/recovery: Unauthorized inviter; wrong email identity; expired/duplicate invitation semantics unresolved; exact recovery contract: Invitation channel, token/expiry policy, account-email matching normalization, resend/revoke/decline/duplicate behavior..
- Evidence: Updated specification §9.5, §11; PDF pp. 17, 20.

## FLOW-M5-014 — Manage members and fixed role assignments

- Objective: Manage members and fixed role assignments.
- Actor: Org Owner/Admin; project PM for project members.
- Preconditions: Authorized membership administration.
- Trigger: Invite or change role.
- Steps: Load members in correct context; authorize operation; select applicable fixed role; persist assignment; record role changed.
- Data passed: Member identity; organization/project; applicable fixed role → Updated membership roles.
- Module boundaries: M4 approval identity and M2/M3 capabilities consume current role.
- UI: Organization people and project team views; supported remove action not fully defined by final specification.
- Backend: Validate context and role assignment server-side and notify other module authorization reads.
- State changes: Role assignment per project; org management does not imply PM; no additional enum/transition asserted.
- Alternatives: Project roles differ between projects; pending invitations remain separate.
- Failure/recovery: Unauthorized role change; invalid role; last-owner/ownership-transfer behavior unspecified; exact recovery contract: Owner transfer/removal, member removal semantics, role changes during active work, email changes and pending invitations..
- Evidence: Updated specification §3, §9.3, §9.4, §10.3, §11; PDF pp. 3, 17, 19, 20.

## FLOW-M5-015 — Aggregate authorized project dashboard

- Objective: Aggregate authorized project dashboard.
- Actor: User authorized to view selected project.
- Preconditions: Selected accessible project.
- Trigger: Load/refresh dashboard.
- Steps: Retrieve project repository/framework/branch; M1 run/build data; M4 scan/approval data; M2 latest deployment/release; recent activity; present summary.
- Data passed: Selected project and current identity → Authorized dashboard view.
- Module boundaries: M1 runs, M2 deployment/Registry, M4 scans/approval, M5 activity; M3 health where report/latest release exposes it.
- UI: Repository/framework/branch, latest release, build/scan/approval/deploy status, pending reviews, recent runs with status/duration/date, latest deployment, activity.
- Backend: Compose read models from module sources while preserving access rules.
- State changes: Summary sources remain with owner modules; no independent release lifecycle; no additional enum/transition asserted.
- Alternatives: New project may have no release/deployment; exact empty states undefined.
- Failure/recovery: Unauthorized project; one or more source modules unavailable; stale data; exact recovery contract: Refresh/live cadence, latest release definition, partial-source errors, empty states and dashboard metric aggregation..
- Evidence: Updated specification §9.6, §10.2; PDF pp. 17, 18, 19.

## FLOW-M5-016 — Route module events to in-app notifications

- Objective: Route module events to in-app notifications.
- Actor: Modules1–4 event producers; M5 notification worker.
- Preconditions: Source event and resource context available.
- Trigger: Specified event is published.
- Steps: Receive source event; determine recipients; schedule/process background notification job; persist recipient-specific notification and resource link.
- Data passed: Event type; resource/project; actor/author/deployer as applicable; rule recipients as applicable → In-app notifications.
- Module boundaries: All modules publish; M1 queue delivers; M5 owns recipients/read state.
- UI: Bell unread indicator and inbox consume records; producer does not own inbox.
- Backend: Implement event ingestion/routing/storage using shared queue; exact idempotency keys unresolved.
- State changes: M5 decides recipients; stores per-recipient read/unread state; email later; notification jobs use M1 PostgreSQL queue; no additional enum/transition asserted.
- Alternatives: Rule defines named members; otherwise alert defaults PMs and Developers.
- Failure/recovery: Malformed event; missing/removed recipient; inaccessible/deleted resource; worker crash; exact recovery contract: Exact payloads, producer trust, duplicate suppression and recipient deduplication policy, retry/dead-letter behavior, resource access on delivery versus click..
- Evidence: Updated specification §5.7, §9.7, §10.2, §10.4, §11; PDF pp. 8, 18, 19, 20.

## FLOW-M5-017 — Notification bell, popup and inbox

- Objective: Notification bell, popup and inbox.
- Actor: Authenticated notification recipient.
- Preconditions: Recipient identity.
- Trigger: Open latest items; filter All/Unread; Mark all read; open related page.
- Steps: Load unread count/latest items; open popup or inbox; select All/Unread; mark all read; follow item link after resource authorization.
- Data passed: Recipient notifications; selected item/filter → Inbox view; updated read_at.
- Module boundaries: Deep links target M1/M2/M3/M4/M5 resources governed by shared authorization.
- UI: Bell with unread dot/count, popup latest items, All/Unread inbox, Mark all read and resource links.
- Backend: Query only recipient notifications; update own read state; do not bypass resource authorization on deep link.
- State changes: Unread dot/count, latest-items popup and full inbox are required; each notification links to related page; no additional enum/transition asserted.
- Alternatives: No notifications or no unread items; exact empty presentation unspecified.
- Failure/recovery: Notification fetch failure; invalid/deleted target; unauthorized read-state mutation; exact recovery contract: When opening a single item marks read, bulk scope, count consistency, pagination, ordering, empty/error/loading states..
- Evidence: Updated specification §9.7, §11; PDF pp. 18, 20.

## FLOW-M5-018 — Record shared cross-module audit events

- Objective: Record shared cross-module audit events.
- Actor: Every module via shared internal function.
- Preconditions: An audited domain action occurs or unauthorized approval is refused.
- Trigger: Module calls audit function.
- Steps: Caller supplies attributable action/context; M5 validates agreed contract; write shared audit_events record; expose to permitted explorer/report.
- Data passed: Actor, action, resource, project, details → Shared attributable evidence.
- Module boundaries: M1 integration/config/manual/cancel/env/key; M2 request/submit/confirm/fail; M3 watcher/rules/alert ack/resolve; M4 policy/approval/risk/self; M5 invited/role/project create-delete.
- UI: Audit explorer and release evidence consume records; no separate module log UI needed.
- Backend: Own single audit storage and shared write API; retain actor/resource/project/details attribution.
- State changes: One shared table and function; no module-specific audit tables; no additional enum/transition asserted.
- Alternatives: System/worker action actor representation unresolved; unauthorized approvals specifically recorded.
- Failure/recovery: Audit write failure; absent actor or project; transaction coupling unspecified; exact recovery contract: System actor model, audit immutability/retention, append privileges, failure coupling to domain mutation, payload details and redaction..
- Evidence: Updated specification §8.5, §9.8, §10.2, §10.3, §11; PDF pp. 16, 18, 19, 20.

## FLOW-M5-019 — Search audit trail and follow evidence

- Objective: Search audit trail and follow evidence.
- Actor: Org Owner/Admin; project PM.
- Preconditions: Authorized audit scope.
- Trigger: Search/filter; select resource.
- Steps: Authorize audit read; apply actor/event/project/date filters and search; show records; follow resource link with resource authorization.
- Data passed: Search; actor/event/project/date filters → Filtered audit view.
- Module boundaries: Resources from all modules and release report may be targets.
- UI: Searchable/filterable table and resource links; columns beyond baseline event fields undefined.
- Backend: Query authorized audit evidence and resolve links without permitting unauthorized resource access.
- State changes: Audit links must preserve resource permissions; no additional enum/transition asserted.
- Alternatives: No matching entries; inaccessible historical resource after deletion.
- Failure/recovery: Unauthorized reader; invalid date semantics; query failure; missing resource; exact recovery contract: Organization vs project audit scope, date timezone/bounds, search matching, sorting/pagination/export and historical-resource links..
- Evidence: Updated specification §3, §9.8; PDF pp. 3, 18.

## FLOW-M5-020 — Compose and export release evidence report

- Objective: Compose and export release evidence report.
- Actor: User authorized to release evidence; exact report role not separately listed.
- Preconditions: A release and traceable records exist.
- Trigger: Open report; export.
- Steps: Resolve release identity; collect M1 build/tests/artifacts; M4 scan/policy/approval; M2 transaction/Registry; M3 operational health; render evidence links; export.
- Data passed: Release/deployment/Registry context → Linked report and exported representation.
- Module boundaries: M1+M2+M3+M4 evidence; M5 report owner; monitoring health means watcher operation, not contract security.
- UI: Evidence report plus Export; links from audit/deployment/contract required.
- Backend: Compose authorized read model from module-owned records; export format unspecified.
- State changes: One report per release; links connect commit→build→tests→scan→policy→approval→transaction→Registry→monitoring health; no additional enum/transition asserted.
- Alternatives: Every deployment requires an approved Pipeline Run regardless of target. After Registry registration, watcher start is asynchronous when the environment's watcher setting is on (default on; C-04); show the six M3 watcher states (Starting, Active, Lagging, Paused, Disconnected, Error) separately from deployment and Registry status. (Updated Dec 2026 — RC-11/RC-12, E-0385; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
- Failure/recovery: Missing evidence; inaccessible source; ambiguous release identity; export failure; exact recovery contract: Release identifier/schema, version assignment, report permission, export format, snapshot vs live health, missing/inaccessible evidence display..
- Evidence: Updated specification §6.5, §9.9, §10.2; PDF pp. 9, 18, 19.



Current agreed decisions in [confirmed shared invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern this document: every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced. (Updated Dec 2026 — RC-01/RC-04/RC-11, E-0028; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
