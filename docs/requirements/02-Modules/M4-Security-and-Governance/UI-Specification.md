# M4 UI behavior specification

> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](../../03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).


This document separates the required behavior from current Figma observations. Feature existence and baseline rules below are **SPEC-CONFIRMED**. Nested text, hierarchy, effective visibility and reactions were inspected from the complete stable 19,959-node export. The observed behavior below is design evidence, not proof of implemented backend behavior. Source page: ChainOps-Final-Nov-18, `5266:40942`. See shared UI inventories for exact node labels, reactions and destinations.

## Required actions and permission conditions

| UI capability | Feature | Required behavior | Authorization/validation | Success/data effect | Missing exact contract |
|---|---|---|---|---|---|
| Inspect scan | M4.1.F02 | Open scan detail and compare with previous scan | Project read rights | Read-only scan evidence | Exact row targets, pagination, sorting, loading/empty/error presentation. |
| Inspect finding | M4.2.F02 | Show severity, contract, source lines, explanation/history | View findings permission | Read-only finding evidence | Missing-source display and exact filters. |
| Acknowledge finding | M4.2.F02 | PM accepts risk; policy unchanged | PM backend check | Finding acknowledgement plus audit | Exact label, optional/required note, confirmation, undo. |
| Save release policy | M4.3.F01 | Maintain project-level versioned policy | PM prose; Org Owner/Admin scope clarification; exact rule validation undefined | Policy version + policy changed audit | Exact controls, defaults, validation errors, cancel/confirmation behavior. |
| Filter approvals | M4.4.F01 | One main-branch run list; Pending/Approved/Rejected | Authorized project read | Filtered queue | Table columns/page size/sort order and non-main behavior. |
| Review run | M4.4.F01 | Commit/author, stages/logs, findings, policy/version, artifact/fingerprint, changes since last approved run | Scope-authorized read | Evidence assembled from M1/M4 | Diff algorithm, absent baseline, missing evidence presentation. |
| Approve | M4.4.F02/F03 | Record approver/time; note optional; apply the self-approval option; one decision per run | PM or listed Developer; self-approval check; duplicate prevention | Approval record; run status; audit (self-approval marked); author notification (Updated Dec 2026 — RC-01/RC-02/RC-03, E-0063; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | Loading, confirmation, concurrent decision precedence, exact errors. |
| Reject | M4.4.F02 | Reason required; rejected run cannot deploy | PM backend check; nonempty reason semantic validation | Rejection; audit; author notification | Reason length/format, confirmation/loading, change-of-mind path. |

The required-capability table uses semantic names; exact observed labels and nodes appear below and in the shared inventory. Backend authorization is authoritative. Hiding versus disabling a forbidden action is a UI decision unless observed; direct API requests must still be refused.

## Required tables and read views

| Dataset | Required meaning/columns | Filters/search/sort/pagination | Data source | States |
|---|---|---|---|---|
| Scans | Scan list with “vs previous scan” and scan detail | Filters/search/default sorting/page size undefined in PDF | security_scans + exact run + findings | Failed scan distinct from zero findings required; loading/empty exact designs unresolved. |
| Findings | Every finding, status, first seen, last scan | Filters required; exact values and query semantics undefined | findings + successful scan history | New/Still present/Fixed/Acknowledged meaning confirmed; overlap unresolved. |
| Approvals | Main-branch runs that passed policy; one table | Pending/Approved/Rejected filters; exact columns/search/page behavior undefined | pipeline_runs + policy_results + approvals | Review required reason, Approved/Rejected/Pending represented semantically; Not needed display unresolved. |
| Review artifact evidence | Artifact and fingerprint alongside exact run evidence | Not established as a distinct sortable table | M1 artifacts | Missing evidence cannot imply approval. |

No row click, export, selection or pagination contract is inferred merely because a dataset is shown as a table. Scope-specific table requirements are elaborated only when observed.

## Forms

| Form | Fields | Confirmed constraints | Undefined details |
|---|---|---|---|
| Release policy | Versioned project rules; examples compile/test/high/medium behavior | PM-set policy, project scope and versioning | Complete rule field schema/operators, required/default values, invalid combinations, save/cancel feedback. |
| Approval decision | Run identity; Approve note | Note optional, reviewer/time recorded, role/self/count checks | Text input length and client formatting; exact label/type. |
| Rejection | Run identity; reason | Reason required | Trimming/length/allowed characters, exact error text and dialog. |
| Project approval settings (M5-owned; Project Settings › Governance) | Run-approver list; Allow self-approval | PM only edits both; self-approval off by default; one decision per run in MVP | Snapshot/recheck when settings change during an active review. (Updated Dec 2026 — RC-01/RC-02/RC-03, E-0064; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) |

No secrets are entered in M4 governance forms. Logs surfaced from M1 must remain masked. M4 neither displays nor receives deployer private keys.

## Charts and state gaps

The security overview requires open-now, new/fixed-this-week, and open-findings-after-each-scan (§8.2, p15). Data comes from M4 scan/finding history. The PDF does not specify exact axes, week boundary, timezone, aggregation of acknowledged findings, drilldown or missing-data treatment. A scan-history chart may logically use scan/time on x and open count on y (**DERIVED**), but that is not a confirmed chart contract.

Required error distinctions include scanner failure, policy blocked, rejection, unauthorized decision and missing evidence. Exact initial/loading/disabled/error/recovery component variants must be verified in Figma; they are not all assumed to exist. Accessible keyboard/focus/status-announcement behavior is **PROPOSED**, unless documented in the shared component source; no accessibility conformance level is specified.

## Responsibility corrections

Figma names `43 · M4 · audit` (`5266:43356`) and `44 · M4 · report` (`5266:43404`) are not ownership authority. The audit trail and release report belong to M5 (§9.8–9.9). M4 supplies governance evidence and links. `ChainOps / Run Security Scan / Popup` (`5266:42791`) is an observed instance name; independent rescanning, trigger inputs and effect on immutable runs are not confirmed by the PDF. Treat these as unresolved design requirements pending a product decision on the observed standalone rescan behavior.

## Observed UI evidence and prototype behavior

Classification: **FIGMA-OBSERVED**, except the comparison-to-spec columns are **DERIVED**. Page is exclusively ChainOps-Final-Nov-18. Effective visibility checks every ancestor, so a hidden parent prevents a child's prototype reaction from being treated as an exposed action.

| Exact label/content | Node | Observed prototype | Required behavior / assessment |
|---|---|---|---|
| Acknowledge | 5266:42817 (text I5266:42817;2:71) | No reaction on the action node in export | Required PM acknowledgement exists as an affordance. Success/error/confirmation/permission state and policy-preserving result are not defined by a prototype. |
| Save Policy | 5266:43015 (text I5266:43015;2:67) | No reaction on action node | Policy save/version/audit capability required, but this prototype does not define submission. |
| Approve | 5266:43199 (text I5266:43199;2:67) | ON_CLICK → 5266:43289 approved | Run #128 has 1 of 2 reviews and success shows 2 of 2. This is a multi-approval design example only; MVP is one decision per run (F7-D), so this copy is a design-sync item. (Updated Dec 2026 — RC-03, E-0065; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| Reject | 5266:43198 (text I5266:43198;2:71) | ON_CLICK → 5266:43323 rejected | No intervening required-reason entry/validation interaction observed. Destination contains a canned reason, which does not implement reason validation. |
| Review | I5266:43170;4963:261 | ON_CLICK → 5266:43172 review | Opens Run #128 review from its Pending row. |
| Back to Approvals | 5266:43322 | ON_CLICK → 5266:43172 review | Wrong return destination for its label; expected queue is 5266:43138. |
| Go to Deployments → | text I5266:43320;2:67; action 5266:43320 | ON_CLICK → 5266:43456 deployments | Coherent transition after approval. The action layer still has legacy name “Prepare deployment →”; visible text is authoritative for label inventory. |
| View artifacts | 5266:43321 | ON_CLICK → 5266:45716 project artifact list | Shared artifact page destination; preserving selected run filtering is undefined. |
| Start scan → | I5266:42791;5208:662 | ON_CLICK → 5266:43043 analysis complete | Popup selected Run #128 / a3f9c2e, but destination shows Pipeline #130 / b74a1d0; pinned-result context mismatch. |
| Cancel | I5266:42791;5208:660 | ON_CLICK CLOSE; ON_DRAG → 5266:42621 overview | Distinct click/drag reactions observed. Drag navigation is not inferred as normal cancellation semantics. |
| Required role: Security Reviewer · Reviewers cannot approve their own runs | 5266:43041 | Visible text, no role logic verified | Role contradicts PM-only project roles; absolute self-approval wording omits allowed flag-on exception. |
| 2 Security Reviewers | I5531:13281;4963:393 | Visible human-approval rule requirement | Wrong role label; the role must be PM; "2" conflicts with one decision per run in MVP (F7-D) and is a design-sync item. (Updated Dec 2026 — RC-03, E-0066; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) |

### Observed tables and controls

| Table | Exact observed columns | Observed controls | Meaning and unresolved behavior |
|---|---|---|---|
| Findings; header 5266:42588 | ID, Title, Contract, Severity, Status, First seen, Last scan | Search findings…; All statuses; All severities; All contracts; Any scan; results/page 15; Page 1 of 1 | Rows include Open/Acknowledged/Fixed; “Contract” examples are filenames such as Escrow.sol. Search implementation, filter selections, sorting and pagination backend semantics remain undefined. |
| Approvals; header 5266:43169 | Pipeline run, Status, Decided by, Decided at, Note, Action | Search runs, commits or people…; Status: All; All reviewers; Oct 1–31, 2026; results/page 15 | Example Pending row displays 1 of 2; Approved/Rejected historical rows. Search/date/filter controls are observed affordances, not verified query contracts. |
| Scan history; header 5562:52472 | Pipeline run, Status, Revision, Findings, Policy result, vs previous scan, Scanned (UTC) | Search runs or commits…; All statuses; All policy results; results/page 15 | Queued row has no findings/policy. Completed scans show counts and comparisons. Row 5562:52474 (Run #130) links to 5562:52959; other row-detail links cannot be assumed. |
| Scan detail; header 5562:52996 | Title, Finding, Severity, Location, Status, In this scan | First finding row 5562:52997 links to finding detail 5266:42792 | Status (Open/Acknowledged) and “In this scan” (New/Since #122) are visibly separate, supporting presence-versus-risk distinction in UI. Storage model remains unresolved. |
| Run review evidence; header 5512:13395 | Time (UTC), Check, Result, Details, Duration, Evidence | Build/test/finding/policy links visible; corresponding action reactions target existing evidence pages | Includes Cleanup and exact run context. Source confirmation does not finalize a dedicated fork-test capability merely because Fork Tests (Sepolia) appears. |
| Policy rule detail; header 5531:13275 | Rule, Requirement, Result, Evidence, Source, Link | Evidence links to Build logs, Test logs, Findings and Approval | Separate raw findings and policy output is explicitly explained. “Outcome: Allowed” labels a policy decision, so distinguish it from run outcome in engineering types/UI wording. |

Policy configuration visibly contains “Block release on high severity findings”, “Block release on critical severity findings”, “Warn on medium severity findings”, “Require all tests to pass”, “Minimum test coverage: 80%”, Local EVM/Sepolia allowed and Mainnet not allowed; two reviewers are displayed. The coverage threshold and separate fork-test section are **FIGMA-OBSERVED only** and are not mandatory finalized requirements. Mainnet is shown as not allowed, which is consistent with excluded mainnet deployment; presence of the disabled label alone is not evidence of supported mainnet.

### Effective visibility and meaningful missing states

Hidden approval-actions containers `5562:52984` and `5531:13263` retain child reactions to approved/rejected frames. Those are dormant structural metadata, not an exposed blocked-run bypass. `5562:52465` watcher-connection status and `5562:52463` Add contract are hidden in scan history. `5266:43042` Deployment Member is hidden. No current UI-role conflict is counted from that hidden label.

Scan detail visibly presents separate Status and In this scan columns, Blocked reason, fix-and-new-commit guidance and finding source context. The scan list explicitly says runs stopped before Slither have no scan (`5562:52690`). A failed-scanner state, successful zero-findings state, unauthorized decision feedback, flag-on self-approval example, rejected-reason input validation and error recovery were not evidenced as full M4 states in the inspected frames; these remain design coverage gaps, not invented screens.

### Observed charts

Overview `5266:42621` shows “Open now”, “New this week”, “Fixed this week”, “High findings”; the “Open findings after each scan” chart has numeric y labels 0–7 and run x labels #122/#124/#128/#130, with a repeated #130 label/node pair. Latest-scan card distinguishes Open/Acknowledged/Fixed since #128. Exact metric algorithms/week boundaries remain unspecified; do not assume chart points establish query definitions. The repeated run label should be reviewed as a possible chart duplicate, not a confirmed business-rule conflict.


## Reviewed runtime behavior contracts

Use [action contracts](../../03-UI-UX/Action-Behavior-Contracts.md), [exact node bindings](../../03-UI-UX/Action-Contract-Bindings.csv), [field contracts](../../03-UI-UX/Form-Field-Inventory.csv) and [table contracts](../../03-UI-UX/Table-Specifications.md) for the completed second-pass behavior layer. Observed sample links/copy above remain evidence, not accepted conflicting requirements. [Confirmed invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern roles, eligibility, signing, confirmation, monitoring, channels and immutable history. Open details remain in [canonical decisions](../../FINAL-OPEN-DECISIONS.md).


## Finalized-page review (observed 1 Dec 2026)

| Frame | Node | Observation | Status |
| --- | --- | --- | --- |
| 39 · M4 · review · own run (self-approval on) | `6801:23125` | Self-approval copy ("Self-approval is on in this project, so you can approve it… marked as a self-approval in the audit trail") **matches** F7-B. "Each deployment request still needs its own Deployment Approval for Sepolia" and "Required approvals: 1 of 2" **conflict** with F7-A/F7-D. | Design sync (CF-01) |
| 39 · M4 · review | `6290:41579` | Same Deployment Approval sentence and "1 of 2 reviews" | Design sync |
| 36 · M4 · policy | `6290:41435` | "Require human approval — … Local Hardhat accepts passed runs"; "Require multiple approvals" | Update copy per C-44 (Local only, Sepolia always human); remove multiple approvals; add the reevaluation prompt (FR-M4-049) |
| 38 · M4 · approvals | — | Self-approval copy conditional on the option | Matches |
