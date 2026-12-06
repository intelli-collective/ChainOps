# #104 validation

Baseline `55c1023ec73f4df9b097f15b7cd40ca3d520d5a2`. Reviewed implementation `bcaa7559f57d3df0bf46de0395849aace372f407`. [Draft PR #365](https://github.com/intelli-collective/ChainOps/pull/365).

The platform lead authorized the refined scope and one-PR size exception outside GitHub, as conveyed by Kaveesha Nethmal. The record is Kaveesha's confirmation. Direct confirmation can be added during human review. [Issue decision](https://github.com/intelli-collective/ChainOps/issues/104#issuecomment-7465043575)

## Acceptance and test results

| Issue criterion | Status | Evidence |
| --- | --- | --- |
| Component tests for every component | Met | `apps/web/src/components/display.spec.mjs` renders table, pagination, loading, empty, error, denied, detail, and copy components. `status-badge.spec.mjs` renders badges. `apps/web/src/lib/format/format.spec.mjs` covers utility boundaries. The Chromium script exercises interactions on the development route. |
| Status badge covers every applicable Shared-Enums state code with tests iterating the enums | Met within the approved scope | 93 domain/value pairs across 26 domains. Tests iterate all applicable runtime `*_VALUES`, extract canonical labels from the numbered Shared-Enums sections, and check exact key sets and rendered labels against both. The matrix below records excluded entries and why. |

| Command or check | Scope | Result | Key output |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace | PASS | Lockfile current and supply-chain policy checks green. |
| `pnpm lint` and `pnpm typecheck` | Workspace | PASS | Root checks and package checks, including token drift. |
| `pnpm --filter @chainops/web test` and `pnpm test` | Web and workspace | PASS | 18 foundation checks plus 40 new tests/subtests in the web runner. Workspace verification also ran 24 config, 611 contract, and 341 API unit tests. |
| `pnpm test:int` | API / PostgreSQL 18 Testcontainers | PASS | 377 passed, 1 skipped on the reviewed revision. An earlier concurrent local run timed out at 5 seconds in an unchanged webhook test. Isolated repeats and the reviewed revision CI passed. |
| `pnpm build` | Workspace | PASS | Next 16.5.0 production build. Production `/dev/ui` returned HTTP 404. The production client chunks and route artifacts contain no showcase fixture or display client entry. |
| `CHAINOPS_PROD_URL=http://127.0.0.1:3012 node docs/reviews/104/browser-check.cjs` | Development and optimized production routes | PASS | Chromium 156.0.8078.79 through the prepared environment's Playwright 1.62.1. Evidence below. |
| GitHub Actions | Exact implementation revision | PASS | [All 11 jobs passed, including migrations](https://github.com/intelli-collective/ChainOps/actions/runs/47704574614) |

Environment used Node 24.23.0, pnpm 12.25.1, managed Docker 29.9.2, PostgreSQL 18 Alpine, and Chromium 156. The Node runner uses the installed TypeScript compiler and a web-source-only JSX/CSS loader to render actual components through React DOM. The browser checks use the prepared runtime's Playwright installation and run separately from the normal package and repository test commands. Coverage percentage is unavailable because these commands did not enable a coverage reporter.

## Figma comparisons

Approved visual source is [Finalized 11-25, page 6290:39578](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6290-39578). The `figma-*.png` files are connector renders of the named source nodes. The connector downscaled larger frames, so source geometry below comes from structured node context. The `browser-*.png` files were captured from the real Next development route. The capture style hides the Next development indicator.

| Pattern | Figma evidence | Browser evidence and disposition |
| --- | --- | --- |
| Table and sort | Runs `6290:40704`, header `6290:40733`, main header component `5040:634`, rows `4963:233/234`. [Frame](evidence/figma-runs.png), [header](evidence/figma-table-header.png). | 56 px header, 50 px desktop row minimum, 16 px horizontal padding, 13 px Inter, `#192321` fill, and 1 px rules. `--co-table-header-bg` is the one new source-derived global role. Shared divider and text roles are reused. Headers stay readable and the named table region scrolls at 360 px. The showcase uses an existing Lucide up/down icon for the active direction. [Desktop](evidence/browser-table-1440.png), [mobile](evidence/browser-table-360.png). |
| Cursor pagination | Runs `6629:22828`, Alerts `6290:43049`. [Runs footer](evidence/figma-pagination.png), [Alerts](evidence/figma-alerts.png). | 36 px controls and 8 px corners on desktop, 44 px controls with coarse pointer. Previous/Next and truthful caller-supplied labels preserve the approved cursor behavior. Controls use the existing semantic Button treatment. No first/last, page-size, or jump controls are shown in the library. |
| Status badges | Inline Runs `6290:40704`; filled Alert pills, including critical `6615:24021`; finding outlines `6479:18146` and `6479:18147`. [High](evidence/figma-outlined-high.png), [neutral](evidence/figma-outlined-neutral.png). | Inline 13 px Inter with a decorative glyph, filled pills with 18 px corners and 5 × 11 px padding, and outlined chips with 5 px corners, 3 × 9 px padding, and measured 26 px height. Error and neutral outline strokes use the observed 45% and 28% opacities. Text follows Rule 0. Filled variant colours use the approved semantic pairs. [Browser variants](evidence/browser-badge-variants.png). |
| Screen states | Projects Empty `6290:39990`, contextual M2 error `6290:42053`, M1 Waiting in Queue `6290:46007`. [Empty](evidence/figma-empty.png), [error](evidence/figma-deployment-error.png). | Empty uses the `#202020` card, 30 px corners, 18 px gap, and 32 px Inter heading. The shared card grows with its content. Error follows the message and next-action hierarchy. Loading and Denied use the approved local treatment. The empty graphic is optional and absent from the showcase. [Desktop](evidence/browser-states-1440.png), [mobile](evidence/browser-states-360.png). |
| Details and clipboard | M2 transaction `6290:42121`, hash block `6514:3394`, copy icon `6541:20848`, feedback prototype `6290:45925`. [Transaction reference](evidence/figma-transaction.png). | Grouped labels and values use the existing dark card and semantic text roles. The 17 px Lucide copy glyph sits in a native target, with local dark success/error status. Long hashes wrap within the panel and the full value is copied. [Desktop](evidence/browser-details-1440.png), [mobile](evidence/browser-details-360.png). |

Standalone SVG URL downloads from Figma returned HTTP 403 in this runtime, including the fresh empty-state export. Genuine connector-rendered screenshots were retained. The preview uses existing Lucide controls, and pixel-identical SVG geometry and exact Figma font-binary parity remain unverified. Module screen content and full-frame composition are outside this library ticket.

## Accessibility and correctness

- Actual keyboard Enter sorting updated `aria-sort` and row order. Space and click pagination reached first, middle, and last boundaries and verified disabled controls, empty content, and busy states. At 360 px, keyboard scrolling moved the 341 px table content inside the 310 px named region while the page stayed within the viewport.
- Tested at 1440, 1280, 1024, 768, and 360 px with Inter loaded. Minimum measured badge text contrast was 5.84:1, table header text 7.40:1, enabled pagination glyph 12.11:1, and visible sort focus outline 10.97:1. Decorative outline strokes and glyphs supplement visible labels. See [computed measurements](evidence/browser-results.json).
- Screen states use meaningful headings and optional native actions. Loading and copy use polite status semantics. Error and Denied render readable static content and leave focus and live-announcement orchestration for asynchronous screen transitions to consumers. Screen-reader speech output was not tested.
- Chromium copied and read back the exact synthetic 66-character hash. The pending simulation verified one write during repeat activation and no success before resolution. Permission rejection and missing clipboard support announced failure. No network or persistent copy feedback was introduced.
- React escapes untrusted strings. Tests cover escaped markup in rows and error details. Status maps carry presentation only, and the UI performs no authorization decisions, data fetching, or business writes. Shared contracts, database schema, dependencies, and global theme meanings are unchanged.
- Exact formatting uses bigint and the existing wei validation contract. A direct formatter check also returned `1 ETH` for exactly `10n ** 18n` wei. Tests cover zero, one wei, 18 decimals, uint256 max, rounding carry, tiny positive amounts, invalid numbers and strings, deterministic relative time, and valid UTC dates. Compact outputs indicate approximation or a less-than bound.
- The 404 response and production build artifact scan verify development showcase isolation. Chromium validation ignores the pre-existing missing favicon 404 on the development route. Full application Compose startup and product E2E flows remain outside #104. #102, #349, and R91-02 remain outside scope. These are targeted accessibility checks, not a general WCAG conformance assessment.

## Enum coverage matrix

The current [Shared-Enums catalogue](../../predev/03-Shared-Data/Shared-Enums-and-States.md) has 50 numbered entries and 20 state machines. Numbering and owners follow its index. Exact codes and labels for excluded entries remain in that catalogue. Badge styles and source variants are recorded above; the semantic tone is independent of style.

| # | Domain | Owner | Classification | Exact code → label (tone), or exclusion reason |
| --- | --- | --- | --- | --- |
| 1 | OrgRole | M5 | Excluded | Organization membership role |
| 2 | ProjectRole | M5 | Excluded | Project membership role |
| 3 | InvitationStatus | M5 | Stored status plus derived expiry | `pending` → Pending (warning)<br>`accepted` → Accepted (success)<br>`revoked` → Revoked (neutral)<br>`expired` → Expired (warning) |
| 4 | ProjectLifecycle | M5 | Derived lifecycle; deleted projects remain absent from product reads | `active` → Active (info)<br>`archived` → Archived (warning)<br>`deleted` → Deleted (neutral) |
| 5 | OrganizationLifecycle | M5 | Derived lifecycle | `active` → Active (info)<br>`deleted` → Deleted (neutral) |
| 6 | ActorType | M5 | Excluded | Actor/provenance category |
| 7 | IdempotencyState | M5 | Excluded | Stored internal idempotency state; catalogue says never shown |
| 8 | NotificationType | M5 (catalogue; producers M1–M4) | Excluded | Notification event catalogue |
| 9 | AuditAction | M5 (catalogue; producers M1–M5) | Excluded | Audit action catalogue |
| 10 | AuditResourceType | M5 | Excluded | Audit/notification resource category |
| 11 | Framework | M5 | Excluded | Project framework configuration |
| 12 | Network | M1 | Excluded | Network configuration |
| 13 | RunStatus | M1 | Stored state | `queued` → Queued (neutral)<br>`running` → Running (warning)<br>`finished` → Finished (neutral) |
| 14 | RunOutcome | M1 | Stored outcome; unset until known | `passed` → Passed (success)<br>`policy_blocked` → Policy blocked (error)<br>`compile_failed` → Compile failed (error)<br>`test_failed` → Test failed (error)<br>`cancelled` → Cancelled (neutral)<br>`execution_error` → Execution error (error) |
| 15 | RunTrigger | M1 | Excluded | Run trigger/provenance |
| 16 | StageName | M1 | Excluded | Stage identity |
| 17 | StageStatus | M1 | Stored state | `pending` → Pending (warning)<br>`running` → Running (warning)<br>`passed` → Passed (success)<br>`failed` → Failed (error)<br>`skipped` → Skipped (neutral)<br>`cancelled` → Cancelled (neutral) |
| 18 | ArtifactKind | M1 | Excluded | Artifact classification; artifacts have no lifecycle |
| 19 | RunnerNodeVersion | M1 | Excluded | Runner version configuration |
| 20 | ConnectionStatus (GitHub) | M1 | Stored state | `connected` → Connected (success)<br>`disconnected` → Disconnected (warning) |
| 21 | GithubRepoAccess | M1 | Excluded | GitHub installation access configuration |
| 22 | EnvironmentConnectionStatus | M1 | Stored state | `not_checked` → Not checked (neutral)<br>`reachable` → Reachable (success)<br>`unreachable` → Unreachable (error)<br>`wrong_chain` → Wrong chain (error) |
| 23 | WebhookDeliveryResult | M1 | Stored delivery outcome plus display-only duplicate | `accepted` → Accepted (success)<br>`not_trigger_branch` → Not a trigger branch (neutral)<br>`not_trigger_event` → Not a trigger event (neutral)<br>`unknown_repository` → Unknown repository (neutral)<br>`project_archived` → Project archived (warning)<br>`project_deleted` → Project deleted (neutral)<br>`runs_disabled` → Runs disabled (warning)<br>`quota_exceeded` → Quota exceeded (warning)<br>`invalid_signature` → Invalid signature (error)<br>`duplicate_ignored` → Duplicate ignored (neutral) |
| 24 | WalletStatus | M1 | Stored state | `active` → Active (success)<br>`retired` → Retired (neutral) |
| 25 | WalletKeySource | M1 | Excluded | Wallet key provenance |
| 26 | PolicyDecision | M4 | Stored policy result | `blocked` → Blocked (error)<br>`review_required` → Review required (warning)<br>`allowed` → Allowed (success) |
| 27 | PolicyEvaluationTrigger | M4 | Excluded | Policy evaluation provenance |
| 28 | ApprovalStatus | M4 | Stored status; no entry displays a dash | `pending_approval` → Pending Approval (warning)<br>`approved` → Approved (success)<br>`rejected` → Rejected (error) |
| 29 | ApprovalSource | M4 | Stored provenance used in the approved composite | `human` → Human (neutral)<br>`system` → System (neutral) |
| 30 | ApprovalDecision (+ command) | M4 | Stored decision result; command inputs excluded | `approved` → Approved (success)<br>`rejected` → Rejected (error) |
| 31 | ApprovalFilter | M4 | Excluded | Derived query filter |
| 32 | GateDenialReason | M4 | Excluded | Gate denial reasons |
| 33 | FindingSeverity | M4 | Stored finding severity | `high` → High (error)<br>`medium` → Medium (warning)<br>`low` → Low (info)<br>`informational` → Informational (info)<br>`optimization` → Optimization (neutral) |
| 34 | FindingConfidence | M4 | Excluded | Analyzer confidence, a separate finding attribute |
| 35 | FindingPresence | M4 | Stored presence; acknowledgement is a separate flag | `new` → New (info)<br>`still_present` → Still present (info)<br>`fixed` → Fixed (success) |
| 36 | ScanStatus | M4 | Stored state | `running` → Running (warning)<br>`succeeded` → Succeeded (success)<br>`failed` → Failed (error) |
| 37 | ScanFailureReason | M4 | Excluded | Scan failure explanation |
| 38 | ScanTool | M4 | Excluded | Analyzer identity |
| 39 | DeploymentStatus | M2 | Stored state | `pending` → Pending (warning)<br>`confirmed` → Confirmed (success)<br>`failed` → Failed (error)<br>`unknown` → Unknown / Reconciliation Needed (warning) |
| 40 | DeploymentStage | M2 | Stored pending-stage dimension | `queued` → Queued (warning)<br>`submitted` → Submitted (warning)<br>`confirming` → Confirming (warning) |
| 41 | DeploymentFailureReason | M2 | Excluded | Deployment failure explanation |
| 42 | ReceiptStatus | M2 | Stored receipt result | `success` → Success (success)<br>`reverted` → Reverted (error) |
| 43 | RegistryStatus | M2 | Stored state | `active` → Active (info)<br>`superseded` → Superseded (neutral)<br>`local_network_reset` → Local network reset (warning) |
| 44 | RegistrySyncStatus | M2 | Stored sync outcome; unset until applicable | `sync_pending` → Sync Pending (warning)<br>`registered` → Registered (success)<br>`sync_failed` → Sync Failed (error) |
| 45 | WatcherState | M3 | Stored watcher state; absent watcher displays Not monitored | `paused` → Paused (neutral)<br>`error` → Error (error)<br>`disconnected` → Disconnected (warning)<br>`starting` → Starting (info)<br>`lagging` → Lagging (warning)<br>`active` → Active (success) |
| 46 | WatcherPauseReason | M3 | Excluded | Watcher pause explanation |
| 47 | WatcherFailureStatus | M3 | Stored state | `error` → Error (error)<br>`retrying` → Retrying (warning)<br>`recovered` → Recovered (success) |
| 48 | AlertState | M3 | Stored state | `open` → Open (error)<br>`acknowledged` → Acknowledged (warning)<br>`resolved` → Resolved (info) |
| 49 | AlertSeverity | M3 | Stored alert severity | `critical` → Critical (error)<br>`warning` → Warning (warning)<br>`info` → Info (info) |
| 50 | AlertRuleType | M3 | Excluded | Alert rule classification |

Display-only treatment follows the catalogue. Approved plus System renders **Auto-approved — Local only** from existing fields. An absent approval entry renders a dash with accessible text **No approval entry**. An absent watcher renders **Not monitored**. Synchronization that does not apply yet renders a dash with its own accessible text. Unsupported input renders neutral **Unknown status**, distinct from deployment `unknown` and its exact label. Finding acknowledgement, notification read state, and watcher health aggregates stay separate from their stored state domains. Confirmation and registry synchronization are independently rendered.

## Size

The lead exception covers a single PR. The approval was based on an estimate of 950–1,250 handwritten changed lines. The application, standard component tests, and token documentation total 1,499 changed lines excluding generated CSS. This is above the estimate. Review documentation and the browser harness are additional; genuine PNGs, browser output, and generated CSS are reported separately.
