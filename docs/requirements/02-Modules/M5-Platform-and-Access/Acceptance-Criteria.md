# M5 acceptance and verification

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. No implementation code was inspected. Figma is design evidence only.

Criteria below are derived test assertions of the feature specifications, not proof that code already passes. An assertion explicitly marked PROPOSED requires agreement.

## M5.1.F01 — Public product pages

- All four specified public pages are available; account entry actions reach the appropriate account capability.

Unauthorized, missing-resource and persistence-failure cases: Content-fetch and navigation failures not defined.

Cross-module verification: Account actions hand off to M5.2.

Audit / notification verification: None specified; None specified.

## M5.2.F01 — Create account

- Duplicate email is refused.
- Passwords below eight characters or lacking a number or symbol are refused.
- Stored credential is hashed; terms acceptance is represented.
- An invitation still grants no access until accepted.

Unauthorized, missing-resource and persistence-failure cases: Duplicate email; insufficient password; missing acceptance; storage failure.

Cross-module verification: Invitation acceptance is a distinct subsequent operation; organization setup follows for new users.

Audit / notification verification: Account-created audit event is not listed in §10.3; do not silently require it; No account verification or welcome event specified.

## M5.2.F02 — Sign in

- Correct credentials authenticate.
- Wrong credentials show an error.
- Authentication alone does not expose organizations the user has not joined.

Unauthorized, missing-resource and persistence-failure cases: Wrong credentials; account lookup/storage/authentication mechanism failure.

Cross-module verification: All modules consume the resulting identity through shared authorization.

Audit / notification verification: Sign-in audit event is not explicitly required; None specified.

## M5.2.F03 — Recover password

- A valid unexpired token supports reset.
- The same token cannot be used twice.
- Expired tokens do not authorize password replacement.
- Stored token is represented by token_hash in the baseline model.

Unauthorized, missing-resource and persistence-failure cases: Email delivery failure; expired token; replay; storage failure.

Cross-module verification: External reset email transport is needed independently of optional later notification email.

Audit / notification verification: No reset audit event explicitly listed; Reset link is sent by email; delivery provider is unresolved.

## M5.2.F04 — Profile, own account settings and sign out

- Users can view/edit their own supported details.
- An edit targeting another account is refused.
- Sign out ends authenticated access.

Unauthorized, missing-resource and persistence-failure cases: Unauthorized account edit; invalid data once validation is agreed; persistence failure.

Cross-module verification: Other modules obtain updated identity via M5; no domain ownership transfer.

Audit / notification verification: No profile-edit or sign-out audit event explicitly listed; None specified.

## M5.3.F01 — Create organization

- A successful creation records the creator as Owner.
- Duplicate slugs are refused.
- Existing users can create another organization.

Unauthorized, missing-resource and persistence-failure cases: Duplicate slug; invalid fields once limits decided; persistence failure.

Cross-module verification: Organization context scopes M1 GitHub installation and all projects.

Audit / notification verification: Organization-created audit is not explicitly in §10.3; None specified.

## M5.3.F02 — Select organizations and isolate resources

- Switching organizations shows that organization’s accessible projects.
- A resource from an unrelated organization is rejected even if its identifier is known.
- Removing membership prevents subsequent authorized resource access.

Unauthorized, missing-resource and persistence-failure cases: Unknown organization; removed membership; cross-organization resource ID.

Cross-module verification: All module APIs consume verified organization/project scope.

Audit / notification verification: No switch event explicitly listed; Notification deep links must also be authorized.

## M5.3.F03 — Manage organization details and integration shell

- Organization Owner/Admin can update details.
- Member cannot update settings.
- GitHub connection remains M1-owned within the M5 integration page.

Unauthorized, missing-resource and persistence-failure cases: Unauthorized mutation; conflicting slug if edited; M1 connection failure.

Cross-module verification: M1 receives verified organization context; M5 must not store a separate GitHub connection.

Audit / notification verification: M1 writes GitHub connected/disconnected events through M5; organization-detail event not explicitly listed; None specified.

## M5.4.F01 — Create project through five-step setup

