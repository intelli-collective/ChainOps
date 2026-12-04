# M5 UI behavior and observed evidence

> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](../../03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).


The historical source is **ChainOps-Final-Nov-18**, page `5266:40942` in file `WS4Vdr0VXtoBYKx1FatKyX`. References are from that page export unless marked Nov-19. Screens 05, 05i, 05c and 13 use the [November 19 change log](../../03-UI-UX/Figma-Changes-2026-11-19.md); control-level IDs not supplied there are not inferred. These are structural/text/prototype observations; no code or backend behavior is verified. The source specification and confirmed decisions govern intended behavior. Source role labels in frame names are historical: Audit and Release Report frames named M4 are owned by M5; Environments and Environment Variables named M5 are owned by M1.

Required controls are specified in each feature's 26-field definition. This document reconciles them with the actual design. Common sidebar/topbar navigation and the exhaustive page-wide UI inventory live in the system UI package. [Observed-Prototype-Actions.csv](Observed-Prototype-Actions.csv) preserves focused M5 controls, exact visible labels, node IDs, trigger/action/destination and the boundaries of functional claims. Where a layer name differs from descendant text, the visible descendant text is the label.

## Frame/state mapping

| Node | Actual frame/component name | Capability mapping | Observed state |
|---|---|---|---|
| `5266:40943` | 01 · M5 · landing | M5.1.F01 | Public homepage |
| `5266:46026` | Public · Workflow | M5.1.F01 | Public workflow explanation |
| `5266:46059` | Public · Security | M5.1.F01 | Public security explanation |
| `5266:46093` | Public · Documentation | M5.1.F01 | Public documentation explanation |
| `5266:41080` | 02 · M5 · signin | M5.2.F02 | Sign-in password masked |
| `5266:45643` | 02 · M5 · signin · password visible | M5.2.F02 | Sign-in password visible |
| `5266:41144` | 03 · M5 · signup | M5.2.F01 | Registration password masked |
| `5266:41207` | 03 · M5 · signup | M5.2.F01 | Registration password visible |
| `5266:45691` | 03 · Reset password | M5.2.F03 | Reset link request |
| `5266:45705` | 04 · Reset confirmation | M5.2.F03 | Reset link confirmation prototype |
| `5266:46302` | ChainOps / Profile / Popup | M5.2.F04 | Profile and account entry overlay |
| `5266:41270` | 06 · M5 · orgSetup | M5.3.F01 | Organization setup |
| `5266:46304` | ChainOps / Organizations / Popup | M5.3.F01, M5.3.F02 | Organization selection overlay |
| `5266:41305` | 07 · M5 · projects | M5.3.F02, M5.4.F01 | Populated project list |
| `5266:41335` | 08 · M5 · empty | M5.3.F02, M5.4.F01 | Empty organization/project list |
| `5266:41361` | 09 · M5 · orgPeople | M5.5.F01, M5.5.F02, M5.5.F03 | Organization people and roles with legacy role conflicts |
| `5266:41413` | 10 · M5 · orgSettings | M5.3.F03 | Organization settings |
| `5266:45347` | 04 · M5 · orgIntegrations | M5.3.F03 | Organization integration shell with M1 GitHub card |
| `5266:41447` | 11 · M5 · projectDetails | M5.4.F01 | Wizard step1 details |
| `5266:42006` | 21 · M1 · repo | M5.4.F01 | Wizard step2 repository supplied by M1 |
| `5266:42048` | 22 · M1 · ciSetup | M5.4.F01 | Wizard step3 pipeline supplied by M1 |
| `5266:41488` | 12 · M5 · team | M5.4.F01, M5.5.F02 | Wizard step4 invite |
| `6052:23580` | 13 · M5 · projectReview (Nov-19) | M5.4.F01, M5.5.F02 | Wizard step 5; Org Admin creator added as PM; Developer / PM invitations |
| `5266:45295` | 31 · M5 · teamInfo | M5.5.F02, M5.5.F03 | Pending project invitations |
| `6052:26908` | 05 · M5 · projectSettings / General (Nov-19) | M5.4.F02 | Default branch is read-only and from GitHub; automated dependency updates removed |
| `6052:26987` | 05i · M5 · projectSettings / Integrations (Nov-19) | M5.4.F02 | Fixed repository; Change repository and Test webhook removed |
| `6065:16991` | 05c · M1 · projectSettings / Integrations · disconnected (Nov-19) | M5.4.F02, M1.1.F01 | Disconnected status, webhook paused and Reconnect on GitHub ↗ |
| `5266:45549` | 05 · M5 · projectSettings / danger zone | M5.4.F03 | Project danger zone |
| `5266:46308` | ChainOps / Delete Project / Popup | M5.4.F03 | Delete confirmation overlay |
| `5266:46303` | ChainOps / Projects / Popup | M5.4.F01, M5.3.F02 | Project selection and create entry overlay |
| `5266:41580` | 15 · M5 · dashboard | M5.6.F01 | Project dashboard |
| `5266:41784` | 18 · M5 · notifications | M5.7.F02 | Full notification inbox populated |
| `5266:46307` | ChainOps / Notifications / Popup | M5.7.F02 | Notification popup populated |
| `5266:43356` | 43 · M4 · audit | M5.8.F02 | Audit list with detail drawer |
| `5266:43404` | 44 · M4 · report | M5.9.F01 | Release evidence report |
| `5993:618` | ChainOps / Release report sections | M5.9.F01 | Release report section variants component set |

