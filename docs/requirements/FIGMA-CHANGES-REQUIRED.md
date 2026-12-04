# Required Figma changes

Read-only assessment. Eight original discrepancy families were investigated against PDF and targeted live nodes; seven are direct functional/copy/prototype discrepancies, and GAP-M1-002 is a qualified endpoint-consumer ambiguity. Historical eight-record count is preserved, not misreported as eight unconditional backend bugs. No Figma edits occurred.

| ID / priority | Affected nodes | Observed design | Baseline / correction | Decision |
| --- | --- | --- | --- | --- |
| GAP-M1-001 / P1 | Nov-18 evidence: 5569:12758; I5581:12827;4542:7157 | Add environment offered Import an existing private key (write-only). | **Fixed on Nov-19:** [16a · Add Sepolia](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-28140) removes import and uses a generated wallet. Local uses the built-in account. | Decision D; design evidence only |
| GAP-M1-002 / P1 | Nov-18 evidence: 5266:41695; 5568:12811 | Local environment presented a loopback RPC. | **Fixed on Nov-19:** [16 · Environments](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23732) shows the fixed built-in RPC `hardhat-node:8545`. | Decision D; design evidence only |
| GAP-M2-001 / P1 | 5965:3869; 5965:3901 | Earlier review treated Local as not requiring approval; this is superseded by the agreed run-level approval model. The approved Pipeline Run is selected first; network is selected later and does not require a separate approval. | Keep run-level PM approval independent of network selection; retain separate policy/environment checks after target selection. | No new product decision for stated baseline correction; unresolved guard/layout details remain |
| GAP-M3-001 / P1 | 5266:44937; 5266:46127; 5266:46208; 5883:13520; 5266:44860; 5883:13514; 5266:46180; 5266:46289; 5883:13601 | Current alert rule UI offers Email notification and displays Email as an active channel. | Restrict current delivery UI to in-app or mark email as unavailable/future; do not implement it as mandatory scope. | No new product decision for stated baseline correction; unresolved guard/layout details remain |
| GAP-M3-002 / P1 | 5266:45204; 5266:45010; 5266:45037 | Resolved alert Reopen navigates to an Acknowledged sample rather than Open. | Reopen returns existing resolved activity alert to Open with history. No exact Open destination confirmed; current 5266:45010 says Acknowledged. Create/correct an Open specimen for future design task. | No new product decision for stated baseline correction; unresolved guard/layout details remain |
| GAP-M4-005 / P1 | 5266:43041; I5531:13281;4963:393 | Visible release policy says Required role: Security Reviewer and policy detail says 2 Security Reviewers. Final roles are PM/Developer and PM performs approvals. | Replace Security Reviewer with Project Manager/PM; preserve valid configured multi-approval count. | No new product decision for stated baseline correction; unresolved guard/layout details remain |
| GAP-M5-001 / P1 | Screens 09, 12, 31; [13 · Project review](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23580). Original Nov-18 evidence: 5266:41361; 5266:41488; 5266:41537; 5266:45295; I5266:41389;87:14; I5266:41390;87:14; I5266:41411;4963:141 | **Partly fixed on Nov-19:** screen 13 shows the creator as Org Admin → project PM and uses Developer / PM. Screens 09, 12 and 31 still show “Security Reviewer” and “Operations User”. | **F2 — Pending Figma fix:** update 09, 12 and 31 to organization Owner/Admin/Member and project PM/Developer, using permissions from the RBAC matrix. | Role model confirmed; no Figma edits made in this pass. |
| GAP-M5-002 / P1 | 5266:41488; 5266:41516 | Invite-step text says run initiators cannot approve their own runs. **Superseded Dec 2026:** self-approval is a per-project option (F7-B). | Keep the copy conditional on the project's self-approval option (Finalized frame 12 already does). (Updated Dec 2026 — RC-17, E-0330; previous wording in [Superseded-Wording](13-Reconciliation-2026-12/Superseded-Wording.md)) | No new product decision for stated baseline correction; unresolved guard/layout details remain |

**F1 — Pending team confirmation (High):** [16d · Replace key dialog](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17734) currently says “Not available while a deployment is pending”. Keep or revise this wording once DEC-M1-018 is decided. The guard is not an approved product rule yet.

## Prototype destinations