- Only authorized organization creators can create projects.
- Wizard follows the specified five steps.
- Successful creation lands on project dashboard and starts first run.
- Invitees have no project access until acceptance.

Unauthorized, missing-resource and persistence-failure cases: Unauthorized creator; no repository access; invalid settings; project save or first-run enqueue failure.

Cross-module verification: M1 owns repository and pipeline steps/first run; M5 owns wizard, memberships and project.

Audit / notification verification: Project created; member invited (§10.3); Initial-run failure follows M1 failure notification; no invitation channel specified.

## M5.4.F02 — Manage project settings and governance controls

- Self-approval is prohibited; no project setting can enable it.
- Configured required approvals are supplied to M4.
- Backend rejects unauthorized setting changes.

Unauthorized, missing-resource and persistence-failure cases: Unauthorized save; invalid approval count once limits defined; concurrent changes behavior undefined.

Cross-module verification: M4 rejects approval by the run initiator and enforces required approvals; M1 owns environment/wallet settings.

Audit / notification verification: Role changes separate; policy changed is M4; project-settings-change event unspecified; No settings notification specified.

## M5.4.F03 — Delete project with confirmation

- A project is not deleted without confirmation.
- Authorized deletion produces project deleted audit.
- Immutable run/history requirements are reconciled before physical cascade is implemented.

Unauthorized, missing-resource and persistence-failure cases: Unauthorized delete; deletion conflicts with immutable evidence; worker/deployment in progress.

Cross-module verification: All modules reference project and historical evidence; no foreign-key cascade has been approved.

Audit / notification verification: Project deleted required (§10.3); No deletion notification specified.

## M5.5.F01 — Fixed roles and shared backend authorization