## Forms: observed fields versus required rules

The following field lists describe actual labels; defaults such as fixture names/emails are sample content, not product defaults. Input datatype/required status is confirmed only by the specification or an observed asterisk/label. Generic input-looking Figma instances do not prove editable browser fields or validation.

| Form and source | Observed fields / controls | Required behavior and validation | Undefined or discrepancy |
|---|---|---|---|
| Sign in `5266:41080`; visible-password variant `5266:45643` | Email address; Password; eye; Forgot password?; Sign in →; account-entry link | Email/password checked against stored hash; wrong credentials error (§9.2 p.17) | Error/loading/disabled states and real credential submission not represented by navigation to project list |
| Sign up `5266:41144`, `5266:41207` | Full name; Email address; Password; eight-character/number/symbol helper; terms/privacy acceptance text; Create account → | Unique email, password policy, acceptance and hashing (§9.2 p.17) | Duplicate-email/invalid-password/missing-acceptance states not observed; checkbox text does not prove toggle behavior |
| Reset request `5266:45691` | Email address; Send reset link →; Back to sign in | Secure time-limited emailed token, new password through link, single-use invalidation (§9.2 p.17) | Confirmation `5266:45705` explicitly says no email is sent by the prototype; no new-password entry, invalid/expired/used-token form state observed |
| Organization setup `5266:41270` | Organization name; Organization slug; Team size (optional); Create organization →; Back | Unique slug; creator Owner; team size is a source field (§9.3 p.17) | Specification does not define required/optional team size, slug syntax or selection choices; Figma optional label does not finalize source contract |
| Organization settings `5266:41413` | Organization name; Organization slug; Save changes; Cancel | Owner/Admin updates; enforce unique slug if changed (§§9.3/11 pp.17/20) | Save/Cancel have no observed functional persistence; field limits and cancellation semantics undefined |
| Project details `5266:41447` | Project name *; Description; Smart contract framework; Continue to repository →; Back | Name/description/Hardhat, Owner/Admin creation; M1 repository/pipeline steps next (§9.4 p.17) | Framework is displayed Hardhat; no additional framework support inferred |
| Invite step `5266:41488` | Email address; Project role *; invitation rows; Continue to review →; Back | Email/role per invite; only PM/Developer; access after acceptance (§§3/9.5 pp.3/17) | Rows include Security Reviewer and Operations User, conflicting with final role model |
| Project review `6052:23580` (Nov-19) | Org Admin creator marked as added as PM; invitation roles Developer / PM | Only Org Owner/Admin creates; the creator becomes PM (Decision A). | Screen 13 is fixed; legacy roles remain on 09, 12 and 31 (GAP-M5-001). |
| Project general settings `6052:26908` (Nov-19) | Project name; Description; read-only Default branch from GitHub; Cancel; Save changes. Automated dependency updates removed. | No editable default branch (Decision F). Self-approval is now a per-project option shown on the Governance tab (F7-B; Dec 2026). Earlier note: Self-approval remains prohibited and required approval count follows the project rule. | The observed form does not establish an approval-count control or persistence. |
| Project integrations `6052:26987` (Nov-19) | Fixed repository; one app-level webhook; no Change repository or Test webhook | M1 owns the organization-level app integration; the project repository cannot change (Decision C). | Do not infer project-level webhook mutation or repository migration. |
| Disconnected integrations `6065:16991` (Nov-19) | Disconnected status, paused webhook, Reconnect on GitHub ↗ | Restore access to the same repository via the organization connection. | Reconnect routes to 05i in the prototype; this is not evidence that GitHub access was restored. |
| Delete overlay `5266:46308` | Type ChainVault to confirm; Cancel; Delete project; Close | Confirmation required (§9.4 p.17) | Typed-name validation is FIGMA-OBSERVED design intent, not specified backend validation. Cancel/Close have reactions; Delete project has no observed reaction. Physical deletion and retention remain unresolved |