**F3 — Pending Figma fix (Medium):** [13 · Create project & send invites](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23580) currently opens [25b · Run #1](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6062-16202). Route it to [15 · Dashboard](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23623) instead. The dashboard shows Run #1 running; the Run #1 detail is reachable from it.

| Source | Observed target | Proposed correction | Confidence |
| --- | --- | --- | --- |
| 5266:40943 | NULL | No required target confirmed. PROPOSED remove accidental root reaction unless a specific intent is defined. Target: UNRESOLVED / remove accidental root action | High metadata/source/target existence; proposed replacement not a confirmed prototype |
| I5266:45690;4427:50559 | 4427:45538 | PROPOSED: toggle to current-page password-masked sign-in frame; do not submit credentials Target: 5266:41080 | High metadata/source/target existence; proposed replacement not a confirmed prototype |
| I5266:45690;4427:50561 | 4483:13687 | Required reset request purpose; proposed matching current-page frame Target: 5266:45691 | High metadata/source/target existence; proposed replacement not a confirmed prototype |
| I5266:45690;4427:50562 | 4427:45782 | PROPOSED demonstration after successful authorized sign-in; actual destination depends membership/onboarding Target: 5266:41305 | High metadata/source/target existence; proposed replacement not a confirmed prototype |
| I5266:45690;4427:50563 | 4427:45606 | Required account-create purpose; proposed current-page signup specimen; duplicate signup state 5266:41207 exists Target: 5266:41144 | High metadata/source/target existence; proposed replacement not a confirmed prototype |

The five route observations are metadata-verified, not interactively replayed. Additional original design gaps remain in [Figma-Gap-Analysis](03-UI-UX/Figma-Gap-Analysis.md): missing required rejection-reason state, required-approval-count control (Dec 2026: not needed — one decision per run; the Governance tab now carries the self-approval option), Local-reset/Paused/Starting states, event network/raw/block-hash fields, Occurrences and environment deploy-rule columns, context-mismatched run/event examples, and unconfirmed design scope. Implementing backend requirements does not automatically repair these design samples. Prioritize role/approval/deployment/key safety, then lifecycle destinations, then missing state/query/evidence coverage. (Updated Dec 2026 — RC-17, E-0364; previous wording in [Superseded-Wording](13-Reconciliation-2026-12/Superseded-Wording.md))

[Machine-readable discrepancy register](03-UI-UX/Figma-Correction-Register.csv) · [Prototype register](03-UI-UX/Prototype-Correction-Register.csv).

## Remaining Figma follow-ups

F1 and F2 remain pending above; F3 remains pending under Prototype destinations. The remaining items are recorded here only. No Figma edits or new exports were made.

| ID | Priority | Status | Follow-up |
| --- | --- | --- | --- |
| F4 | Medium | Pending | Remove “Retried 3 times” from [29d · Execution error](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6064-16618). DEC-M1-002 does not set a retry count. |
| F5 | Medium | Pending | Confirm or remove the copy in [16c · Low balance / RPC unreachable](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6067-17664) that says deploys are still allowed on low balance or blocked when the RPC is unreachable. |
| F6 | Medium | Pending | Regenerate [M1 Figma evidence](02-Modules/M1-Pipeline-and-Execution/Figma-Evidence.md) from the Nov-19 page. |
| F7 | Medium | Pending | Re-export Screen-Inventory, Hierarchy, Text-Inventory, Interaction-Matrix, Route-and-Destination-Matrix, Component-Inventory and Table-Inventory under [03-UI-UX](03-UI-UX/). |
| F8 | Low | Pending | Regenerate Nov-19 snapshots for [figma-nodes](12-Source-Evidence/figma-nodes.json), [m1-catalog](12-Source-Evidence/m1-catalog.json), [m1-frame-mapping](12-Source-Evidence/m1-frame-mapping.json) and [figma-page-children](12-Source-Evidence/figma-page-children.json). |
| F9 | Low | Superseded Dec 2026 | Was: leave screen 18's “1 of 2” and “—” unchanged. Now: “1 of 2” is a design-sync item (one decision per run, F7-024). See DEC-M4-006 and DEC-M4-008 in the [M4 decision notes](02-Modules/M4-Security-and-Governance/Open-Decisions.md). (Updated Dec 2026 — RC-17, E-0329; previous wording in [Superseded-Wording](13-Reconciliation-2026-12/Superseded-Wording.md)) |


## Design synchronization items — December 2026

Read-only list from the December 2026 reconciliation (Finalized page `6290:39578`, observed 1 Dec 2026). These are design-sync items, not new decisions; no Figma edits were made. CF-01 was decided as option A: the written decisions win.

| ID | Frames | Change | Basis |
| --- | --- | --- | --- |
| DS-01 | 05 · governance (`6800:22578`, `6800:22935`, `6800:23199`) | Remove "Require two approvals", the "Deployment approval" section and "Allow deployment self-approval"; change the access note to "Only the Project Manager can change these settings". Keep the run-approver list and "Allow self-approval". | F7-A, F7-D, C-42 rejected; owner decisions 30 Nov 2026 |
| DS-02 | 39 (`6290:41579`), 39 · own run (`6801:23125`), 36b | Remove "Each deployment request still needs its own Deployment Approval for Sepolia" and "1 of 2 / 2 of 2". | F7-A, F7-D |
| DS-03 | 36 · policy (`6290:41435`) | "Require human approval": Local Hardhat only, PM only, Sepolia always needs a human approval; remove "Require multiple approvals"; add the save-time reevaluation prompt. | C-44, Q-16, F7-C |
| DS-04 | 16, 16b, 16c | Local "Any passed run · No approval needed" → approved run required (automatic when human approval is off). | F7-A, C-44 |
| DS-05 | 16a, 16b | Remove the "Who can deploy *" field; show the read-only Deployment rules block. | Q-17, DEC-M1-020 |
| DS-06 | 51 · deployReview | "2 of 2 reviews recorded" → "Run approved". | F7-D |
| DS-07 | 15 · dashboard | "1 of 2 PM approvals" / "1 / 2 approvals"; "Latest validated candidate" rename (C-37); watcher states instead of Healthy/Degraded per contract (C-33). | F7-D, C-33, C-37 |
| DS-08 | 59, 61 | Watcher states instead of per-contract Healthy/Degraded. | C-33 |
| DS-09 | 09, 12, 31, 36b | Replace Security Reviewer / Operations User with PM/Developer; remove "workspace" on 13. | C-10, C-36 |
| DS-10 | 46, 77 | Remove the artifact "Validation ✓ Verified" column; reword "Verified". | C-14 |
| DS-11 | 05 integrations / danger zone | Default branch read-only; events "Push" only; remove "Automated dependency updates". | C-35 |
| DS-12 | Dialog · Remove member | Show the guard for removing the only PM of a project. | FR-M5-093 |
| DS-13 | Housekeeping | Two frames named "36 · M4 · policy"; 38 heading "Release Policies"; leftover test/archive/backup frames. | G-15 |
