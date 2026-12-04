# M5 required capability contracts

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. No implementation code was inspected. Figma is design evidence only.

Contract IDs here identify required capabilities; they are not existing HTTP routes. `recordAudit(actor, action, resource, project, details)` is the specification’s confirmed function name. Other operation names are descriptive. Exact payloads remain open (§12 p.22).

## IF-M5-001 — Public product pages

| Contract facet | Definition |
|---|---|
| feature | M5.1.F01 |
| caller | Unauthenticated visitor |
| inputs | Page selection |
| outputs | Public product information |
| authorization | No authentication prerequisite is stated |
| preconditions | None stated |
| errors | Content-fetch and navigation failures not defined |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §9.1; PDF pp. 17 |

## IF-M5-002 — Create account

| Contract facet | Definition |
|---|---|
| feature | M5.2.F01 |
| caller | New user |
| inputs | Full name; email; password; acceptance of terms and privacy policy |
| outputs | Account identity |
| authorization | Creation is a public identity operation; does not itself grant organization/project membership |
| preconditions | User is registering a new identity |
| errors | Duplicate email; insufficient password; missing acceptance; storage failure |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §9.2, §11; PDF pp. 17, 20 |

## IF-M5-003 — Sign in

| Contract facet | Definition |
|---|---|
| feature | M5.2.F02 |
| caller | Existing user |
| inputs | Email and password |
| outputs | Authenticated identity; error on failure |
| authorization | Only valid credentials authenticate the user |
| preconditions | Stored account exists |
| errors | Wrong credentials; account lookup/storage/authentication mechanism failure |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §9.2, §11; PDF pp. 17, 20 |

## IF-M5-004 — Recover password

| Contract facet | Definition |
|---|---|
| feature | M5.2.F03 |
| caller | Account holder |
| inputs | Email; secure token; new password |
| outputs | Password changed once for valid reset |
| authorization | Possession of a valid token authorizes the reset; exact token-to-account checks require contract design |
| preconditions | User can receive the reset link for their email |
| errors | Email delivery failure; expired token; replay; storage failure |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Reset token single use |
| source | Updated specification §9.2, §11; PDF pp. 17, 20 |

## IF-M5-005 — Profile, own account settings and sign out

| Contract facet | Definition |
|---|---|
| feature | M5.2.F04 |
| caller | Authenticated user |
| inputs | Own account details; exact editable fields unspecified |
| outputs | Own profile update; ended authenticated access |
| authorization | Own-account scope |
| preconditions | Signed in |
| errors | Unauthorized account edit; invalid data once validation is agreed; persistence failure |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §9.2; PDF pp. 17 |

## IF-M5-006 — Create organization

| Contract facet | Definition |
|---|---|
| feature | M5.3.F01 |
| caller | Authenticated user |
| inputs | Name; unique slug; team size |
| outputs | Organization and Owner membership |
| authorization | Authenticated creator |
| preconditions | Authenticated identity |
| errors | Duplicate slug; invalid fields once limits decided; persistence failure |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §9.3, §11; PDF pp. 17, 20 |

## IF-M5-007 — Select organizations and isolate resources

| Contract facet | Definition |
|---|---|
| feature | M5.3.F02 |
| caller | Authenticated organization member |
| inputs | Current identity; organization/project/resource identifiers |
| outputs | Authorized organization context |
| authorization | Membership required for private organization resources; specific action requires appropriate fixed role |
| preconditions | Membership in the selected organization |
| errors | Unknown organization; removed membership; cross-organization resource ID |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §2, §9.3; PDF pp. 2, 17 |

## IF-M5-013 — Select organizations and isolate resources

| Contract facet | Definition |
|---|---|
| feature | M5.3.F02 |
| caller | Authenticated organization member |
| inputs | Current identity; organization/project/resource identifiers |
| outputs | Authorized organization context |
| authorization | Membership required for private organization resources; specific action requires appropriate fixed role |
| preconditions | Membership in the selected organization |
| errors | Unknown organization; removed membership; cross-organization resource ID |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §2, §9.3; PDF pp. 2, 17 |

