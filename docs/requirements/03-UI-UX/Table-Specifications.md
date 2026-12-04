# Table specifications — reviewed

All 49 original TABLE IDs are retained: 48 header instances have resolved columns, and TABLE-029 is an unresolved empty header candidate. Instances/variants are not unique tables; canonical_family groups the same dataset. Column meanings/types derive from the baseline entity and business meaning, not a finalized SQL migration or runtime renderer. UTC is specified only where explicit in the header. Sample footer values do not establish defaults.

Machine-readable [column contracts](Table-Column-Contracts.csv) and [behavior contracts](Table-Behavior-Contracts.csv) provide per-instance source/field/query/action/permission/state coverage. Actual prototype links remain observations; required and proposed behavior are classified separately.

## TABLE-001 — Membership and scoped roles

Frame 5266:41361; header 5266:41406; canonical family TABLE-001.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Name | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Email | Invited/member account email | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Role | Organization role distinct from per-project PM/Developer; invitation role bound to scope | Fixed role enum / scope reference | No legacy Security Reviewer/Operations/combined role as valid choice |
| Access scope | Organization role distinct from per-project PM/Developer; invitation role bound to scope | Fixed role enum / scope reference | No legacy Security Reviewer/Operations/combined role as valid choice |
| Joined | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | Exact renderer UNRESOLVED; observed label preserved |
| Status / manage | Scoped row action/evidence/resource navigation | Control/reference, not a persistent business field | Use actual prototype row in Interaction-Matrix; dynamic destination not established by sample reuse |

| Behavior | Contract |
| --- | --- |
| data_source | organization_members/project_members/users; invited status separately modeled |
| query | Search/name/email and role/status filters observed, algorithm unresolved |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search members by name or email\u2026", "All statuses", "Showing 1\u20135 of 5 members", "Results per page:", "Page 1 of 1"] |
| source | §3 p3; §§9.3–9.5 p17; header 5266:41406; current page 5266:41361 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-002 — Project invitation drafts

Frame 5266:41488; header 5266:41526; canonical family TABLE-002.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Email | Invited/member account email | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Project role | Organization role distinct from per-project PM/Developer; invitation role bound to scope | Fixed role enum / scope reference | No legacy Security Reviewer/Operations/combined role as valid choice |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | invitations; drafts persistence unresolved |
| query | No confirmed search/filter |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "I5266:41513;5010:547;5010:311", "label": "Configure pipeline", "destination": "5266:42048"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §9.4–9.5 p17; header 5266:41526; current page 5266:41488 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-003 — Project invitation drafts

Frame 5266:41537; header 5266:41569; canonical family TABLE-002.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Email | Invited/member account email | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Project role | Organization role distinct from per-project PM/Developer; invitation role bound to scope | Fixed role enum / scope reference | No legacy Security Reviewer/Operations/combined role as valid choice |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | invitations; drafts persistence unresolved |
| query | No confirmed search/filter |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "I5266:41562;5010:593;5010:311", "label": "Configure pipeline", "destination": "5266:42048"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §9.4–9.5 p17; header 5266:41569; current page 5266:41537 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-004 — Build-only variables

Frame 5266:41746; header 5581:12842; canonical family TABLE-004.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Name | Variable name, unique per project | Text | Exact renderer UNRESOLVED; observed label preserved |
| Value | Plain value, or masked •••• when Secret | Text / masked secret | Exact renderer UNRESOLVED; observed label preserved |
| Used by | NOT DERIVABLE: every variable is injected into the whole run container; remove or keep as an optional user note (GAP-M1-035) | Optional user note | Exact renderer UNRESOLVED; observed label preserved |
| Type | Plain or Secret | Enum: Plain | Secret | Exact renderer UNRESOLVED; observed label preserved |
| Updated | Last change time (and who changed it) | Timestamp | Exact renderer UNRESOLVED; observed label preserved |
| Action | Edit variable — opens Add/Edit variable form (GAP-M1-036) | Row action | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | environment_variables |
| query | No confirmed search/filter |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "5581:12849", "label": "Edit \u2192", "destination": "UNCONNECTED: needs Add/Edit variable form (GAP-M1-036)"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §§5.2/5.6 pp6–7; header 5581:12842; current page 5266:41746 |
| missing_columns | 'Used by' cannot be derived (variables go to the whole run): remove it or make it an optional user note (GAP-M1-035) |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-005 — Pipeline runs

Frame 5266:42089; header 5266:42118; canonical family TABLE-005.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Run | Run number, unique and increasing per project | Integer, shown as #n | Exact renderer UNRESOLVED; observed label preserved |
| Commit | Exact Git revision SHA for run | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Branch | Branch the commit came from (pushed branch, or the branch picked for a manual run) | Branch name | Exact renderer UNRESOLVED; observed label preserved |
| Duration | Total run time from start to finish, including Cleanup | Duration | Units/format sample observed, canonical precision unresolved |
| Status | Queued / Running, then one final outcome: Passed, Policy blocked, Compile failed, Test failed, Cancelled, Execution error (§5.4) | Enum | Exact renderer UNRESOLVED; observed label preserved |
| Author · Trigger | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Started | Time the run started | Timestamp | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | pipeline_runs with configuration/stage summary |
| query | Observed run/commit/author search, status/branch/date controls; matching semantics unresolved |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | M1 run detail updates live; list/other table refresh cadence UNRESOLVED |
| observed_toolbar_footer | ["Search runs, commits or authors\u2026", "All statuses", "Showing 1\u20138 of 8 runs", "Results per page:", "Page 1 of 1"] |
| source | §§5.3–5.4 pp6–7; header 5266:42118; current page 5266:42089 |
| missing_columns | Approval (Not needed / Pending / Approved / Rejected) — run-level value, §10.1 (GAP-M1-018) |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-006 — Immutable compiled outputs

