# C-05 live Finalized comparison - 13 December 2026

This is author-side visual verification, not independent review or non-author sign-off.
Implementation: `71f3a1fb53b77b32c0e0c46c61bf0b9bbf4a80cc`;
base: `b4b684ff3fb5013ac5f7ed53bfddc65637006124`.

## Authority and approved adaptation

All five references below were read from the live Figma file through MCP on
13 December 2026. Each exported frame is 1440 by 1184 pixels. Temporary asset
download URLs and authentication material are not retained in this report.
The detail frames were also inspected with design context and prototype interactions.
These exports replace the earlier unavailable-live-reference limitation.

The developer explicitly approved keeping Checkout, Build, Test, Slither, Policy
and Cleanup as six separate stages and adapting the available read data to the
Finalized layout. The five visible design steps combine security presentation;
the canonical StageName values and API remain unchanged. This decision does not
approve new shared contract fields or governance behavior.

| Screen | Live Finalized reference | Result of comparison and correction |
|---|---|---|
| Runs list | [6290:40704](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6290-40704), [export](evidence/figma-finalized-list.png) | Table, status/outcome labels and filters exist. Approval column, resolved author names, date range, sort controls and command/config links remain scope/API gaps; full visual equivalence is not claimed. |
| Running | [6290:40785](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6290-40785), [export](evidence/figma-finalized-running.png) | Corrected commit context hierarchy, 30px connected stage markers, neutral future labels, In progress wording, stage heading and card layout. Six stages retained. Source provides opaque stage summaries, not raw logs. |
| Queued | [6290:46007](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6290-46007), [export](evidence/figma-finalized-queued.png) | Previously a small Waiting in queue message preceded a large Checkout heading for populated fixtures. Waiting in queue is now the heading; all stages show Waiting and none appears selected. Queue position/predecessor/config metadata are not supplied by this read API. |
| Passed | [6290:40820](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6290-40820), [export](evidence/figma-finalized-passed.png) | Stage strip and compact Summary control now sit above the summary card. The card has a small heading/outcome and compact metadata. Completed stage durations use actual API values. All six summaries/truncation notices remain available in an expandable Stage summaries section, rather than stretching the default view. |
| Failed | [6290:40995](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6290-40995), [export](evidence/figma-finalized-failed.png) | Failed stage remains the default selection; the heading now reads Test stage failed for the tested fixture. Finished-stage strip is above the output card, with failed/not-run/complete presentation and a working return link. |

## Assets and component reuse

- Existing semantic tokens, shared Button, RunBadge, table and pagination components
  remain in use. No new dependency, generated token edit or shared shell change.
- Native 30px complete/failed SVGs and the 30px back-control SVG were downloaded
  from the corresponding Figma design context into `apps/web/public/pipeline/`.
  Source dimensions are preserved. Product code uses Next Image with local paths.
- The Running design-context output incorrectly presented failed red/X assets for
  its current Build marker while the frame screenshot showed a green outlined
  minus. This was reported through Figma feedback. The implementation preserves
  the screenshot's running semantics and returned 30px/2px stage geometry.

## Remaining acceptance boundaries

- Full pixel/design acceptance remains **partially met**: the owner must resolve
  approval/author/config metadata, list date/sort semantics and command/navigation
  scope. Do not treat an absent approval value as a decision or invent author names.
- Raw log storage/read/viewer remains F-01a by the prior developer scope decision.
  Stage summaries are not evidence that an actual pipeline executed.
- Shared shell geometry/navigation and unimplemented modules are outside this
  correction. The new desktop browser viewport matches the 1440 by 1184 reference;
  comparison checks layout/state presentation, not an automated pixel-diff pass.
- Trishan recorded all four non-author ticket steps PASS on 13 December 2026 at
  `32c27d05` ([acceptance comment](https://github.com/intelli-collective/ChainOps/pull/449#issuecomment-7673221983)).
  Fresh technical/module/lead approval and lead scope/size acceptance remain pending.
  This supersedes the earlier absence of non-author evidence, not the remaining
  design/API scope differences.

## Validation

- Two new DOM regressions failed before the changes and pass afterward: populated
  queued fixtures and compact summary/stage-timing interaction.
- Focused Runs/polling tests: **17 PASS**. Runs/polling plus delivered GitHub,
  profile, deployment and navigation tests: **66 PASS**.
- Workspace lint: **8 tasks PASS**; typecheck: **7 tasks PASS**. Normal commit
  hooks passed. The initial commit-message body exceeded 100 characters on a line;
  it was wrapped and committed without disabling hooks.
- Real seeded-browser verification of this implementation: **NOT COMPLETED**.
  Two isolated attempts seeded successfully but could not complete browser sign-in;
  the first exposed an unhandled response-wait timeout in the harness. Handling that
  timeout did not resolve sign-in: the page returned HTTP 200, an empty diagnostic
  browser had no page errors or failed requests, but the test observed no login POST.
  This does not establish a product cause. At the developer's request to finish the
  UI work promptly, the pending harness was stopped. No new real-browser screenshot,
  mobile geometry, asset-loading or polling PASS is claimed for this implementation.
  The earlier `cc4ab8c` browser evidence remains historical and does not verify these
  changed UI files. Backend suites were not rerun for this UI-only correction.
- Coverage: UNAVAILABLE - focused runners emitted no coverage report.

## Follow-up: confirmed harness cause and UI-only verification

The stalled login was a test-selector encoding defect. The original harness had
the actual U+2192 arrow in `Sign in`'s exact accessible-name selector; a PowerShell
read/write round trip changed it into U+00E2/U+2020/U+2019. The test waited for a
nonexistent button, so it never submitted the form. The selector now uses an ASCII
Unicode escape, avoiding dependence on the shell's text encoding. No authentication
or production login code was changed.

With that correction, real browser sign-in and the UI-only checks passed at
`f35ad9d2fcfc5a84af9808041d47d609f0576561`. Screenshots then revealed a small connector
offset; `71f3a1f` moves the stage connector from 25px to 15px, meeting the center of
the 30px markers within the 2px stroke. Final geometry/screenshot verification is
recorded in the handoff follow-up. The earlier incomplete attempts above are
historical; the previous claim that their cause was unverified is superseded.

Final UI-only browser run at `71f3a1fb53b77b32c0e0c46c61bf0b9bbf4a80cc`:
**PASS**, exit 0. Actual sign-in, eight list rows, Running/Queued/Passed/Failed
headings, six stage controls, Summary/stage switching, expandable stage summaries,
all used local SVGs loaded at 30 by 30 pixels, and 390px mobile containment passed.
The connector center differs from the marker center by 1px, within its 2px stroke.
The desktop viewport is 1440 by 1184; mobile document width is exactly 390px.
Clipped children beyond the viewport in the diagnostic JSON belong to the internal
horizontal stage strip, not page overflow. No backend, progression, tenancy or
polling suite was rerun in this UI-only pass. These results do not close the owner
scope gaps or independent/non-author acceptance boundaries above.

Evidence: [results](evidence/ui-browser-results.json), [list](evidence/ui-runs-desktop.png),
[Running](evidence/ui-running-desktop.png), [Queued](evidence/ui-queued-desktop.png),
[Passed](evidence/ui-passed-desktop.png), [Failed](evidence/ui-failed-desktop.png),
[mobile Passed](evidence/ui-passed-mobile.png). The normal Next development indicator
can appear in screenshots; it is not part of the feature's production layout.