## Tables and lists

| Dataset / source | Exact observed columns or structure | Functional meaning and supported behavior | Undefined behavior / gaps |
|---|---|---|---|
| Organization people `5266:41361`; header `5266:41406` | Name; Email; Role; Access scope; Joined; Status / manage | Name/email identify user; Role should use appropriate organization/project fixed scope; Joined displays date; status/manage combines state/action. Search placeholder names/email, All roles, All statuses and footer page size 15 are observed | Mixed organization/project labels and forbidden roles are a conflict. Access scope “All resources” is unconfirmed meaning, not permission grant. No source-approved sorting, default order, pagination semantics, row selection/export or Manage action contract |
| Invitation rows `5266:41488`, `6052:23580` (Nov-19), `5266:45295` | Email; Project role; Status | Ready to invite in wizard; Pending invitation in Team Info. Pending access restriction matches §9.5 p.17 | Review uses Developer / PM; invite and Team Info still need legacy-role fixes. No confirmed table search/sorting/pagination/export or accept/revoke/resend action behavior |
| Recent pipeline runs `5266:41580` | Repeated list entries: run number, commit, outcome, duration and date | Consumes M1 run data; View all runs → is observed. Required dashboard content (§9.6 p.18) | Exact row click, sort order, pagination and partial-load behavior undefined |
| Notification inbox `5266:41784` | Cards with title, body, project/resource context, timestamp, resource action and ellipsis | Source is recipient notification records (§9.7 p.18); card labels include Review run →, View logs →, View deployment → | No reactions are attached to inbox content controls in the export. Full inbox has All notifications but lacks explicit All/Unread and Mark all read controls; popup has those controls. Ellipsis menu behavior undefined |
| Audit `5266:43356`; header `5266:43387` | Time (UTC); Actor; Event; Resource; Project; unlabeled action column | Source audit_events; search, actor/event/project/date filters match §9.8 p.18; View → resource action, detail drawer and technical payload observed | Header last column meaning inferred from row View →; sorting/default order, selection/export, page size semantics undefined. Footer shows “7 visible · 10 total audit events”, size 15, Page1of1, internally ambiguous fixture count |
| Release evidence `5266:43404`; header `I5993:16121;5993:629` | Time (UTC); Step; Status; Details; Actor / tool; Link | Source is read composition across modules (§9.9 p.18); each row represents lifecycle evidence | Runtime status is not a new combined release state. Report export format/behavior undefined; permissions follow source evidence pending report-specific decision |

All tables/lists require authorized backend queries. An observed filter or page-size control does not establish working filtering/pagination or exact query semantics. Empty/loading/error/unauthorized states are generally not shown in these populated examples; they are design gaps rather than implemented states.

## Other meaningful components

The organization and project selection overlays (`5266:46304`, `5266:46303`) contain search-like fields, organization/project entries and Create Organization/Create Project actions. Their presence supports context-selection design but does not establish independent search algorithms. Profile popup `5266:46302` contains My Profile, Account Settings and Sign Out; only the Sign Out container has an observed navigation action to landing. This is not evidence of session invalidation. The account editor itself is not present as a top-level frame.

The notification popup (`5266:46307`) contains Mark all read, All/Unread labels and View all notifications; only its footer has a retrieved prototype navigation to full inbox. The dashboard release summary shows Build, Scan, Approval and Deploy separately, as required. Its “Activity (last 14 days)” chart has no confirmed metric/aggregation specification; chart label alone cannot establish what is counted. Public/selection component sample text is product content, not an approved new capability.

The release report has Evidence trail, Build details, Security findings, Approvals, Onchain, Monitoring and Artifacts tabs. Source component set `5993:618` exposes seven corresponding view variants. Monitoring health must refer to watcher operation (§7.1 pp.10–11); “Healthy · No alerts” is not proof of contract security.

## Prototype examples verified from metadata