## IF-M5-008 — Manage organization details and integration shell

| Contract facet | Definition |
|---|---|
| feature | M5.3.F03 |
| caller | Org Owner or Admin |
| inputs | Supported organization details; integration context |
| outputs | Updated organization; integration surface |
| authorization | Owner/Admin management role; org Member cannot manage |
| preconditions | User belongs to organization with management role |
| errors | Unauthorized mutation; conflicting slug if edited; M1 connection failure |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §3, §9.3; PDF pp. 3, 17 |

## IF-M5-009 — Create project through five-step setup

| Contract facet | Definition |
|---|---|
| feature | M5.4.F01 |
| caller | Org Owner or Admin |
| inputs | Details: name, description, Hardhat; M1 repository; M1 pipeline configuration; invitees with PM/Developer roles |
| outputs | Project dashboard; initial M1 run; invitation records |
| authorization | Org Owner/Admin per §§3/9.4; §5.1 Developer-picker wording conflicts and requires decision |
| preconditions | Authorized organization; GitHub repository access when selected |
| errors | Unauthorized creator; no repository access; invalid settings; project save or first-run enqueue failure |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §4, §5.1, §5.2, §5.3, §9.4, §11; PDF pp. 4, 5, 6, 17, 20 |

## IF-M5-010 — Manage project settings and governance controls

| Contract facet | Definition |
|---|---|
| feature | M5.4.F02 |
| caller | PM; Org Owner/Admin according to §3 matrix |
| inputs | Project details; required approval count; membership management handed to M5.5 |
| outputs | Updated project and governance configuration |
| authorization | §3 matrix grants Owner/Admin/PM; prose says Owner/Admin do not automatically get PM rights; narrow settings authority needs resolution |
| preconditions | Authorized access to project |
| errors | Unauthorized save; invalid approval count once limits defined; concurrent changes behavior undefined |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §3, §9.4, §11, §12; PDF pp. 3, 4, 17, 20, 22, 23 |

## IF-M5-011 — Delete project with confirmation

| Contract facet | Definition |
|---|---|
| feature | M5.4.F03 |
| caller | Project settings administrator; precise deletion actor unresolved |
| inputs | Target project; confirmation data format unspecified |
| outputs | Project deletion result and audit record |
| authorization | Settings privileges suggest Owner/Admin/PM; explicit destructive permission not separately enumerated |
| preconditions | Authorized project context |
| errors | Unauthorized delete; deletion conflicts with immutable evidence; worker/deployment in progress |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §3, §9.4, §10.3; PDF pp. 3, 17, 19 |

## IF-M5-014 — Invite and accept memberships

| Contract facet | Definition |
|---|---|
| feature | M5.5.F02 |
| caller | Inviter with member-management permission; invited email holder |
| inputs | Organization/project; email; exactly one applicable role |
| outputs | Accepted membership or pending invitation |
| authorization | Org member management Owner/Admin; project invite Owner/Admin/PM per §3 |
| preconditions | Inviter authorized; invitation identifies one email and role |
| errors | Unauthorized inviter; wrong email identity; expired/duplicate invitation semantics unresolved |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §9.5, §11; PDF pp. 17, 20 |

## IF-M5-015 — Manage members and fixed role assignments

| Contract facet | Definition |
|---|---|
| feature | M5.5.F03 |
| caller | Org Owner/Admin; project PM for project members |
| inputs | Member identity; organization/project; applicable fixed role |
| outputs | Updated membership roles |
| authorization | Owner/Admin manage org roles; Owner/Admin/PM invite/set project roles per matrix |
| preconditions | Authorized membership administration |
| errors | Unauthorized role change; invalid role; last-owner/ownership-transfer behavior unspecified |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §3, §9.3, §9.4, §10.3, §11; PDF pp. 3, 17, 19, 20 |