- Custom roles and per-person permissions are not accepted.
- Developer cannot approve runs (unless on the project's run-approver list), acknowledge findings or read audit trail under §3. (Updated Dec 2026 — RC-02, E-0382; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
- Project PM can approve only if they did not initiate the run; a different authorized PM must approve.
- Forged UI role state cannot authorize protected backend operations.

Unauthorized, missing-resource and persistence-failure cases: Unknown resource; wrong organization; missing project membership/role; revoked access.

Cross-module verification: M1 run/config; M2 deploy; M3 monitoring/alerts; M4 governance; M5 administration all call shared check.

Audit / notification verification: Role changed required; unauthorized approvals specifically refused/recorded by M4; Recipient routing rechecks authorized members (DERIVED from isolation and authorized dashboard requirements; implementation detail unresolved).

## M5.5.F02 — Invite and accept memberships

- Pending invitations confer no access.
- Existing user accepts after sign-in; new user creates account first.
- Accepted membership uses invitation role.
- Team Info lists pending invitations.

Unauthorized, missing-resource and persistence-failure cases: Unauthorized inviter; wrong email identity; expired/duplicate invitation semantics unresolved.

Cross-module verification: M5 memberships become input to all modules only after acceptance.

Audit / notification verification: Member invited; subsequent role changed if separate action; Invitation delivery required by workflow implication but email/channel explicitly unresolved; not a §10.4 notification event.

## M5.5.F03 — Manage members and fixed role assignments

- Organization and project role vocabularies remain separate.
- Project role change affects correct project only.
- Authorized change records role changed audit event.

Unauthorized, missing-resource and persistence-failure cases: Unauthorized role change; invalid role; last-owner/ownership-transfer behavior unspecified.

Cross-module verification: M4 approval identity and M2/M3 capabilities consume current role.

Audit / notification verification: Role changed; member invited when applicable; No role-change notification specified.

## M5.6.F01 — Aggregate authorized project dashboard

- All specified dashboard fields are sourced from appropriate owners.
- No inaccessible project data appears.
- Build/scan/approval/deployment remain separate statuses.

Unauthorized, missing-resource and persistence-failure cases: Unauthorized project; one or more source modules unavailable; stale data.

Cross-module verification: M1 runs, M2 deployment/Registry, M4 scans/approval, M5 activity; M3 health where report/latest release exposes it.

Audit / notification verification: Recent activity can consume audit but dashboard viewing not listed audit event; Dashboard does not generate a new notification event.

## M5.7.F01 — Route module events to in-app notifications

- Each six event categories reaches specified recipients.
- PROPOSED: A deployment actor who is also PM receives one notification for one event; distinct-recipient policy needs agreement.
- Alert default recipients are PMs/Developers.
- Failure retries use shared queue; recipient isolation is preserved.

Unauthorized, missing-resource and persistence-failure cases: Malformed event; missing/removed recipient; inaccessible/deleted resource; worker crash.

Cross-module verification: All modules publish; M1 queue delivers; M5 owns recipients/read state.

Audit / notification verification: Notification delivery audit not listed; Run failed→pusher/starter; low balance→PMs; waiting approval→PMs; approved/rejected→author; deployment confirmed/failed→deployer+PMs; alert→rule members/default PMs+Developers.

## M5.7.F02 — Notification bell, popup and inbox

- Recipient sees only their own inbox records.
- Mark all read changes own unread state.
- Unread filter reflects updated state.
- Notification link cannot expose an unauthorized resource.

Unauthorized, missing-resource and persistence-failure cases: Notification fetch failure; invalid/deleted target; unauthorized read-state mutation.

Cross-module verification: Deep links target M1/M2/M3/M4/M5 resources governed by shared authorization.

Audit / notification verification: No read/view notification audit explicitly listed; Consumes delivery records; creates no extra domain notification.

## M5.8.F01 — Record shared cross-module audit events

- All listed event categories use the same audit storage.
- Actor/action/resource/project/details are passed through shared function.
- Unauthorized approval is recorded.
- No module keeps a competing audit table.

Unauthorized, missing-resource and persistence-failure cases: Audit write failure; absent actor or project; transaction coupling unspecified.

Cross-module verification: M1 integration/config/manual/cancel/env/key; M2 request/submit/confirm/fail; M3 watcher/rules/alert ack/resolve; M4 policy/approval/risk/self; M5 invited/role/project create-delete.

Audit / notification verification: Exact events are in §10.3; M4 also records unauthorized approvals under §8.5; No audit-generated notification specified.

## M5.8.F02 — Search audit trail and follow evidence

- Developer cannot read audit by directly calling backend.
- Authorized filters restrict displayed records.
- Resource links do not grant permissions beyond target checks.

Unauthorized, missing-resource and persistence-failure cases: Unauthorized reader; invalid date semantics; query failure; missing resource.

Cross-module verification: Resources from all modules and release report may be targets.

Audit / notification verification: Viewing audit itself not explicitly audited; None specified.

## M5.9.F01 — Compose and export release evidence report

- Each specified lifecycle step links to its actual evidence.
- Report reachable from audit trail, deployment and contract page.
- Export is available.
- Approval Not needed and absent watcher are not fabricated as approvals or healthy contract results.

Unauthorized, missing-resource and persistence-failure cases: Missing evidence; inaccessible source; ambiguous release identity; export failure.

Cross-module verification: M1+M2+M3+M4 evidence; M5 report owner; monitoring health means watcher operation, not contract security.

Audit / notification verification: Report read/export audit not listed; None specified.



Current agreed decisions in [confirmed shared invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern this document: every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced. (Updated Dec 2026 — RC-01/RC-04/RC-11, E-0026; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))


## December 2026 additions (OD-01, OD-02)

- **AC-M5.4.F03-A1**: PM, Org Owner or Org Admin can archive a project; others are denied (FR-M5-090).
- **AC-M5.4.F03-A2**: Archive is refused while any deployment attempt is Pending or Unknown.
- **AC-M5.4.F03-A3**: After archive, watchers show Paused ("Project archived"), alert rules don't evaluate, pushes start no runs, and no deployment can start; existing alerts keep their state.
- **AC-M5.4.F03-A4**: Restore resumes watchers from their checkpoints and re-enables alert rules (FR-M5-091).
- **AC-M5.3.F03-A1**: Only the Owner can transfer ownership or delete the organization; after transfer the previous Owner is an Admin (FR-M5-092).
- **AC-M5.5.F03-A1**: An Admin can't remove the Owner; the only PM of a project can't be removed until another PM is assigned; removed members' records remain (FR-M5-093).