| Source element | Trigger | Actual destination/action | Functional boundary |
|---|---|---|---|
| `5266:41138` eye | ON_CLICK | NAVIGATE `5266:45643` | Password-visibility design variant, not account mutation |
| `5266:41140` Forgot password? | ON_CLICK | NAVIGATE `5266:45691` | Reset request form entry |
| `5266:41142` Sign in → | ON_CLICK | NAVIGATE `5266:41305` | No credential validation/persistence verified |
| `5266:41205` Create account → | ON_CLICK | NAVIGATE `5266:41270` | No account insertion verified |
| `5266:41304` Create organization → | ON_CLICK | NAVIGATE `5266:41335` | No organization/membership insertion verified |
| `5266:41487` Continue to repository → | ON_CLICK | NAVIGATE `5266:42006` | M1 repository step supplied to M5 wizard |
| `5266:41533` visible Continue to review → (Nov-18) | ON_CLICK | NAVIGATE `5266:41537` (historical review) | Layer name still Continue to repository →; visible text differs |
| 13 Create project & send invites → (Nov-19 frame `6052:23580`) | ON_CLICK | NAVIGATE `6062:16202` (25b · Run #1) | Prototype only. Required landing is 15 · Dashboard `6052:23623`, showing Run #1 running and linking to its detail. See pending F3. |
| 05c Reconnect on GitHub ↗ (Nov-19 frame `6065:16991`) | ON_CLICK | NAVIGATE `6052:26987` (05i · Integrations) | Demonstration only; no GitHub authorization or mutation verified. |
| `5266:45703` Send reset link → | ON_CLICK | NAVIGATE `5266:45705` | Confirmation text explicitly says prototype sends no email |
| `5266:45598` Delete project… | ON_CLICK | OVERLAY `5266:46308` | Confirmation surface only |
| `I5266:46308;5078:639` Cancel | ON_CLICK | CLOSE, then NAVIGATE `5266:45549` | Overlay close and return verified |
| `I5266:46307;5066:675` notification footer | ON_CLICK | NAVIGATE `5266:41784` | Popup-to-inbox return path verified |

## UI state inventory and access

Observed states are masked/visible password variants, populated registration/org setup/project lists, empty project list, five wizard steps, populated dashboard/inbox/audit/report, project settings tabs, pending invitations and delete confirmation overlay. None establish successful backend writes. No wrong-credential, duplicate email/slug, missing terms, unauthorized action, expired invitation/token, recovery-password-entry, partial dashboard failure, notification loading/error or deleted evidence state is observed in the M5 inventory. Absence is a design gap within inspected page, not a claim that code lacks these states.

Backend authorization remains authoritative. A role-specific control should be hidden or disabled according to an agreed UX policy (PROPOSED); every direct request must be rejected if unauthorized (SPEC-CONFIRMED §3 p.4). Designer fixtures with forbidden roles do not redefine access rules.


## Reviewed runtime behavior contracts

Use [action contracts](../../03-UI-UX/Action-Behavior-Contracts.md), [exact node bindings](../../03-UI-UX/Action-Contract-Bindings.csv), [field contracts](../../03-UI-UX/Form-Field-Inventory.csv) and [table contracts](../../03-UI-UX/Table-Specifications.md) for the completed second-pass behavior layer. Observed sample links/copy above remain evidence, not accepted conflicting requirements. [Confirmed invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern roles, eligibility, signing, confirmation, monitoring, channels and immutable history. Open details remain in [canonical decisions](../../FINAL-OPEN-DECISIONS.md).


## Finalized-page frames added after 26 Nov 2026 (DESIGN, observed 1 Dec 2026)

| Frame | Node | What it shows | Status against written decisions |
| --- | --- | --- | --- |
| 05 · M5 · projectSettings / governance | `6800:22578` | Governance tab: run-approver list (Project Managers always on; per-Developer toggles), "Allow self-approval" (off by default), "Require two approvals", "Deployment approval" section (Local typed confirmation; Sepolia per-request Deployment Approval; "Allow deployment self-approval"); note that PMs **and Developers with approval access** can change these settings | Run-approver list and self-approval option **match** (DEC-M4-009/010). "Require two approvals", the Deployment approval section and the access note **conflict** with F7-A/F7-D and the 30 Nov decision that only the PM changes these settings — design sync (CF-01 option A). |
| 05 · governance · saved / no developers | `6800:22935`, `6800:23199` | Saved state; empty approver list state | Same as above. |
| Dialog · Archive project | `6801:23021` | Archive confirmation: read-only, runs/deployments stopped, records kept | **Matches** BR-023 / FR-M5-090 (decided 2 Dec 2026). |
| 05 · projectSettings / danger zone | `6290:43716` | Archive project… and Delete project… | Archive decided; delete semantics still OPEN (DEC-M5-003). |
| Dialog · Transfer ownership | `6801:23059` | "An organization has one Owner at a time"; previous Owner stays as Admin | **Matches** BR-024 / FR-M5-092. |
| Dialog · Delete organization | `6801:23097` | Only the Owner; typed confirmation; removes projects, members and GitHub connection | **Matches** BR-024 / FR-M5-092. |
| Dialog · Leave organization | `6801:23078` | Leaving loses access; past records kept; Owner/Admin can re-invite | **Matches** FR-M5-093 (Owner must transfer first). |
| Dialog · Remove member | `6801:23040` | Member loses access; past runs/approvals/audit kept; can be re-invited | **Matches** FR-M5-093 (sole-PM guard not shown in design). |
