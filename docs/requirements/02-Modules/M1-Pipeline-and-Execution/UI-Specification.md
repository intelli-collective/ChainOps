# M1 UI behavior specification

> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](../../03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).


**Sources:** the November 18 system specification, decisions A–J dated November 19, 2026, and the [November 19 design change log and screenshots](../../03-UI-UX/Figma-Changes-2026-11-19.md). The current design reference is [ChainOps-Final-Nov-19](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-22986), node `6052:22986` in file `WS4Vdr0VXtoBYKx1FatKyX`.

Observed content and prototype routes are evidence from the supplied export, not proof of working backend actions. Where observed copy conflicts with a confirmed rule, the rule takes precedence. [Figma evidence](Figma-Evidence.md) and the bulk snapshots remain historical November 18 records; unverified frame IDs are not carried forward as November 19 IDs.

## Source connection and project-wizard contributions

| Feature / frame | Observed content | Observed interaction | Required behavior / unresolved detail |
|---|---|---|---|
| M1.1.F01; [04 · Organization integrations](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-26884), [04b · Not connected](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-16929) | The organization connection shows four granted repositories and “Manage on GitHub ↗”; the disconnected state shows “Connect GitHub” for Owner/Admin. | 04b Connect GitHub → 04. | Org Owner/Admin manages the GitHub App connection. A prototype link does not establish an external GitHub authorization flow. |
| M1.1.F01–02; [21 · Repository connected](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23989), [21b · GitHub not connected](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6061-17955) | Connected: “Installed on chainops-team”, read-only org/default branch and “Repo not listed? Configure on GitHub ↗”. Not connected: Owner/Admin can install; others are told to ask an admin. | 21b Install GitHub App → 21. | Only an Org Owner or Org Admin creates a project and chooses its initial repository (A). GitHub supplies the read-only default branch; only the manual-run form has a branch picker (F). Non-`main` default-branch handling remains open under DEC-M1-009. |
| M1.1.F02; [05 · General](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-26908), [05i · Integrations](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-26987), [05c · Disconnected](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-16991) | General shows a read-only branch “from GitHub”. Integrations shows a fixed repository and one app-level webhook; “Change repository” and “Test webhook” are gone. 05c shows disconnected status and a paused webhook. | 05c “Reconnect on GitHub ↗” → 05i. | Reconnect restores access to the same repository; to use another repository, create a new project (C; DEC-M1-019 / GAP-M1-038). |
| M1.2.F01; [22 · CI setup](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24031), [13 · Project review](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23580) | CI setup shows push-to-main and manual trigger examples, six stages and a first-run note. Review shows the Org Admin creator added as PM, with Developer / PM project roles. | 13 “Create project & send invites” → 25b in the prototype. | Add the creator to the new project as PM (A). The [Run #1 trigger contract](Submodules/Run-Triggering/M1.3.F01.md) specifies the project dashboard as the landing; the direct prototype route to Run #1 is not the product rule. |

## Runs, log evidence and controls

### Run list

[23 · Runs](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24082) adds a separate **Approval** column. The sample shows #132–#123, including Running and Rejected, with varied durations and “1–10 of 32”. The [15 · Dashboard](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23623) samples match #132–#128. Prototype row links preserve run identity: #132 → 25c, #131 → 25d, #130 → 29e, #129 → 29d, #128 → 26, #127 → 29, #126 → 29b, #125 → 29c. #124 and #123 still have no detail links (GAP-M1-005, partly fixed).

### Manual input and progress

The manual-run form (screen 24) is the only branch picker (F). Follow the [manual-run contract](Submodules/Run-Triggering/M1.3.F03.md) for branch and exact-commit selection; the change log does not supply a November 19 node ID for this form. **Checkout → Build → Test → Slither → Policy → Cleanup** is the six-stage strip (I). Slither is mandatory, not an optional project setting; an earlier failure or cancellation can prevent execution from reaching it (G).

| State / frame | Observed content or route |
|---|---|
| [25 · Running #128](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24161) | Shows elapsed time, the run's config version and Cleanup in the stage strip; Cancel run opens confirmation. |
| [25b · First Run #1](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6062-16202) | Creation-triggered example, displayed as Manual by the creator using config v1. |
| [25c · Queued #132](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6062-16365) | Sample re-run waits for #131; all stages read Waiting. The queued specimen does not decide when config binds for queued runs. |
| [25d · Running #131](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6066-17414) | Running detail matching list row #131. |
| [25e · Cancel run dialog](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17715) | Cancel from 25, 25b, 25c or 25d opens the dialog. “Keep running” dismisses; “Cancel run” → 29c in the prototype. Actual cancellation, cleanup and recorded actor/time must apply to the selected run, not to the #125 fixture. |

### Historical evidence

| State / frame | Observed content or route |
|---|---|
| [26 · Passed #128](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24196) | Shows config v3 and “Approval 1 of 2” as sample values. Run outcome, policy verdict and approval are separate. The status chip no longer links. |
| [27 · Build logs](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24239), [28 · Test logs](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24280), [28b · Run artifacts](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24321) | Share the passed-run header. The Slither tile on 26–28b opens 34b (scan detail); its November 19 node ID is not supplied. |
| [29 · Test failed #127](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24365) | Test failure detail with Cleanup in the stage strip. |
| [29b · Compile failed #126](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6064-16127) | Build failed; later execution stages did not run, Cleanup completed and the compiler error is shown. |
| [29c · Cancelled #125](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6064-16372) | Stopped build with who cancelled and when. |
| [29d · Execution error #129](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6064-16618) | Checkout error for a commit that no longer exists; no build output. The specimen retry count is not a product decision (DEC-M1-002). |
| [29e · Policy blocked #130](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6064-16870) | Policy blocked and not deployable; “Open policy decision →” opens M4 screen 36b. Its November 19 node ID is not supplied. |

Every Re-run in the export routes to the 25c specimen rather than opening the manual picker. The product creates a new run on the **same commit** using the **latest saved** pipeline config; the new run records the config version it used (B). The old run is not changed. Queued-run config binding remains open (DEC-M1-012).

## Pipeline configuration and webhook delivery evidence

[32 · CI settings](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24404) shows fixed repository, read-only default branch, current version and “View version history”. Slither always runs; its configuration and severity gating belong to the M4 release policy and are read-only in M1 (G). Saving opens [32a · Saved as v4](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17417), which says running runs keep v3. The history link on both screens opens [32b · Version history](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17834) with example v1–v4 entries and who/when/what. The UI does not decide how that history is stored or when a queued run binds.

The recent-deliveries table shows Delivery, Event, Commit, Branch, Received (UTC), Run and Result. The duplicate sample repeats the **same `X-GitHub-Delivery` ID**; neither commit nor branch identity is a duplicate key. A push on a non-trigger branch is logged as “Not a trigger branch” (H). Other specimens show Accepted, Duplicate ignored and Invalid signature. Accepted sample d-1048 links to 29e; the webhook result is not the run outcome. Exact table sorting, export, pagination and response codes are not established by this view.

## Artifact views

Artifacts have **Kind** (Deployable or Test only), not a status of their own (E). Kind is not deployment approval. A deployable-kind artifact can be used only when its source run's outcome and approval permit it under the applicable policy and environment checks. Do not infer an independent artifact approval lifecycle.

| View | Observed data and controls | Required/undefined behavior |
|---|---|---|
| [28b · Run artifacts](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-24321) | Escrow is Deployable and MockToken is Test only; Kind replaces Validation. | Maintain artifact identity and source-run provenance. |
| [76 · Project artifact list](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-27253) | Shows Kind and groups annotated with the run outcome and approval. Five artifacts is a specimen count. | Group labels describe the run, not an artifact status. |
| [76b · Artifact overview](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-27317) | Counters: Artifacts / Deployable / Test only. “Runs to act on” #130 opens 29e, the matching policy-blocked run (GAP-M1-006). | Specimen counts do not set production metric or filtering semantics. |
| [77 · Artifact summary](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-27418) | Kind, size, per-environment eligibility and controls for JSON, build-info and ABI/bytecode. | JSON, build-info and ABI controls still have no destination screens in the export (GAP-M1-028). Visible controls do not prove download, retrieval or authorization behavior. |

## Environment cards, form and build-variable table

| View | Observed content or route | Required behavior / unresolved detail |
|---|---|---|
| [16 · Environments](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23732), [16b · Add Local Hardhat](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17206) | Local shows the fixed built-in RPC and no editable RPC or key fields in the add form. The Local card has no Replace key action (GAP-M1-002). | Local uses the built-in `hardhat-node` container at `hardhat-node:8545`, with Hardhat account #0. There is no key replacement, funding or import (D). The Local specimen's “any passed run” copy does not override run-level approval. Since 30 Nov 2026 (Q-17) the "Who can deploy" field is removed: each environment shows a read-only Deployment rules block — approved run from `main` required (human, or automatic per release policy — Local only), confirmations (1 Local / 2 Sepolia), RPC reachable, deployer balance covers cost (Sepolia warning below 0.02 ETH), "Who can deploy: Project PM and Developers". Frames 16, 16a, 16b still show the old field (design sync). (Updated Dec 2026 — RC-10, E-0227; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| [16a · Add Sepolia](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-28140) | Standard inputs, no import-key choice, new-wallet balance 0. | Sepolia uses a ChainOps-generated wallet starting at balance 0 (D). Wallet credentials are not build variables. |
| [16c · Low balance / RPC unreachable](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6067-17664) | Sepolia low-balance and Local unreachable card examples. | The sample threshold and deploy-allowed/blocked wording are not confirmed by A–J. Test connection still has no dedicated result state (GAP-M1-031). |
| [16d · Replace key dialog](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17734) | The Sepolia card opens confirmation. The dialog describes a new address, retired old key and manual transfer of leftover ETH; it says “Not available while a deployment is pending”. | Pending-deployment guard and signer handling remain OPEN (DEC-M1-018). The dialog is a proposal awaiting team confirmation, not authorization to re-sign, resubmit or discard a pending attempt. |
| [17 · Build variables](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6052-23825), [17a · Add / Edit variable](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6065-17776) | “Note (optional)” replaces “Used by”. Add and Edit open the Name, Value, Note and Secret form. | Variables are injected into the whole run container, with no per-stage scope. A saved secret value cannot be viewed again (J). The form does not decide edit permissions (DEC-M1-015). |

## State coverage and accessibility

November 19 adds dedicated GitHub disconnected, first-run, queued, running, compilation failure, cancellation, execution error and policy-blocked examples, as well as config saved/history, environment warning, variable form and confirmation states. A rendered specimen is not evidence of loading, empty, authorization-denied or save-error handling. No numeric run-limit editor is implied.

**PROPOSED accessibility expectations:** use text as well as color for status; support keyboard operation and clear dialog focus; announce live progress without moving focus; preserve accessible log and table navigation; label validation errors; never reveal persisted secret values.

## Reviewed runtime behavior contracts

Use the [November 19 design change log](../../03-UI-UX/Figma-Changes-2026-11-19.md) and [correction register](../../03-UI-UX/Figma-Correction-Register.csv) for current frame links. Use [action contracts](../../03-UI-UX/Action-Behavior-Contracts.md), [field inventory](../../03-UI-UX/Form-Field-Inventory.csv) and [table contracts](../../03-UI-UX/Table-Specifications.md) for supporting behavior, without treating November 18 snapshot bindings as current. The [confirmed invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) and [canonical decisions](../../FINAL-OPEN-DECISIONS.md) govern authorization, run approval, deployment and unresolved details.
