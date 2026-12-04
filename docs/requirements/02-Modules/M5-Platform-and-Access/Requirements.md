# M5 requirements ledger

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. No implementation code was inspected. Figma is design evidence only.

The machine-readable ledger is integrated into the system traceability output. These rows are source obligations; Figma presence is a separate coverage question.

| ID | Feature | Requirement | Source |
|---|---|---|---|
| FR-M5-001 | M5.1.F01 | Public product pages: Public page set is Homepage, Workflow, Security and Documentation; account actions Get Started and Sign in | §9.1; pp.17 |
| FR-M5-002 | M5.2.F01 | Create account: Plaintext password is not the stored identity credential | §9.2; 11; pp.17; 20 |
| FR-M5-003 | M5.2.F02 | Sign in: Wrong credentials show an error; authentication does not expand membership | §9.2; 11; pp.17; 20 |
| FR-M5-004 | M5.2.F03 | Recover password: Reset email is current required behavior, despite general notification email being later scope | §9.2; 11; pp.17; 20 |
| FR-M5-005 | M5.2.F04 | Profile, own account settings and sign out: A user can view and edit own details and sign out | §9.2; pp.17 |
| FR-M5-006 | M5.3.F01 | Create organization: Creator becomes organization Owner; new users do this during first-time setup | §9.3; 11; pp.17; 20 |
| FR-M5-007 | M5.3.F02 | Select organizations and isolate resources: A user may belong to several organizations; each organization sees only its own data | §2; 9.3; pp.2; 17 |
| FR-M5-008 | M5.3.F03 | Manage organization details and integration shell: M5 owns Integrations page; M1 owns GitHub card and actual GitHub connection | §3; 9.3; pp.3; 17 |
| FR-M5-009 | M5.4.F01 | Create project through five-step setup: Steps are Details → Repository → Pipeline → Invite members → Review; no repository branch picker; first run starts after creation | §4; 5.1; 5.2; 5.3; 9.4; 11; pp.4; 5; 6; 17; 20 |
| FR-M5-010 | M5.4.F02 | Manage project settings and governance controls: Project settings include General, Integrations, Governance and Danger zone (Archive and Delete); no custom per-person permissions except the PM-managed run-approver list (Updated Dec 2026 — RC-02/CF-02/OD-01, E-0118; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | §3; 9.4; 11; 12; pp.3; 4; 17; 20; 22; 23 |
| FR-M5-011 | M5.4.F03 | Delete project with confirmation: Deleting a project is in scope; runs never edited/deleted (§5.4), so cascade/retention behavior cannot be guessed | §3; 9.4; 10.3; pp.3; 17; 19 |
| FR-M5-012 | M5.5.F01 | Fixed roles and shared backend authorization: Org Owner/Admin are not automatically PMs; solo user is org Owner plus project PM; backend authoritative | §3; 9.3; 9.4; 10.2; 11; pp.3; 4; 17; 19; 20 |
| FR-M5-013 | M5.5.F02 | Invite and accept memberships: Pending invitations are listed in Team Info; invitation expiry is a baseline field but expiry duration is unspecified | §9.5; 11; pp.17; 20 |
| FR-M5-014 | M5.5.F03 | Manage members and fixed role assignments: Role assignment per project; org management does not imply PM | §3; 9.3; 9.4; 10.3; 11; pp.3; 17; 19; 20 |
| FR-M5-015 | M5.6.F01 | Aggregate authorized project dashboard: Summary sources remain with owner modules; no independent release lifecycle | §9.6; 10.2; pp.17; 18; 19 |
| FR-M5-016 | M5.7.F01 | Route module events to in-app notifications: M5 decides recipients; stores per-recipient read/unread state; email later; notification jobs use M1 PostgreSQL queue | §5.7; 9.7; 10.2; 10.4; 11; pp.8; 18; 19; 20 |
| FR-M5-017 | M5.7.F02 | Notification bell, popup and inbox: Unread dot/count, latest-items popup and full inbox are required; each notification links to related page | §9.7; 11; pp.18; 20 |
| FR-M5-018 | M5.8.F01 | Record shared cross-module audit events: One shared table and function; no module-specific audit tables | §8.5; 9.8; 10.2; 10.3; 11; pp.16; 18; 19; 20 |
| FR-M5-019 | M5.8.F02 | Search audit trail and follow evidence: Audit links must preserve resource permissions | §3; 9.8; pp.3; 18 |
| FR-M5-020 | M5.9.F01 | Compose and export release evidence report: One report per release; links connect commit→build→tests→scan→policy→approval→transaction→Registry→monitoring health | §6.5; 9.9; 10.2; pp.9; 18; 19 |
| FR-M5-021 | M5.1.F01 | Provide Homepage, Workflow, Security and Documentation pages. | §9.1; pp.17 |
| FR-M5-022 | M5.1.F01 | Provide Get Started and Sign in account entry actions. | §9.1; pp.17 |
| FR-M5-023 | M5.2.F01 | Capture full name, unique email, password and terms/privacy acceptance. | §9.2; 11; pp.17; 20 |
| FR-M5-024 | M5.2.F01 | Require a password of at least eight characters containing a number and a symbol. | §9.2; 11; pp.17; 20 |
| FR-M5-025 | M5.2.F01 | Hash the password before saving it. | §9.2; 11; pp.17; 20 |
| FR-M5-026 | M5.2.F02 | Compare sign-in credentials against the stored password hash. | §9.2; 11; pp.17; 20 |
| FR-M5-027 | M5.2.F02 | Show an error for wrong sign-in credentials. | §9.2; 11; pp.17; 20 |
| FR-M5-028 | M5.2.F03 | Send a reset link containing a secure, time-limited token to the entered email. | §9.2; 11; pp.17; 20 |
| FR-M5-029 | M5.2.F03 | Allow setting a new password through the valid reset link. | §9.2; 11; pp.17; 20 |
| FR-M5-030 | M5.2.F03 | Invalidate the reset token after it is used. | §9.2; 11; pp.17; 20 |
| FR-M5-031 | M5.2.F04 | Allow users to view and edit their own account details. | §9.2; pp.17 |
| FR-M5-032 | M5.2.F04 | Provide sign out. | §9.2; pp.17 |
| FR-M5-033 | M5.3.F01 | Create organization from name, unique slug and team size. | §9.3; 11; pp.17; 20 |
| FR-M5-034 | M5.3.F01 | Make the organization creator its Owner. | §9.3; 11; pp.17; 20 |
| FR-M5-035 | M5.3.F01 | Support organization creation during first-time setup and through organization menu. | §9.3; 11; pp.17; 20 |
| FR-M5-036 | M5.3.F02 | Allow one user to belong to several organizations and switch between them. | §2; 9.3; pp.2; 17 |
| FR-M5-037 | M5.3.F02 | Restrict resource visibility to organizations the user belongs to. | §2; 9.3; pp.2; 17 |
| FR-M5-038 | M5.3.F03 | Permit organization Owner/Admin to update organization details. | §3; 9.3; pp.3; 17 |
| FR-M5-039 | M5.3.F03 | Keep Integrations page under M5 and GitHub card under M1. | §3; 9.3; pp.3; 17 |
| FR-M5-040 | M5.4.F01 | Permit project creation by organization Owner or Admin. | §4; 5.1; 5.2; 5.3; 9.4; 11; pp.4; 5; 6; 17; 20 |
| FR-M5-041 | M5.4.F01 | Use Details, Repository, Pipeline, Invite members, Review steps. | §4; 5.1; 5.2; 5.3; 9.4; 11; pp.4; 5; 6; 17; 20 |
| FR-M5-042 | M5.4.F01 | Capture name, description and Hardhat framework in project details. | §4; 5.1; 5.2; 5.3; 9.4; 11; pp.4; 5; 6; 17; 20 |
| FR-M5-043 | M5.4.F01 | Use M1-owned repository picker and pipeline settings. | §4; 5.1; 5.2; 5.3; 9.4; 11; pp.4; 5; 6; 17; 20 |
| FR-M5-044 | M5.4.F01 | Invite project members with PM or Developer role. | §4; 5.1; 5.2; 5.3; 9.4; 11; pp.4; 5; 6; 17; 20 |
| FR-M5-045 | M5.4.F01 | After project creation open its dashboard and start the first M1 run. | §4; 5.1; 5.2; 5.3; 9.4; 11; pp.4; 5; 6; 17; 20 |
| FR-M5-046 | M5.4.F02 | Provide General, Integrations, Governance and Danger zone project settings. (Updated Dec 2026 — RC-02, E-0119; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | §3; 9.4; 11; 12; pp.3; 4; 17; 20; 22; 23 |
| FR-M5-047 | M5.4.F02 | Expose the project's governance settings to the PM: the run-approver list and the self-approval option (off by default). (Updated Dec 2026 — RC-01, E-0120; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | §3; 9.4; 11; 12; pp.3; 4; 17; 20; 22; 23 |
| FR-M5-048 | M5.4.F02 | Provide the per-project self-approval option to M4; with it off, the run initiator cannot approve their own run. (Updated Dec 2026 — RC-01, E-0121; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | §3; 9.4; 11; 12; pp.3; 4; 17; 20; 22; 23 |
| FR-M5-049 | M5.4.F03 | Require confirmation for project deletion. | §3; 9.4; 10.3; pp.3; 17; 19 |
| FR-M5-050 | M5.4.F03 | Record project deleted in shared audit. | §3; 9.4; 10.3; pp.3; 17; 19 |
| FR-M5-051 | M5.5.F01 | Support only Owner, Admin and Member organization roles. | §3; 9.3; 9.4; 10.2; 11; pp.3; 4; 17; 19; 20 |
| FR-M5-052 | M5.5.F01 | Support only PM and Developer project roles. | §3; 9.3; 9.4; 10.2; 11; pp.3; 4; 17; 19; 20 |
| FR-M5-053 | M5.5.F01 | Roles are fixed (Org Owner/Admin/Member; project PM/Developer). No custom roles and no per-person permission grants, with one exception: the project's run-approver list, edited only by the project PM, lets named Developers approve or reject runs in that project. (Updated Dec 2026 — CF-02, E-0122; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | §3; 9.3; 9.4; 10.2; 11; pp.3; 4; 17; 19; 20 |
| FR-M5-054 | M5.5.F01 | Do not automatically grant PM rights to organization Owner/Admin. | §3; 9.3; 9.4; 10.2; 11; pp.3; 4; 17; 19; 20 |
| FR-M5-055 | M5.5.F01 | Check every permission on the backend. | §3; 9.3; 9.4; 10.2; 11; pp.3; 4; 17; 19; 20 |
| FR-M5-056 | M5.5.F01 | Provide roles and membership checks as shared M5 capability to all modules. | §3; 9.3; 9.4; 10.2; 11; pp.3; 4; 17; 19; 20 |
| FR-M5-057 | M5.5.F02 | Tie each invitation to one email and one role. | §9.5; 11; pp.17; 20 |
| FR-M5-058 | M5.5.F02 | Existing users sign in and accept; new users create an account first. | §9.5; 11; pp.17; 20 |
| FR-M5-059 | M5.5.F02 | Grant access only after invitation acceptance. | §9.5; 11; pp.17; 20 |
| FR-M5-060 | M5.5.F02 | List pending invitations in Team Info. | §9.5; 11; pp.17; 20 |
| FR-M5-061 | M5.5.F03 | Permit Owner/Admin organization member and role management. | §3; 9.3; 9.4; 10.3; 11; pp.3; 17; 19; 20 |
| FR-M5-062 | M5.5.F03 | Permit Owner/Admin/PM project invites and project role assignment per §3 matrix. | §3; 9.3; 9.4; 10.3; 11; pp.3; 17; 19; 20 |
| FR-M5-063 | M5.5.F03 | Record member invited and role changed audit events. | §3; 9.3; 9.4; 10.3; 11; pp.3; 17; 19; 20 |
| FR-M5-064 | M5.6.F01 | Display repository, framework, branch and latest release for selected project. | §9.6; 10.2; pp.17; 18; 19 |
| FR-M5-065 | M5.6.F01 | Display separate build, scan, approval and deploy status. | §9.6; 10.2; pp.17; 18; 19 |
| FR-M5-066 | M5.6.F01 | Display pending reviews, recent runs with status/duration/date, latest deployment and recent activity. | §9.6; 10.2; pp.17; 18; 19 |
| FR-M5-067 | M5.6.F01 | Fetch dashboard data from source modules and show only authorized information. | §9.6; 10.2; pp.17; 18; 19 |
| FR-M5-068 | M5.7.F01 | M5 determines recipients of module notification events. | §5.7; 9.7; 10.2; 10.4; 11; pp.8; 18; 19; 20 |
| FR-M5-069 | M5.7.F01 | Use M1 shared PostgreSQL job queue for background notification work. | §5.7; 9.7; 10.2; 10.4; 11; pp.8; 18; 19; 20 |
| FR-M5-070 | M5.7.F01 | Notify pusher/starter when a run fails. | §5.7; 9.7; 10.2; 10.4; 11; pp.8; 18; 19; 20 |
| FR-M5-071 | M5.7.F01 | Notify project PMs of low deployer balance and runs waiting for approval. | §5.7; 9.7; 10.2; 10.4; 11; pp.8; 18; 19; 20 |
| FR-M5-072 | M5.7.F01 | Notify run author of approval/rejection. | §5.7; 9.7; 10.2; 10.4; 11; pp.8; 18; 19; 20 |
| FR-M5-073 | M5.7.F01 | Notify deployer plus PMs of confirmed/failed deployment. | §5.7; 9.7; 10.2; 10.4; 11; pp.8; 18; 19; 20 |
| FR-M5-074 | M5.7.F01 | Notify rule-named members of alerts; default PMs and Developers. | §5.7; 9.7; 10.2; 10.4; 11; pp.8; 18; 19; 20 |
| FR-M5-075 | M5.7.F01 | General notification email is a later phase when a provider is configured. | §5.7; 9.7; 10.2; 10.4; 11; pp.8; 18; 19; 20 |
| FR-M5-076 | M5.7.F02 | Provide bell unread dot/count, latest-items popup and full notification inbox. | §9.7; 11; pp.18; 20 |
| FR-M5-077 | M5.7.F02 | Provide All and Unread inbox filters and Mark all read. | §9.7; 11; pp.18; 20 |
| FR-M5-078 | M5.7.F02 | Store recipient-specific read/unread status and link each notification to its related page. | §9.7; 11; pp.18; 20 |
| FR-M5-079 | M5.8.F01 | Provide recordAudit(actor, action, resource, project, details) to every module. | §8.5; 9.8; 10.2; 10.3; 11; pp.16; 18; 19; 20 |
| FR-M5-080 | M5.8.F01 | Use one audit_events table; no separate per-module audit tables. | §8.5; 9.8; 10.2; 10.3; 11; pp.16; 18; 19; 20 |
| FR-M5-081 | M5.8.F01 | Store all §10.3 audit action categories. | §8.5; 9.8; 10.2; 10.3; 11; pp.16; 18; 19; 20 |
| FR-M5-082 | M5.8.F02 | Provide audit search and actor/event/project/date filters. | §3; 9.8; pp.3; 18 |
| FR-M5-083 | M5.8.F02 | Link audit records to their related resources. | §3; 9.8; pp.3; 18 |
| FR-M5-084 | M5.8.F02 | Restrict audit reading to roles granted by §3. | §3; 9.8; pp.3; 18 |
| FR-M5-085 | M5.9.F01 | Provide one report per release linking commit, build, tests, scan, policy, approval, transaction, Registry and monitoring health. | §6.5; 9.9; 10.2; pp.9; 18; 19 |
| FR-M5-086 | M5.9.F01 | Link report steps to underlying evidence. | §6.5; 9.9; 10.2; pp.9; 18; 19 |
| FR-M5-087 | M5.9.F01 | Allow report export. | §6.5; 9.9; 10.2; pp.9; 18; 19 |
| FR-M5-088 | M5.9.F01 | Make report reachable from audit trail, deployment record and contract page. | §6.5; 9.9; 10.2; pp.9; 18; 19 |
| FR-M5-089 | M5.4.F02 | Project Settings › Governance holds the run-approver list and the self-approval option; only the project PM can change them; every change is audited. (Added Dec 2026, RC-02; owner decision 30 Nov 2026; Figma 05 · governance) |
| FR-M5-090 | M5.4.F03 | Archive a project (PM, Org Owner or Org Admin) with confirmation: the project becomes read-only; watchers pause with reason "Project archived"; alert rules stop evaluating; queued/running runs are cancelled; pushes start no runs and are logged "Project archived"; pending approvals can't be decided; no deployments start; existing alerts keep their state; runs, artifacts, Registry, audit and the Sepolia wallet are kept. Archive is refused while any deployment attempt is Pending or Unknown. The action is audited. (Added Dec 2026, OD-01; owner decision 2 Dec 2026) |
| FR-M5-091 | M5.4.F03 | Restore an archived project (PM, Org Owner or Org Admin): watchers resume from their checkpoints, alert rules are re-enabled and runs/deployments are allowed again; audited. (Added Dec 2026, OD-01) |
| FR-M5-092 | M5.3.F03 | An organization has exactly one Owner. Only the Owner can transfer ownership (the previous Owner stays as Admin) or delete the organization (typed confirmation; removes its projects, members and GitHub connection). The Owner can't leave before transferring ownership. All actions audited. (Added Dec 2026, OD-02; owner decision 2 Dec 2026) |
| FR-M5-093 | M5.5.F03 | Owner and Admin can remove organization members; an Admin can't remove the Owner; a member who is the only PM of a project can't be removed until another PM is assigned. Removed members lose access; their past runs, approvals and audit records are kept; they can be invited again. Members other than the Owner can leave the organization. (Added Dec 2026, OD-02) |