Frame 5266:42326; header 5266:42366; canonical family TABLE-006.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Contract / source | Contract name and its source file | Text | Exact renderer UNRESOLVED; observed label preserved |
| Compiled JSON | Saved Hardhat artifact file (ABI + bytecode); never changes | File reference | Exact renderer UNRESOLVED; observed label preserved |
| Compiler | solc version used for this build | Version text | Exact renderer UNRESOLVED; observed label preserved |
| Validation | TO CHANGE: show the source run's outcome + approval (run-level, §10.1). Artifacts have no status of their own (GAP-M1-026) | Run state chip | Exact renderer UNRESOLVED; observed label preserved |
| Generated | Time the artifact was saved in the Build stage | Timestamp | Exact renderer UNRESOLVED; observed label preserved |
| Details | Open artifact detail | Row action | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | artifacts joined to source run |
| query | Artifact search and run grouping observed. Status filter must filter by source-run state or Kind; artifacts have no lifecycle of their own (§10.1) |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "I5266:42367;4963:785", "label": "View record \u2192", "destination": "5266:45881"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §5.5 p7; header 5266:42366; current page 5266:42326 |
| missing_columns | Kind (Deployable / Test only) (GAP-M1-004). The 'Validation' column must become the source run's outcome + approval chip, not an artifact status (GAP-M1-026) |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-007 — Webhook deliveries

Frame 5266:42403; header 5548:52279; canonical family TABLE-007.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Delivery | GitHub X-GitHub-Delivery ID; the same ID arriving again is a duplicate | Identifier | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Event | GitHub webhook event type (push) | Enum | Exact renderer UNRESOLVED; observed label preserved |
| Commit | Head commit SHA of the push | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Branch | Branch pushed to; only trigger branches create runs | Branch name | Exact renderer UNRESOLVED; observed label preserved |
| Received (UTC) | Time ChainOps received the delivery | Timestamp (UTC) | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Run | Run created by this delivery, or 'No run created' | Run reference | Exact renderer UNRESOLVED; observed label preserved |
| Result | Accepted · Duplicate ignored · Invalid signature · Ignored (not a trigger branch) | Enum | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | webhook_deliveries |
| query | Delivery result history. Result values: Accepted, Duplicate ignored (same X-GitHub-Delivery ID received again), Invalid signature, Ignored (not a trigger branch). Sample duplicate row uses a different ID (GAP-M1-024) |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §5.3 p6; header 5548:52279; current page 5266:42403 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-008 — Cross-scan findings

Frame 5266:42530; header 5266:42588; canonical family TABLE-008.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| ID | Finding identifier | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Title | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Contract | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Severity | Rule/alert Critical/Warning/Info; finding severity governed by analyzer normalization | Context-specific enum | Exact renderer UNRESOLVED; observed label preserved |
| Status | Finding presence New/Still present/Fixed versus acknowledged risk; overlap unresolved | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| First seen | Reference to finding first-seen run or latest scan, preserving original revision | Run/scan reference | Observed run/scan label; exact renderer unresolved |
| Last scan | Reference to finding first-seen run or latest scan, preserving original revision | Run/scan reference | Observed run/scan label; exact renderer unresolved |

| Behavior | Contract |
| --- | --- |
| data_source | findings with scan/run references |
| query | Filters required; exact fields except observed status/severity/contract/scan unresolved |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search findings\u2026", "All statuses", "All severities", "All contracts", "Showing 1\u201310 of 10 findings", "Results per page:", "Page 1 of 1"] |
| source | §8.2 pp15–16; header 5266:42588; current page 5266:42530 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-009 — Run approval queue

Frame 5266:43138; header 5266:43169; canonical family TABLE-009.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Pipeline run | UNRESOLVED meaning for observed column Pipeline run | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Status | Run approval Not needed/Pending/Approved/Rejected; queue Pending/Approved/Rejected | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Decided by | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Decided at | UNRESOLVED meaning for observed column Decided at | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Note | Source-specific Note evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Action | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | pipeline_runs + policy_results + approvals |
| query | Pending/Approved/Rejected filters, main-branch policy-passed runs; non-main decision unresolved |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "I5266:43170;4963:261", "label": "Review", "destination": "5266:43172"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search runs, commits or people\u2026", "Showing 1\u20136 of 6 approvals", "Results per page:", "Page 1 of 1"] |
| source | §8.4 p16; header 5266:43169; current page 5266:43138 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-010 — Review stage evidence