## IF-M5-016 — Aggregate authorized project dashboard

| Contract facet | Definition |
|---|---|
| feature | M5.6.F01 |
| caller | User authorized to view selected project |
| inputs | Selected project and current identity |
| outputs | Authorized dashboard view |
| authorization | Project read access per §3; pending-review action permission separate from viewing metric |
| preconditions | Selected accessible project |
| errors | Unauthorized project; one or more source modules unavailable; stale data |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §9.6, §10.2; PDF pp. 17, 18, 19 |

## IF-M5-017 — Route module events to in-app notifications

| Contract facet | Definition |
|---|---|
| feature | M5.7.F01 |
| caller | Modules1–4 event producers; M5 notification worker |
| inputs | Event type; resource/project; actor/author/deployer as applicable; rule recipients as applicable |
| outputs | In-app notifications |
| authorization | Internal event-source authorization undefined; recipients must remain within allowed organization/project scope |
| preconditions | Source event and resource context available |
| errors | Malformed event; missing/removed recipient; inaccessible/deleted resource; worker crash |
| async behavior | Background notification job through M1 queue |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §5.7, §9.7, §10.2, §10.4, §11; PDF pp. 8, 18, 19, 20 |

## IF-M5-018 — Notification bell, popup and inbox

| Contract facet | Definition |
|---|---|
| feature | M5.7.F02 |
| caller | Authenticated notification recipient |
| inputs | Recipient notifications; selected item/filter |
| outputs | Inbox view; updated read_at |
| authorization | Own notifications only (DERIVED from recipient-specific model and isolation) |
| preconditions | Recipient identity |
| errors | Notification fetch failure; invalid/deleted target; unauthorized read-state mutation |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §9.7, §11; PDF pp. 18, 20 |

## IF-M5-019 — Record shared cross-module audit events

| Contract facet | Definition |
|---|---|
| feature | M5.8.F01 |
| caller | Every module via shared internal function |
| inputs | Actor, action, resource, project, details |
| outputs | Shared attributable evidence |
| authorization | All modules call internally; user audit read permission is separate |
| preconditions | An audited domain action occurs or unauthorized approval is refused |
| errors | Audit write failure; absent actor or project; transaction coupling unspecified |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §8.5, §9.8, §10.2, §10.3, §11; PDF pp. 16, 18, 19, 20 |

## IF-M5-020 — Search audit trail and follow evidence

| Contract facet | Definition |
|---|---|
| feature | M5.8.F02 |
| caller | Org Owner/Admin; project PM |
| inputs | Search; actor/event/project/date filters |
| outputs | Filtered audit view |
| authorization | Owner/Admin and PM per §3; Org Member/Developer denied |
| preconditions | Authorized audit scope |
| errors | Unauthorized reader; invalid date semantics; query failure; missing resource |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §3, §9.8; PDF pp. 3, 18 |

## IF-M5-021 — Compose and export release evidence report

| Contract facet | Definition |
|---|---|
| feature | M5.9.F01 |
| caller | User authorized to release evidence; exact report role not separately listed |
| inputs | Release/deployment/Registry context |
| outputs | Linked report and exported representation |
| authorization | Report-specific permission unresolved; underlying evidence authorization remains authoritative |
| preconditions | A release and traceable records exist |
| errors | Missing evidence; inaccessible source; ambiguous release identity; export failure |
| async behavior | Transport and exact request/response undefined; interactive capability or internal function as specified |
| idempotency | Exact key/duplicate policy unresolved; shared queue unique job keys apply to queued work |
| source | Updated specification §6.5, §9.9, §10.2; PDF pp. 9, 18, 19 |



Current agreed decisions in [confirmed shared invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern this document: every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced. (Updated Dec 2026 — RC-01/RC-04/RC-11, E-0027; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
