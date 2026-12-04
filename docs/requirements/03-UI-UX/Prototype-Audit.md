# Prototype audit — second pass

Saved full snapshot: 2,325 reaction nodes; 2,329 actions; 2,242 effectively visible actions. Counts include repeated/component/hidden sources and are not unique product controls. No full extraction was repeated.

Targeted live source checks reconfirmed all four archived routes and the null-destination landing-frame action. All four archived destination nodes still exist on page 4427:45395; existence does not make them valid destinations for the selected final-page workflow. The null source is a whole-frame wrapper, not a missing button requirement.

| Source node | Observed destination | Required purpose / proposed correction | Proposed active-page destination |
| --- | --- | --- | --- |
| 5266:40943 | NULL | No required target confirmed. PROPOSED remove accidental root reaction unless a specific intent is defined. | UNRESOLVED / remove accidental root action |
| I5266:45690;4427:50559 | 4427:45538 | PROPOSED: toggle to current-page password-masked sign-in frame; do not submit credentials | 5266:41080 |
| I5266:45690;4427:50561 | 4483:13687 | Required reset request purpose; proposed matching current-page frame | 5266:45691 |
| I5266:45690;4427:50562 | 4427:45782 | PROPOSED demonstration after successful authorized sign-in; actual destination depends membership/onboarding | 5266:41305 |
| I5266:45690;4427:50563 | 4427:45606 | Required account-create purpose; proposed current-page signup specimen; duplicate signup state 5266:41207 exists | 5266:41144 |

[Complete correction register](Prototype-Correction-Register.csv) separates observations, required purposes and proposed targets. Sign-in success depends authentication/membership, so no unconditional runtime projects redirect is asserted. Password-eye replacement is a design proposal. No interactive prototype execution occurred.

One Add environment frame was visually reviewed in this pass; it still exposes key import. Full visual, keyboard, screen reader, responsive and prototype behavior verification remain incomplete. No design modifications were performed.

## M1 prototype corrections (added 2026-11-19)

| Interaction | Control | Observed destination | Required intent | Proposed destination |
| --- | --- | --- | --- | --- |
| [INT-UI-00259](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42124) | Row #126 (Compile failed) | 29 · M1 · runFailed (#127) | Open run #126's own detail (Compile failed) | NEW Compile failed run detail (GAP-M1-041) |
| [INT-UI-00260](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42126) | Row #124 (Passed) | 26 · M1 · passed (#128) | Open run #124's own detail | Passed detail showing #124, or mark as generic demo |
| [INT-UI-00334](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42228) | ↻ Re-run | 24 · M1 · runStart | Start a new run on the same commit right away (Decision B: latest config) | New run #132 Queued/Running (25-style) |
| [INT-UI-00368](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42269) | ↻ Re-run | 24 · M1 · runStart | Same as INT-UI-00334 | New run #132 Queued/Running |
| [INT-UI-00401](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42310) | ↻ Re-run | 24 · M1 · runStart | Same as INT-UI-00334 | New run #132 Queued/Running |
| [INT-UI-00434](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42351) | ↻ Re-run | 24 · M1 · runStart | Same as INT-UI-00334 | New run #132 Queued/Running |
| [INT-UI-00469](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42395) | ↻ Re-run | 24 · M1 · runStart | Same as INT-UI-00334 | New run #132 Queued/Running |
| [INT-UI-00343](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42241) | Passed (status chip) | 33 · M4 · security | Status chip is not a link | Remove reaction |
| [INT-UI-00371](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42272) | Slither stage tile | 26 · M1 · passed | Open this run's Slither scan | 5562:52959 (34b · M4 · scanDetail) or Findings tab |
| [INT-UI-00404](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42313) | Slither stage tile | 26 · M1 · passed | Open this run's Slither scan | 5562:52959 (34b · M4 · scanDetail) |
| [INT-UI-00437](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42354) | Slither stage tile | 26 · M1 · passed | Open this run's Slither scan | 5562:52959 (34b · M4 · scanDetail) |
| [INT-UI-01747](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-45871) | #130 (Policy blocked) | 29 · M1 · runFailed (#127) | Open run #130 (Policy blocked) | NEW Policy blocked run detail (GAP-M1-041), then 5531:13238 (36b policyDecision) |
| [INT-UI-00162](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-41720) | Environments (breadcrumb, current page) | 05 · M5 · projectSettings | Current page; no navigation | Remove reaction or point to 5266:41695 |
| [INT-UI-00110](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-41576) | Create project & send invites → | 15 · M5 · dashboard (shows run #128) | Create project; first run starts (Manual by creator) | Run #1 Running, or dashboard showing Run #1 running (GAP-M1-016) |
| [INT-UI-00310](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=5266-42193) | Cancel run | 23 · M1 · runs | Confirm, then show the cancelled run | Cancel confirm → NEW Cancelled run detail (GAP-M1-041) |