Frame 5266:43172; header 5512:13395; canonical family TABLE-010.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Check | Source-specific Check evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Result | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Details | Source-specific Details evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Duration | Elapsed execution/stage duration | Duration | Units/format sample observed, canonical precision unresolved |
| Evidence | Source-specific Evidence evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | pipeline_stages/run logs and M4 evidence |
| query | Read exact run; no confirmed independent table query controls |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "I5512:13409;4963:397", "label": "View build logs \u2192", "destination": "5266:42244"}, {"node": "I5512:13417;4963:389", "label": "View test logs \u2192", "destination": "5266:42285"}, {"node": "I5512:13425;4963:397", "label": "View findings \u2192", "destination": "5266:42486"}, {"node": "I5512:13433;4963:389", "label": "View policy \u2192", "destination": "5531:13238"}, {"node": "5266:43239", "label": "View artifact \u2192", "destination": "5266:45881"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §8.4 p16; header 5512:13395; current page 5266:43172 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-011 — Shared audit events

Frame 5266:43356; header 5266:43387; canonical family TABLE-011.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Actor | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Event | Subscribed ABI events for watcher or decoded indexed event name | Event signatures/list or event-name text | Exact renderer UNRESOLVED; observed label preserved |
| Resource | UNRESOLVED meaning for observed column Resource | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Project | UNRESOLVED meaning for observed column Project | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
|  | Scoped row action/evidence/resource navigation | Control/reference, not a persistent business field | Use actual prototype row in Interaction-Matrix; dynamic destination not established by sample reuse |

| Behavior | Contract |
| --- | --- |
| data_source | audit_events |
| query | Search; actor/event/project/date filters required; syntax unspecified |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | M5 Org Owner/Admin/PM audit scope per §3; Developer no audit right |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search audit events\u2026", "Results per page:", "Page 1 of 1"] |
| source | §9.8 p18; header 5266:43387; current page 5266:43356 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-012 — Release evidence trail

Frame 5266:43404; header I5993:16121;5993:629; canonical family TABLE-012.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Step | Source-specific Step evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |
| Actor / tool | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Link | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | Original run/build/test/scan/policy/approval/tx/Registry/monitoring owner records |
| query | Links exact evidence; export format unresolved |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "5266:43455", "label": "View onchain record \u2192", "destination": "5266:44006"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §9.9 p18; header I5993:16121;5993:629; current page 5266:43404 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-013 — Deployment attempts

Frame 5266:43456; header 5266:43490; canonical family TABLE-013.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Revision | Run/commit reference for attempt | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Transaction | Deployment/event transaction reference | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Status | Submitted/Pending, Confirmed, Failed, Unknown; alias/timing unresolved | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Requested by | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Date & time | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | Exact renderer UNRESOLVED; observed label preserved |
| Actions | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | deployments + transactions + run/artifact/environment |
| query | Observed search tx/contract/version and network/status/date; query semantics unresolved |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search by transaction, contract or version\u2026", "All networks", "All statuses", "Showing 1\u20135 of 5 deployments", "Results per page:", "Page 1 of 1"] |
| source | §6.4 p9; header 5266:43490; current page 5266:43456 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-014 — Confirmed contract Registry

Frame 5266:44090; header 5266:44124; canonical family TABLE-014.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Name | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Version | UNRESOLVED meaning for observed column Version | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Address | Contract address on recorded network | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Network | Recorded allowed chain/environment context | Local Hardhat/Sepolia or environment reference | Context must not be inferred from address alone |
| Monitoring | M3 operational health, not contract security | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Active/Superseded/Local network reset; reset precedence unresolved | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Linked Release | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | registry_entries + deployment/artifact |
| query | Observed name/address/version search + network/contract/status filters; exact query semantics unresolved |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search by name, address or version\u2026", "All networks", "All contracts", "All statuses", "Showing 1\u20133 of 3 contracts", "Results per page:", "Page 1 of 1"] |
| source | §6.5 p9; header 5266:44124; current page 5266:44090 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-015 — Registry contract recent events

Frame 5266:44173; header 5573:12982; canonical family TABLE-015.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Event | Subscribed ABI events for watcher or decoded indexed event name | Event signatures/list or event-name text | Exact renderer UNRESOLVED; observed label preserved |
| Transaction | Deployment/event transaction reference | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Decoded data | ABI-decoded fields using applicable source ABI | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Block | Last successfully indexed block for watcher, or source event block number | Nonnegative chain block height (DERIVED) | Integer display; aggregation/confirmation boundary unresolved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | M3 valid contract_events via M2 Registry context |
| query | M3 event evidence filtered to Registry contract; exact embedded refresh unresolved |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "5266:44226", "label": "View in Monitoring \u2192", "destination": "5266:44244"}, {"node": "5573:12980", "label": "View all events \u2192", "destination": "5965:3125"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §6.5 p9; §7.3 pp11–12; header 5573:12982; current page 5266:44173 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-016 — Monitored contracts

Frame 5266:44244; header 5526:13294; canonical family TABLE-016.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Contract | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Events | Subscribed ABI events for watcher or decoded indexed event name | Event signatures/list or event-name text | Exact renderer UNRESOLVED; observed label preserved |
| Address | Contract address on recorded network | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Network | Recorded allowed chain/environment context | Local Hardhat/Sepolia or environment reference | Context must not be inferred from address alone |
| Last indexed block | Last successfully indexed block for watcher, or source event block number | Nonnegative chain block height (DERIVED) | Integer display; aggregation/confirmation boundary unresolved |
| Status | Watcher Starting/Active/Lagging/Paused/Disconnected/Error | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Action | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | watchers + subscriptions + Registry + cursor |
| query | Selected network; per-watcher last successful block; aggregate lag independent |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "5266:44403", "label": "View all \u2192", "destination": "5266:44568"}, {"node": "I5526:13295;5519:13204", "label": "Configure \u2192", "destination": "5266:44638"}, {"node": "5266:44419", "label": "View all \u2192", "destination": "5266:45989"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | No watchers configured explicitly required for Watchers overview card; exact table empty text unresolved |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | Overview uses collected M3 data; exact display refresh transport/cadence unresolved |
| observed_toolbar_footer | [] |
| source | §7.2 p11; header 5526:13294; current page 5266:44244 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-017 — Recent watcher operational failures

Frame 5266:44244; header 5526:13299; canonical family TABLE-017.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Contract | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Failure | Specific operational failure type and incident identity | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Incident Error/Retrying/Recovered | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Last seen (UTC) | UNRESOLVED meaning for observed column Last seen (UTC) | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Action | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | watcher_failures with Registry contract |
| query | Recent incidents and View All history; status separate from watcher |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "5266:44403", "label": "View all \u2192", "destination": "5266:44568"}, {"node": "I5526:13295;5519:13204", "label": "Configure \u2192", "destination": "5266:44638"}, {"node": "5266:44419", "label": "View all \u2192", "destination": "5266:45989"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | Overview uses collected M3 data; exact display refresh transport/cadence unresolved |
| observed_toolbar_footer | [] |
| source | §§7.2/7.4 pp11–13; header 5526:13299; current page 5266:44244 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-018 — Indexed blockchain events

Frame 5266:44437; header 5266:44482; canonical family TABLE-018.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Event | Subscribed ABI events for watcher or decoded indexed event name | Event signatures/list or event-name text | Exact renderer UNRESOLVED; observed label preserved |
| Contract | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Transaction Hash | Original blockchain transaction identity | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Block | Last successfully indexed block for watcher, or source event block number | Nonnegative chain block height (DERIVED) | Integer display; aggregation/confirmation boundary unresolved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | valid contract_events + Registry |
| query | Search event name/tx hash; contract/event type/network/date filters required |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | Selected or filtered event CSV supported; selection widget/precedence unresolved |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | Live display refresh toggle required for event list; background watcher continues (SPEC-CONFIRMED) |
| observed_toolbar_footer | ["Export CSV", "\u25cf Live", "Search events or transactions\u2026", "All contracts", "All contracts \u2304", "Showing 1\u201310 of 248 events", "Results per page:", "Page 1 of 25"] |
| source | §7.3 pp11–12; header 5266:44482; current page 5266:44437 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-019 — Configured watchers

Frame 5266:44568; header 5520:13233; canonical family TABLE-019.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Contract | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Events | Subscribed ABI events for watcher or decoded indexed event name | Event signatures/list or event-name text | Exact renderer UNRESOLVED; observed label preserved |
| Address | Contract address on recorded network | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Network | Recorded allowed chain/environment context | Local Hardhat/Sepolia or environment reference | Context must not be inferred from address alone |
| Last indexed block | Last successfully indexed block for watcher, or source event block number | Nonnegative chain block height (DERIVED) | Integer display; aggregation/confirmation boundary unresolved |
| Status | Watcher Starting/Active/Lagging/Paused/Disconnected/Error | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Action | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | watchers + subscriptions + Registry |
| query | Status describes monitoring operation; exact query controls not specified |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "I5520:13241;5519:13204", "label": "Configure \u2192", "destination": "5266:44638"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | No watchers configured explicitly required for Watchers overview card; exact table empty text unresolved |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | Overview uses collected M3 data; exact display refresh transport/cadence unresolved |
| observed_toolbar_footer | ["Search contracts or addresses\u2026", "All networks", "All statuses", "Showing 1\u20133 of 3 watchers", "Results per page:", "Page 1 of 1"] |
| source | §7.1 pp9–11; header 5520:13233; current page 5266:44568 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-020 — Activity alert inbox

Frame 5266:44816; header I5993:16201;5993:785; canonical family TABLE-020.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Severity | Rule/alert Critical/Warning/Info; finding severity governed by analyzer normalization | Context-specific enum | Exact renderer UNRESOLVED; observed label preserved |
| Alert | UNRESOLVED meaning for observed column Alert | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Source | Origin rule, tool or supporting requirement appropriate to table | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Contract / target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Last triggered | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | Exact renderer UNRESOLVED; observed label preserved |
| Status | Activity Open/Acknowledged/Resolved; reopen returns Open | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | alerts + source rule + target/evidence |
| query | Search and severity/rule type/contract/status/time filters; All/Open/Acknowledged/Resolved tabs |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search alerts\u2026", "All severities", "Showing 1\u20136 of 6 alerts", "Results per page:", "Page 1 of 1"] |
| source | §7.6 pp14–15; header I5993:16201;5993:785; current page 5266:44816 |
| missing_columns | Occurrences required by §7.6 p14, missing observed header |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-021 — Alert rules

Frame 5266:44860; header I5993:16321;5993:1041; canonical family TABLE-021.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Type | Build plain/secret or Event/Transaction according to dataset | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Name | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Condition | Typed Event/Transaction predicate; formula semantics need decision | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Channel | Current In-app delivery; Email future | Delivery-channel selection | Exact renderer UNRESOLVED; observed label preserved |
| Status | Rule enabled/disabled; not activity-alert lifecycle | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | alert_rules + Registry; typed params |
| query | Event/Transaction only; current In-app only; extra type/channel tabs design discrepancy |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20138 of 8 rules", "Results per page:", "Page 1 of 1"] |
| source | §7.5 pp13–14; header I5993:16321;5993:1041; current page 5266:44860 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-022 — Pending accepted/project invitations

Frame 5266:45295; header 5266:45331; canonical family TABLE-022.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Email | Invited/member account email | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Project role | Organization role distinct from per-project PM/Developer; invitation role bound to scope | Fixed role enum / scope reference | No legacy Security Reviewer/Operations/combined role as valid choice |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | invitations/project_members |
| query | Pending invitations listed; no access until acceptance |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §9.5 p17; header 5266:45331; current page 5266:45295 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-023 — Immutable compiled outputs

Frame 5266:45716; header 5266:45760; canonical family TABLE-006.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| CONTRACT / SOURCE | Contract name and its source file | Text | Exact renderer UNRESOLVED; observed label preserved |
| COMPILED JSON | Saved Hardhat artifact file (ABI + bytecode); never changes | File reference | Exact renderer UNRESOLVED; observed label preserved |
| COMPILER | solc version used for this build | Version text | Exact renderer UNRESOLVED; observed label preserved |
| VALIDATION | TO CHANGE: show the source run's outcome + approval (run-level, §10.1). Artifacts have no status of their own (GAP-M1-026) | Run state chip | Exact renderer UNRESOLVED; observed label preserved |
| GENERATED | Time the artifact was saved in the Build stage | Timestamp | Exact renderer UNRESOLVED; observed label preserved |
| DETAILS | Open artifact detail | Row action | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | artifacts joined to source run |
| query | Artifact search and run grouping observed. Status filter must filter by source-run state or Kind; artifacts have no lifecycle of their own (§10.1) |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "5266:45764", "label": "View run #128 \u2192", "destination": "5266:42203"}, {"node": "I5266:45765;4963:785", "label": "View record \u2192", "destination": "5266:45881"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search contract, source, JSON or commit\u2026", "All statuses", "Showing 1\u20135 of 24 artifacts", "Results per page:", "Page 1 of 5"] |
| source | §5.5 p7; header 5266:45760; current page 5266:45716 |
| missing_columns | Kind (Deployable / Test only) (GAP-M1-004). The 'Validation' column must become the source run's outcome + approval chip, not an artifact status (GAP-M1-026) |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-024 — Recent watcher operational failures

Frame 5266:45989; header 5520:13311; canonical family TABLE-017.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Contract | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Failure | Specific operational failure type and incident identity | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Incident Error/Retrying/Recovered | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Last seen (UTC) | UNRESOLVED meaning for observed column Last seen (UTC) | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Action | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | watcher_failures with Registry contract |
| query | Recent incidents and View All history; status separate from watcher |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "I5266:46020;4963:825", "label": "View", "destination": "5869:13365"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | Overview uses collected M3 data; exact display refresh transport/cadence unresolved |
| observed_toolbar_footer | ["Search failures or contracts\u2026", "All contracts", "All statuses", "Showing 1\u20134 of 4 failures", "Results per page:", "Page 1 of 1"] |
| source | §§7.2/7.4 pp11–13; header 5520:13311; current page 5266:45989 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-025 — Versioned policy evaluation evidence

Frame 5531:13238; header 5531:13275; canonical family TABLE-025.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Rule | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Requirement | Source-specific Requirement evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Result | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Evidence | Source-specific Evidence evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Source | Origin rule, tool or supporting requirement appropriate to table | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Link | Scoped row action/evidence/resource navigation | Control/reference, not a persistent business field | Use actual prototype row in Interaction-Matrix; dynamic destination not established by sample reuse |

| Behavior | Contract |
| --- | --- |
| data_source | policy_results + release_policies + referenced run evidence |
| query | Exact rule result/evidence; no confirmed independent pagination |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "I5531:13276;4963:389", "label": "View build logs \u2192", "destination": "5266:42244"}, {"node": "I5531:13277;4963:397", "label": "View test logs \u2192", "destination": "5266:42285"}, {"node": "I5531:13278;4963:389", "label": "View findings \u2192", "destination": "5266:42486"}, {"node": "I5531:13279;4963:397", "label": "View findings \u2192", "destination": "5266:42486"}, {"node": "I5531:13281;4963:397", "label": "View approval \u2192", "destination": "5266:43172"}, {"node": "5531:13303", "label": "View release policy \u2192", "destination": "5266:42989"}, {"node": "5531:13313", "label": "View artifact \u2192", "destination": "5266:45881"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §8.3 p16; header 5531:13275; current page 5531:13238 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-026 — Run-bound security scans

Frame 5562:52438; header 5562:52472; canonical family TABLE-026.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Pipeline run | UNRESOLVED meaning for observed column Pipeline run | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Status | Scan execution status separate from findings; policy Allowed/Review required/Blocked | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Revision | Run/commit reference for attempt | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Findings | UNRESOLVED meaning for observed column Findings | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Policy result | Exact-run versioned policy Allowed/Review required/Blocked; separate from scan, outcome and approval | Policy decision enum | Do not render as artifact approval or mutable execution outcome |
| vs previous scan | UNRESOLVED meaning for observed column vs previous scan | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Scanned (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |

| Behavior | Contract |
| --- | --- |
| data_source | security_scans + run + finding comparison + policy |
| query | Vs previous scan and detail; failed scan not zero clean findings |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search runs or commits\u2026", "All statuses", "Showing 1\u20135 of 5 scans", "Results per page:", "Page 1 of 1"] |
| source | §8.1–8.2 p15; header 5562:52472; current page 5562:52438 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-027 — Findings in a scan

Frame 5562:52959; header 5562:52996; canonical family TABLE-027.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Title | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Finding | Source-specific Finding evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Severity | Rule/alert Critical/Warning/Info; finding severity governed by analyzer normalization | Context-specific enum | Exact renderer UNRESOLVED; observed label preserved |
| Location | Source-specific Location evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| In this scan | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | findings + successful scan association |
| query | Exact revision finding locations; historical correlation open |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "5562:53024", "label": "View release policy \u2192", "destination": "5266:42989"}, {"node": "5562:53034", "label": "View all findings \u2192", "destination": "5266:42530"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §8.1–8.2 pp15–16; header 5562:52996; current page 5562:52959 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-028 — Registry contract recent events

Frame 5965:3125; header 5965:3210; canonical family TABLE-015.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Event | Subscribed ABI events for watcher or decoded indexed event name | Event signatures/list or event-name text | Exact renderer UNRESOLVED; observed label preserved |
| Transaction | Deployment/event transaction reference | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Decoded data | ABI-decoded fields using applicable source ABI | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Block | Last successfully indexed block for watcher, or source event block number | Nonnegative chain block height (DERIVED) | Integer display; aggregation/confirmation boundary unresolved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | M3 valid contract_events via M2 Registry context |
| query | M3 event evidence filtered to Registry contract; exact embedded refresh unresolved |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "5965:3208", "label": "View all events \u2192", "destination": "5266:44437"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §6.5 p9; §7.3 pp11–12; header 5965:3210; current page 5965:3125 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-029 — empty header candidate

Observed node 5965:3300 in 5965:3215 has no resolved labels. Retained as evidence; a real data-table contract is not fabricated.

## TABLE-030 — Confirmed contract Registry

Frame 5965:3215; header 5965:3305; canonical family TABLE-014.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Name | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Version | UNRESOLVED meaning for observed column Version | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Address | Contract address on recorded network | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Network | Recorded allowed chain/environment context | Local Hardhat/Sepolia or environment reference | Context must not be inferred from address alone |
| Monitoring | M3 operational health, not contract security | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Active/Superseded/Local network reset; reset precedence unresolved | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Linked Release | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | registry_entries + deployment/artifact |
| query | Observed name/address/version search + network/contract/status filters; exact query semantics unresolved |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §6.5 p9; header 5965:3305; current page 5965:3215 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-031 — Deployment run selection

Frame 5965:3869; header 5965:3903; canonical family TABLE-031.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Run | UNRESOLVED meaning for observed column Run | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Commit | Exact Git revision SHA for run | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Approval | Run approval and policy separate; every target needs an Approved run (Local may be auto-approved; Sepolia human-approved) (Updated Dec 2026 — RC-09, E-0224; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Message | Source-specific Message evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Policy | Exact-run versioned policy Allowed/Review required/Blocked; separate from scan, outcome and approval | Policy decision enum | Do not render as artifact approval or mutable execution outcome |
| Approved (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |

| Behavior | Contract |
| --- | --- |
| data_source | pipeline_runs + policy_results + approvals |
| query | Target-dependent eligibility; universal approved-only is discrepancy |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "5965:3900", "label": "View approvals \u2192", "destination": "5266:43138"}, {"node": "5965:3910", "label": "View build artifacts \u2192", "destination": "5266:45716"}, {"node": "I5965:3914;4963:389", "label": "View \u2192", "destination": "5266:45881"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §6.2 p8; §10.1 p19; header 5965:3903; current page 5965:3869 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-032 — Deployment artifact selection

Frame 5965:3869; header 5965:3913; canonical family TABLE-032.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Contract | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| File | Compiler/tool metadata or saved immutable artifact file reference | Version/metadata text or file reference | Exact renderer UNRESOLVED; observed label preserved |
| Size | Compiled artifact byte size | Byte count | Byte/KB conversion and rounding unresolved |
| SHA-256 | Immutable artifact fingerprint used again before signing | Identifier/hash string | Truncation may be design-observed; copy/full value and explorer path must preserve complete underlying identity; exact renderer unresolved |
| Validation | Deployable/Test only kind and source-run evidence; Validation sample not artifact approval | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | artifacts for chosen run |
| query | Deployable only; Test only never deploys |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [{"node": "5965:3900", "label": "View approvals \u2192", "destination": "5266:43138"}, {"node": "5965:3910", "label": "View build artifacts \u2192", "destination": "5266:45716"}, {"node": "I5965:3914;4963:389", "label": "View \u2192", "destination": "5266:45881"}] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §§5.5/6.2 pp7–8; header 5965:3913; current page 5965:3869 |
| missing_columns | Artifact kind Deployable/Test only missing from source sample |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-033 — Environment selection and funding

Frame 5965:3919; header 5965:3953; canonical family TABLE-033.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Environment | Recorded allowed chain/environment context | Local Hardhat/Sepolia or environment reference | Context must not be inferred from address alone |
| Network | Recorded allowed chain/environment context | Local Hardhat/Sepolia or environment reference | Context must not be inferred from address alone |
| Confirmations | Required deployment confirmations: Local 1, Sepolia 2 | Block count | 1 or 2 according to supported environment baseline |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Deployer balance | Current environment wallet test ETH balance for funds gate | Chain amount; precision/unit rendering unresolved | Must distinguish RPC failure from zero; no JS float/storage choice implied |

| Behavior | Contract |
| --- | --- |
| data_source | M1 environments/wallet read capability |
| query | Allowed Local/Sepolia target; deploy rule missing from observed header |
| sorting | No confirmed sorting algorithm; explicit arrows remain source evidence only |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §6.2 p8; header 5965:3953; current page 5965:3919 |
| missing_columns | Deploy rule required by §6.2 p8, missing observed header |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-034 — Release evidence trail

Frame 5993:618; header 5993:629; canonical family TABLE-012.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Step | Source-specific Step evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |
| Actor / tool | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Link | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | Original run/build/test/scan/policy/approval/tx/Registry/monitoring owner records |
| query | Links exact evidence; export format unresolved |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §9.9 p18; header 5993:629; current page 5993:618 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-035 — Release evidence trail

Frame 5993:618; header 5993:646; canonical family TABLE-012.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Step | Source-specific Step evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |
| Actor / tool | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Link | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | Original run/build/test/scan/policy/approval/tx/Registry/monitoring owner records |
| query | Links exact evidence; export format unresolved |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §9.9 p18; header 5993:646; current page 5993:618 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-036 — Release evidence trail

Frame 5993:618; header 5993:663; canonical family TABLE-012.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Step | Source-specific Step evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |
| Actor / tool | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Link | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | Original run/build/test/scan/policy/approval/tx/Registry/monitoring owner records |
| query | Links exact evidence; export format unresolved |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §9.9 p18; header 5993:663; current page 5993:618 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-037 — Release evidence trail

Frame 5993:618; header 5993:680; canonical family TABLE-012.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Step | Source-specific Step evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |
| Actor / tool | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Link | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | Original run/build/test/scan/policy/approval/tx/Registry/monitoring owner records |
| query | Links exact evidence; export format unresolved |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §9.9 p18; header 5993:680; current page 5993:618 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-038 — Release evidence trail

Frame 5993:618; header 5993:697; canonical family TABLE-012.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Step | Source-specific Step evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |
| Actor / tool | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Link | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | Original run/build/test/scan/policy/approval/tx/Registry/monitoring owner records |
| query | Links exact evidence; export format unresolved |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §9.9 p18; header 5993:697; current page 5993:618 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-039 — Release evidence trail

Frame 5993:618; header 5993:714; canonical family TABLE-012.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Step | Source-specific Step evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |
| Actor / tool | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Link | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | Original run/build/test/scan/policy/approval/tx/Registry/monitoring owner records |
| query | Links exact evidence; export format unresolved |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §9.9 p18; header 5993:714; current page 5993:618 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-040 — Release evidence trail

Frame 5993:618; header 5993:731; canonical family TABLE-012.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Time (UTC) | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | UTC explicitly observed in header; exact timestamp string format UNRESOLVED |
| Step | Source-specific Step evidence, preserving record identity and original owner | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Status | Scoped source record status/evaluation; exact enum UNRESOLVED | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Details | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |
| Actor / tool | Attributable identity, system/tool or Manual/push trigger appropriate to record | Actor reference + display text | System actor/redaction mapping unresolved |
| Link | Scoped row navigation or evidence action | Resource/control reference | Use observed interaction destination; no runtime dynamic route inferred |

| Behavior | Contract |
| --- | --- |
| data_source | Original run/build/test/scan/policy/approval/tx/Registry/monitoring owner records |
| query | Links exact evidence; export format unresolved |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | [] |
| source | §9.9 p18; header 5993:731; current page 5993:618 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-041 — Activity alert inbox

Frame 5993:738; header 5993:785; canonical family TABLE-020.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Severity | Rule/alert Critical/Warning/Info; finding severity governed by analyzer normalization | Context-specific enum | Exact renderer UNRESOLVED; observed label preserved |
| Alert | UNRESOLVED meaning for observed column Alert | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Source | Origin rule, tool or supporting requirement appropriate to table | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Contract / target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Last triggered | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | Exact renderer UNRESOLVED; observed label preserved |
| Status | Activity Open/Acknowledged/Resolved; reopen returns Open | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | alerts + source rule + target/evidence |
| query | Search and severity/rule type/contract/status/time filters; All/Open/Acknowledged/Resolved tabs |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search alerts\u2026", "All severities", "Showing 1\u20136 of 6 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20134 of 4 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20131 of 1 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20131 of 1 alerts", "Results per page:", "Page 1 of 1"] |
| source | §7.6 pp14–15; header 5993:785; current page 5993:738 |
| missing_columns | Occurrences required by §7.6 p14, missing observed header |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-042 — Activity alert inbox

Frame 5993:738; header 5993:862; canonical family TABLE-020.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Severity | Rule/alert Critical/Warning/Info; finding severity governed by analyzer normalization | Context-specific enum | Exact renderer UNRESOLVED; observed label preserved |
| Alert | UNRESOLVED meaning for observed column Alert | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Source | Origin rule, tool or supporting requirement appropriate to table | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Contract / target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Last triggered | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | Exact renderer UNRESOLVED; observed label preserved |
| Status | Activity Open/Acknowledged/Resolved; reopen returns Open | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | alerts + source rule + target/evidence |
| query | Search and severity/rule type/contract/status/time filters; All/Open/Acknowledged/Resolved tabs |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search alerts\u2026", "All severities", "Showing 1\u20136 of 6 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20134 of 4 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20131 of 1 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20131 of 1 alerts", "Results per page:", "Page 1 of 1"] |
| source | §7.6 pp14–15; header 5993:862; current page 5993:738 |
| missing_columns | Occurrences required by §7.6 p14, missing observed header |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-043 — Activity alert inbox

Frame 5993:738; header 5993:918; canonical family TABLE-020.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Severity | Rule/alert Critical/Warning/Info; finding severity governed by analyzer normalization | Context-specific enum | Exact renderer UNRESOLVED; observed label preserved |
| Alert | UNRESOLVED meaning for observed column Alert | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Source | Origin rule, tool or supporting requirement appropriate to table | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Contract / target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Last triggered | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | Exact renderer UNRESOLVED; observed label preserved |
| Status | Activity Open/Acknowledged/Resolved; reopen returns Open | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | alerts + source rule + target/evidence |
| query | Search and severity/rule type/contract/status/time filters; All/Open/Acknowledged/Resolved tabs |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search alerts\u2026", "All severities", "Showing 1\u20136 of 6 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20134 of 4 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20131 of 1 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20131 of 1 alerts", "Results per page:", "Page 1 of 1"] |
| source | §7.6 pp14–15; header 5993:918; current page 5993:738 |
| missing_columns | Occurrences required by §7.6 p14, missing observed header |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-044 — Activity alert inbox

Frame 5993:738; header 5993:974; canonical family TABLE-020.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Severity | Rule/alert Critical/Warning/Info; finding severity governed by analyzer normalization | Context-specific enum | Exact renderer UNRESOLVED; observed label preserved |
| Alert | UNRESOLVED meaning for observed column Alert | UNRESOLVED | Exact renderer UNRESOLVED; observed label preserved |
| Source | Origin rule, tool or supporting requirement appropriate to table | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Contract / target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Last triggered | Record occurrence/evaluation time or source-run link as column names indicate | Timestamp or run reference depending named field; first/last finding references must preserve run identity | Exact renderer UNRESOLVED; observed label preserved |
| Status | Activity Open/Acknowledged/Resolved; reopen returns Open | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | alerts + source rule + target/evidence |
| query | Search and severity/rule type/contract/status/time filters; All/Open/Acknowledged/Resolved tabs |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search alerts\u2026", "All severities", "Showing 1\u20136 of 6 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20134 of 4 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20131 of 1 alerts", "Results per page:", "Page 1 of 1", "Search alerts\u2026", "All severities", "Showing 1\u20131 of 1 alerts", "Results per page:", "Page 1 of 1"] |
| source | §7.6 pp14–15; header 5993:974; current page 5993:738 |
| missing_columns | Occurrences required by §7.6 p14, missing observed header |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-045 — Alert rules

Frame 5993:1003; header 5993:1041; canonical family TABLE-021.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Type | Build plain/secret or Event/Transaction according to dataset | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Name | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Condition | Typed Event/Transaction predicate; formula semantics need decision | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Channel | Current In-app delivery; Email future | Delivery-channel selection | Exact renderer UNRESOLVED; observed label preserved |
| Status | Rule enabled/disabled; not activity-alert lifecycle | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | alert_rules + Registry; typed params |
| query | Event/Transaction only; current In-app only; extra type/channel tabs design discrepancy |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20138 of 8 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20134 of 4 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20134 of 4 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 0 of 0 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 0 of 0 rules", "Results per page:", "Page 1 of 1"] |
| source | §7.5 pp13–14; header 5993:1041; current page 5993:1003 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-046 — Alert rules

Frame 5993:1003; header 5993:1148; canonical family TABLE-021.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Type | Build plain/secret or Event/Transaction according to dataset | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Name | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Condition | Typed Event/Transaction predicate; formula semantics need decision | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Channel | Current In-app delivery; Email future | Delivery-channel selection | Exact renderer UNRESOLVED; observed label preserved |
| Status | Rule enabled/disabled; not activity-alert lifecycle | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | alert_rules + Registry; typed params |
| query | Event/Transaction only; current In-app only; extra type/channel tabs design discrepancy |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20138 of 8 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20134 of 4 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20134 of 4 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 0 of 0 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 0 of 0 rules", "Results per page:", "Page 1 of 1"] |
| source | §7.5 pp13–14; header 5993:1148; current page 5993:1003 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-047 — Alert rules

Frame 5993:1003; header 5993:1234; canonical family TABLE-021.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Type | Build plain/secret or Event/Transaction according to dataset | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Name | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Condition | Typed Event/Transaction predicate; formula semantics need decision | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Channel | Current In-app delivery; Email future | Delivery-channel selection | Exact renderer UNRESOLVED; observed label preserved |
| Status | Rule enabled/disabled; not activity-alert lifecycle | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | alert_rules + Registry; typed params |
| query | Event/Transaction only; current In-app only; extra type/channel tabs design discrepancy |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20138 of 8 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20134 of 4 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20134 of 4 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 0 of 0 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 0 of 0 rules", "Results per page:", "Page 1 of 1"] |
| source | §7.5 pp13–14; header 5993:1234; current page 5993:1003 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-048 — Alert rules

Frame 5993:1003; header 5993:1320; canonical family TABLE-021.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Type | Build plain/secret or Event/Transaction according to dataset | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Name | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Condition | Typed Event/Transaction predicate; formula semantics need decision | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Channel | Current In-app delivery; Email future | Delivery-channel selection | Exact renderer UNRESOLVED; observed label preserved |
| Status | Rule enabled/disabled; not activity-alert lifecycle | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | alert_rules + Registry; typed params |
| query | Event/Transaction only; current In-app only; extra type/channel tabs design discrepancy |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20138 of 8 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20134 of 4 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20134 of 4 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 0 of 0 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 0 of 0 rules", "Results per page:", "Page 1 of 1"] |
| source | §7.5 pp13–14; header 5993:1320; current page 5993:1003 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |

## TABLE-049 — Alert rules

Frame 5993:1003; header 5993:1406; canonical family TABLE-021.

| Column | Meaning | Type | Display |
| --- | --- | --- | --- |
| Type | Build plain/secret or Event/Transaction according to dataset | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Name | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Condition | Typed Event/Transaction predicate; formula semantics need decision | Text/typed structured evidence or reference; exact schema unresolved | Exact renderer UNRESOLVED; observed label preserved |
| Target | Display name of scoped record/target | Text or entity reference | Exact renderer UNRESOLVED; observed label preserved |
| Channel | Current In-app delivery; Email future | Delivery-channel selection | Exact renderer UNRESOLVED; observed label preserved |
| Status | Rule enabled/disabled; not activity-alert lifecycle | Enum or evidence projection; exact storage schema unresolved | Exact renderer UNRESOLVED; observed label preserved |

| Behavior | Contract |
| --- | --- |
| data_source | alert_rules + Registry; typed params |
| query | Event/Transaction only; current In-app only; extra type/channel tabs design discrepancy |
| sorting | Sortable header affordance observed; comparator/direction/default/persistence UNRESOLVED |
| pagination | Only observed footer values below; allowed sizes/default/server pagination UNRESOLVED |
| row_actions | [] |
| selection | UNRESOLVED; selection not inferred from table appearance |
| empty_state | UNRESOLVED baseline presentation. PROPOSED: distinguish genuinely empty data from no filtered matches and failed reads. |
| loading | PROPOSED: request-pending feedback without fabricated rows; exact skeleton/retained-data policy unresolved |
| error | DERIVED: do not report failed/unavailable reads as an empty/synced/zero result; exact error/retry presentation unresolved |
| permissions | Scoped project access enforced by M5; operation-specific mutation permissions per action contract; organization inherited visibility unresolved |
| refresh | UNRESOLVED refresh policy; no auto-refresh inferred from populated sample |
| observed_toolbar_footer | ["Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20138 of 8 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20134 of 4 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 1\u20134 of 4 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 0 of 0 rules", "Results per page:", "Page 1 of 1", "Search rules, conditions or targets\u2026", "All statuses", "Showing 0 of 0 rules", "Results per page:", "Page 1 of 1"] |
| source | §7.5 pp13–14; header 5993:1406; current page 5993:1003 |
| missing_columns | No new missing column asserted |
| classification | FIGMA-OBSERVED headers/toolbar; SPEC-CONFIRMED datasets/query where cited; field type/meaning DERIVED; UI suggestions PROPOSED |
