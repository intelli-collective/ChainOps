# Figma changes — Member 1 — 2026-11-19

All changes are on page **ChainOps-Final-Nov-19** ([open page](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-22986)) in file `WS4Vdr0VXtoBYKx1FatKyX`. New screens sit in two rows under the heading "M1 · Added states (2026-11-19)" at the bottom of the page. Screenshots are in `screenshots/`.

**21 screens changed · 17 screens/dialogs added · 4 shared components changed or added.**

## Changed screens

| # | Screen | What changed | Gaps | Screenshot |
| --- | --- | --- | --- | --- |
| 04 | [04 · M5 · orgIntegrations](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-26884) | Org-level connection wording; shows 4 repositories granted; button is now 'Manage on GitHub ↗'. | GAP-M1-014 | [04-orgIntegrations.png](screenshots/04-orgIntegrations.png) |
| 05 | [05 · M5 · projectSettings (General)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-26908) | Default branch read-only 'from GitHub'; Automated dependency updates removed. | GAP-M1-003; GAP-M5-006 | [05-projectSettings-general.png](screenshots/05-projectSettings-general.png) |
| 05i | [05 · M5 · projectSettings / integrations](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-26987) | Removed 'Change repository' and 'Test webhook'; repository shown as fixed; one app-level webhook wording. | GAP-M1-038; GAP-M1-039 | [05-projectSettings-integrations.png](screenshots/05-projectSettings-integrations.png) |
| 13 | [13 · M5 · projectReview](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23580) | Creator is Org Admin added as PM; six-stage pipeline line; Run #1 note; old roles replaced with Developer / PM. Create project now opens Run #1. | GAP-M1-016; GAP-M1-017; GAP-M1-010 | [13-projectReview.png](screenshots/13-projectReview.png) |
| 15 | [15 · M5 · dashboard](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23623) | Recent pipeline runs now match the runs list (#132–#128). | GAP-M1-019 | [15-dashboard.png](screenshots/15-dashboard.png) |
| 16 | [16 · M1 · environments (renamed from M5)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23732) | Local Hardhat: RPC shown as fixed built-in node, Replace key removed; Sepolia key wording; Replace key opens confirm; self-linking breadcrumb removed. | GAP-M1-002; GAP-M1-030; GAP-M1-031 | [16-environments.png](screenshots/16-environments.png) |
| 16a | [16a · M1 · addEnvironment (renamed from M5)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-28140) | Import-key option removed; new wallet balance 0; all 10 fields swapped to the standard Input component. | GAP-M1-001; GAP-M1-032; GAP-M1-034 | [16a-addEnvironment-sepolia.png](screenshots/16a-addEnvironment-sepolia.png) |
| 17 | [17 · M1 · envVars (renamed from M5)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23825) | 'Used by' became 'Note (optional)'; SOLC_VERSION sample replaced; Add / Edit open the variable form. | GAP-M1-035; GAP-M1-037 | [17-envVars.png](screenshots/17-envVars.png) |
| 21 | [21 · M1 · repo (connected)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23989) | Connected state only: 'Installed on chainops-team', read-only org and default branch, 'Repo not listed? Configure on GitHub ↗'. | GAP-M1-003; GAP-M1-011; GAP-M1-012; GAP-M1-013 | [21-repo-connected.png](screenshots/21-repo-connected.png) |
| 22 | [22 · M1 · ciSetup](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24031) | Triggers field added (push to main, manual runs); six-stage line; first-run note. | GAP-M1-015; GAP-M1-010 | [22-ciSetup.png](screenshots/22-ciSetup.png) |
| 23 | [23 · M1 · runs](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24082) | Approval column; 10 runs #132–#123 incl. Running and Rejected; varied durations; 1–10 of 32; every row with its own detail screen is linked. | GAP-M1-005; GAP-M1-018; GAP-M1-019 | [23-runs.png](screenshots/23-runs.png) |
| 25 | [25 · M1 · running (#128)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24161) | Elapsed time and config version; Cleanup stage; Cancel run opens confirm. | GAP-M1-010; GAP-M1-022 | [25-running-128.png](screenshots/25-running-128.png) |
| 26 | [26 · M1 · passed (#128)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24196) | Header with config v3 and approval 1 of 2; summary shows Config v3; Re-run → queued run; Slither tile → scan detail; status chip link removed. | GAP-M1-020; GAP-M1-021 | [26-passed-128.png](screenshots/26-passed-128.png) |
| 27 | [27 · M1 · buildLogs](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24239) | Same header and buttons as 26; Cleanup stage. | GAP-M1-021; GAP-M1-010 | [27-buildLogs.png](screenshots/27-buildLogs.png) |
| 28 | [28 · M1 · testLogs](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24280) | Same header and buttons as 26; Cleanup stage. | GAP-M1-021; GAP-M1-010 | [28-testLogs.png](screenshots/28-testLogs.png) |
| 28b | [28b · M1 · pipelineArtifacts](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24321) | Same header as 26; Validation column became Kind (Escrow Deployable, MockToken Test only). | GAP-M1-004; GAP-M1-021 | [28b-pipelineArtifacts.png](screenshots/28b-pipelineArtifacts.png) |
| 29 | [29 · M1 · runFailed (#127)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24365) | Cleanup stage; back link wording matches other screens. | GAP-M1-010; GAP-M1-023 | [29-testFailed-127.png](screenshots/29-testFailed-127.png) |
| 32 | [32 · M1 · ciSettings](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24404) | Version line + history link; repository fixed and default branch read-only; Slither locked (M4 policy); duplicate row uses the same delivery ID; 'Not a trigger branch' row; Save → 32a. | GAP-M1-003; GAP-M1-007; GAP-M1-009; GAP-M1-024; GAP-M1-025 | [32-ciSettings.png](screenshots/32-ciSettings.png) |
| 76 | [76 · M1 · Build Artifacts — Project List](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-27253) | No artifact statuses: Kind column; group lines show the run's outcome + approval; totals match runs (5 artifacts). | GAP-M1-004; GAP-M1-026; GAP-M1-027 | [76-artifacts-list.png](screenshots/76-artifacts-list.png) |
| 76b | [76b · M1 · artifactsDashboard](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-27317) | Counters Artifacts / Deployable / Test only; 'Runs to act on'; #130 → Policy blocked detail. | GAP-M1-006; GAP-M1-026; GAP-M1-027 | [76b-artifacts-overview.png](screenshots/76b-artifacts-overview.png) |
| 77 | [77 · M1 · Build Artifacts — Artifact Summary](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-27418) | Kind and size fields; button labels (View JSON, View build-info, Open ABI / bytecode); eligibility per environment. | GAP-M1-028; GAP-M1-029 | [77-artifact-detail.png](screenshots/77-artifact-detail.png) |

## New screens and dialogs

| # | Screen | What changed | Gaps | Screenshot |
| --- | --- | --- | --- | --- |
| 04b | [04b · M1 · orgIntegrations · GitHub not connected](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-16929) | Not-connected state: Connect GitHub (Owner/Admin only). Links to 04. | GAP-M1-014 | [04b-orgIntegrations-not-connected.png](screenshots/04b-orgIntegrations-not-connected.png) |
| 05c | [05c · M1 · projectSettings / integrations · disconnected](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-16991) | Disconnected state: red status, webhook Paused, 'Reconnect on GitHub ↗' (links to 05i). | GAP-M1-040 | [05c-projectSettings-integrations-disconnected.png](screenshots/05c-projectSettings-integrations-disconnected.png) |
| 16b | [16b · M1 · addEnvironment · Local Hardhat](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17206) | Local variant: no RPC or key fields, Hardhat account #0, 1 confirmation, any passed run. | GAP-M1-033 | [16b-addEnvironment-local-hardhat.png](screenshots/16b-addEnvironment-local-hardhat.png) |
| 16c | [16c · M1 · environments · low balance / unreachable](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6067-17664) | Card states: Sepolia low balance (below 0.02 ETH) and Local RPC unreachable. | GAP-M1-031 | [16c-environments-low-balance-unreachable.png](screenshots/16c-environments-low-balance-unreachable.png) |
| 16d | [Dialog · Replace key · Sepolia Testnet](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17734) | Confirm: new address, old key retired, move leftover ETH by hand, blocked while a deployment is pending. | GAP-M1-008 | [16d-dialog-replace-key.png](screenshots/16d-dialog-replace-key.png) |
| 17a | [17a · M1 · envVars · Add / Edit variable](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17776) | Form: Name, Value, Note, Secret (can't be viewed again). | GAP-M1-036 | [17a-dialog-add-edit-variable.png](screenshots/17a-dialog-add-edit-variable.png) |
| 21b | [21b · M1 · repo · GitHub not connected](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6061-17955) | Not-connected state: Install GitHub App (Owner/Admin), others ask an admin. Install links to 21. | GAP-M1-011 | [21b-repo-github-not-connected.png](screenshots/21b-repo-github-not-connected.png) |
| 25b | [25b · M1 · firstRun (Run #1)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6062-16202) | Run #1 started on project creation, Manual by the creator, config v1. | GAP-M1-016 | [25b-first-run-1.png](screenshots/25b-first-run-1.png) |
| 25c | [25c · M1 · queuedRun (#132)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6062-16365) | Queued re-run waiting for #131; all stages Waiting. Every Re-run button lands here. | GAP-M1-041 | [25c-queued-132.png](screenshots/25c-queued-132.png) |
| 25d | [25d · M1 · running (#131)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6066-17414) | Running detail for row #131. | GAP-M1-005 | [25d-running-131.png](screenshots/25d-running-131.png) |
| 25e | [Dialog · Cancel run](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17715) | Cancel confirm (Keep running / Cancel run → 29c). | GAP-M1-022 | [25e-dialog-cancel-run.png](screenshots/25e-dialog-cancel-run.png) |
| 29b | [29b · M1 · runCompileFailed (#126)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6064-16127) | Compile failed: Build failed, later stages Not run, Cleanup complete, compiler error log. | GAP-M1-041 | [29b-compileFailed-126.png](screenshots/29b-compileFailed-126.png) |
| 29c | [29c · M1 · runCancelled (#125)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6064-16372) | Cancelled by Daniel Smith; Build stopped; who/when shown. | GAP-M1-041; GAP-M1-022 | [29c-cancelled-125.png](screenshots/29c-cancelled-125.png) |
| 29d | [29d · M1 · runExecutionError (#129)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6064-16618) | Execution error: commit no longer exists, Checkout error, nothing built. | GAP-M1-041 | [29d-executionError-129.png](screenshots/29d-executionError-129.png) |
| 29e | [29e · M1 · runPolicyBlocked (#130)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6064-16870) | Policy blocked: Policy stage blocked, not deployable, 'Open policy decision →' (36b). | GAP-M1-041; GAP-M1-006 | [29e-policyBlocked-130.png](screenshots/29e-policyBlocked-130.png) |
| 32a | [32a · M1 · ciSettings · saved (v4)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17417) | Saved state: 'Saved as v4 · running runs keep v3'. | GAP-M1-007 | [32a-ciSettings-saved-v4.png](screenshots/32a-ciSettings-saved-v4.png) |
| 32b | [32b · M1 · ciSettings · version history](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17834) | Version history v1–v4 with who/when/what. | GAP-M1-007 | [32b-dialog-version-history.png](screenshots/32b-dialog-version-history.png) |

## Shared components

| Component | What changed |
| --- | --- |
| [ChainOps / Pipeline stages / Connected steps](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5007-415) | Added a Cleanup stage to all three variants (Running, Passed, Failed). |
| [ChainOps / Tables / Pipeline Runs / Header / Sortable](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5040-634) | Added an Approval column. |
| [ChainOps / Tables / Pipeline Runs / Row](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=4964-106) | Added an Approval cell to both tone variants. |
| [ChainOps / Confirm dialog (new)](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17714) | New reusable confirm dialog built from the Delete Project popup; used for Cancel run and Replace key. |

The two runs-table components and the stage strip live on the **01 · Components** page, so the change also shows on the older copies of screens 23–29 (Nov-18, Dulmina, UI-Redesign and Light-mode pages). There the new Approval column shows "—" until those pages are updated or retired.

## Prototype links rewired

- 23 runs: each row opens its own run (#132 → 25c, #131 → 25d, #130 → 29e, #129 → 29d, #128 → 26, #127 → 29, #126 → 29b, #125 → 29c). #124 and #123 are unlinked.
- Every ↻ Re-run (26, 27, 28, 28b, 29, 29b–29e) → 25c queued re-run, instead of the manual-run form.
- Cancel run (25, 25b, 25c, 25d) → Cancel run dialog → 29c Cancelled.
- 13 Create project & send invites → 25b Run #1.
- Slither stage tile (26, 27, 28, 28b) → 34b scan detail. The 26 status chip no longer links anywhere.
- 29e Open policy decision → 36b policyDecision. 76b #130 → 29e. 32 webhook row d-1048 → 29e.
- 32 Save configuration → 32a. "View version history" (32, 32a) → 32b dialog.
- 16 Replace key (Sepolia) → Replace key dialog. The 16 breadcrumb no longer links to itself.
- 17 + Add variable / Edit → 17a dialog.
- 21b Install GitHub App → 21. 04b Connect GitHub → 04. 05c Reconnect → 05i.

## Still open

- **GAP-M1-005** — Rows #124 and #123 are left unlinked: they have no detail screen of their own.
- **GAP-M1-028** — View JSON / View build-info / Open ABI buttons have no destination screens yet.
- **GAP-M1-031** — Test connection still has no result state of its own.
- Node IDs in `Figma-Correction-Register.csv` still point to the Nov-18 page, where the problems were found. The new `fixed_on_nov19` column links to the fixed screens.
- Snapshot files (Screen-Inventory, Hierarchy, Text-Inventory, Interaction-Matrix…) still describe the Nov-18 page; re-export them from Nov-19.
