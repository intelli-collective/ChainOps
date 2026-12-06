# #103 validation — partial, blocked during Stage 5

Implementation: aa1ab82ac8e9fd6230c36487de08a956b2b71e7f (base d907a4bd5bc7f45c8312374cfe8fbf6a5ff028c2).
Environment: Linux Cloud; Node 24.23.0 / pnpm 12.25.1; Chromium headless via existing environment Playwright; Docker 29.9.2.
No secret files read. R91-02 remains untouched. This is not a Stage 6 handoff or independent review.

## Decisions and blocker
Owner approvals conveyed by Kaveesha on 2026-12-06: issue comments [navigation](https://github.com/intelli-collective/ChainOps/issues/103#issuecomment-7452903741) and [plan](https://github.com/intelli-collective/ChainOps/issues/103#issuecomment-7453005242).
14 groups; development-only fixtures/switching; default unfinished navigation hidden; shared preview components with production isolation; native drawer below 768px; source selection colours/overlay; estimated PR-size exception.
New decision: [selection state contrast](https://github.com/intelli-collective/ChainOps/issues/103#issuecomment-7453198954). Exact Figma treatment yields 6.52:1 text contrast but only 2.70:1 selected background against sidebar. The earlier underline proposal was rejected by the developer’s Stage 5 clarification. Preserve the finalized design; owner disposition of the remaining limitation is pending under AGENTS §8.4. No new indicator or colour change is authorized.

## Commands actually executed
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `pnpm install --frozen-lockfile` | Workspace | PASS | Lockfile up to date; supply-chain policies pass |
| `pnpm lint` / `pnpm typecheck` | Workspace | PASS | Required checks; also run by commit hooks where applicable |
| `pnpm test` | Workspace | PASS | Web 17, config 24, contracts 611, API 264 |
| `pnpm --filter @chainops/web test` | Final navigation refinement | PASS | 17 tests including source/drift and shell models |
| `pnpm build` | Workspace including production web | PASS | Four tasks; web compiles and routes build |
| `pnpm --filter @chainops/web build` | Shell composition before final configuration refinement | PASS | Production build; not claimed for later model simplification |
| `pnpm test:int` | Latest Stage 5 rerun | FAIL | 169 passed, 1 failed, 17 skipped; unhealthy database test container and stopped-container HTTP 409 in pipeline-config concurrency test |
| `pnpm --filter @chainops/api exec vitest run --project integration src/platform/db/database.int.spec.ts` | Failed-file retry | PASS | 17/17; no changes or timeout overrides |
| `node --test .github/scripts/test/*.test.mjs` | CI scripts | PASS | 34 tests |
| `NODE_PATH=<environment-node-modules> node docs/reviews/103/browser-check.cjs` | Actual dev browser | PASS | Five widths, 14 links, 28 direct routes, settings, switching, keyboard |
| Production browser probe on Docker port 3002 | Actual production browser | PASS | Override ignored; no fixtures/switching/unfinished links; long labels fit |
| Full Compose business-flow E2E | Unimplemented business flow | NOT RUN | No web E2E runner or business screens in repository; browser shell smoke used existing environment Playwright |

Coverage: UNAVAILABLE — commands did not print coverage. Stage 5 checks are rerun for the corrected navigation states; genuine evidence now includes browser-builds.png, browser-settings.png and expanded-parent-focus.png. Revalidate after any subsequent code change.
Earlier integration run failures: database.int.spec.ts:171 (migration generation 5s), :386 (worker ready poll 5s), :407 (main and worker wrong-role exit 5s). Focused rerun passes; load sensitivity is indicated, not a proved general diagnosis. No backend files differ from base; full-suite green remains unverified.
Standard dev image build failed fetching pnpm via Corepack. Browser servers instead used the identical pinned Node image and existing toolchain installation bind mount, with repo bind-mounted as uid 1000. No repository checks, dependency policies or TLS checks were bypassed.

## Acceptance verification
| Ticket criterion (no formal IDs) | Status | Evidence |
|---|---|---|
| Matches Figma app shell frames | Partially met | Measured geometry/colours match; accessibility state decision remains OPEN |
| Every sidebar link resolves to a route (placeholder page) | Met in development preview | 14 links + all 28 existing project pages return 200; shared explicit placeholder; links builders preserved |
| Keyboard navigation and focus visible | Partially met | Native dialogs, Escape/return-focus, containment, skip link and focus screenshot pass; complete accessibility disposition pending |

## Actual visual and interaction observations
Reference page: WS4Vdr0VXtoBYKx1FatKyX / 6290:39578. Genuine frames: dashboard 6290:40216, builds 6290:40704, settings 6290:43540; overlays 6290:44561–62. PNGs in evidence/ are original tool exports, not reconstructed images.
Browser images at 1440/1280/1024/768/360px, plus keyboard focus and production narrow screen, are actual captures. `browser-results.json` records loaded Inter, no horizontal overflow and no page errors at all five widths. Measurements: sidebar 256px; active row 206×30px, radius 6px, 14px Inter; desktop content padding 40px; content #100f0d. Source values agree. Active #007a6c with black 20% overlay matches the source fill stack.
Development fixture label and preview toggle are explicit additions; profile/account and notification actions remain unavailable. Screen-specific breadcrumbs/headings/actions and business content are outside shell chrome. The hidden 80px global toolbar is not rendered. Mobile layout is the owner-approved implementation decision, not a claimed Figma mobile reference.
Switcher search receives initial focus; Escape returns to trigger; organization selection filters projects; project selection navigates to overview. URL context wins; unknown context is not replaced. Drawer Escape restores menu trigger. Native Chromium Tab traversal may visit body/browser chrome at wrap; tests ensure no underlying control receives focus. No custom focus trap or forced route-focus effect exists.
Production probe verifies query preview override is ignored and fixture names are absent; built production static JS also contains none of the demo fixture names/IDs. 360px long organization/project identifiers do not create horizontal overflow. Public `/`, `/sign-in`, `/account` return 200 without shell. A pre-existing missing favicon returns 404; no application page errors were observed.

## Accessibility and architecture limits
`evidence/contrast.json` records source-derived calculations: selection text 6.52:1; focus against selection 4.99:1; selection against sidebar 2.70:1 (OPEN). Existing token tests cover primary/secondary/muted text and focus contrast. Landmarks, aria-current, native links/buttons, hidden navigation exclusion and keyboard dialogs checked. No animation introduced. This is limited testing, not WCAG certification or assistive-technology certification.
No auth/session/membership implementation, business writes, API calls, module-internal imports, contracts, tables, enums, queues or dependency changes. Backend permission/archived-project/handler/audit checks are not applicable to display-only placeholders; M5.3.F02 tenant authorization remains future M5 integration, not claimed by stand-ins. Feature flags are UX only.

## Resume
Resolve the owner decision, implement only the approved indicator, rerun affected visual/accessibility and required checks, complete validation, then write the official handoff. Keep PR #346 draft. No Claude review.md exists or is claimed.

## Stage 5 navigation clarification — source reinspection
The developer identified these as established Figma rules, not new proposals. Read-only reinspection of 6290:40216, 6290:40704 and 6290:43540 confirms: main selected green fill without underline/new left indicator; expanded parent cyan with upward chevron; selected submenu neutral fill plus cyan left edge. Source IDs: main `I6290:40229;6183:875`; expanded `I6290:40717;6187:14065;6290:46745`; submenu `I6290:40717;6187:14065;6290:46748`. Main hover underline removed. Independent selectors and explicit navigation level prevent green styling from reaching submenus. Build › Runs reuses the approved `/build` path; Configuration remains absent. Native details/summary supplies expansion and keyboard operation, supplemented with explicit button/expanded semantics for Chromium.

Reassessment distinguishes control identification from state identification. Readable text/icons identify links; that does not by itself identify which main link is current. Current main text remains 14px/400 with the same icon shape. The green rectangle remains its distinctive visual state information, at 2.70:1 against the adjacent sidebar. The submenu’s contrasting left stroke and expanded parent’s chevron belong to different states and cannot repair main selection contrast. `aria-current` is programmatic information, and focus styling identifies focus, not persistent current state.

[W3C SC 1.4.11 explanation](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) distinguishes optional control boundaries from required state information and specifies adjacent-colour contrast. This is not a comparison of a link’s default colour with its hover colour. [W3C SC 1.4.1 explanation](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) also distinguishes visible cues from programmatic accessibility. No full WCAG compliance claim is made. The remaining main-state contrast failure requires owner disposition; no source design changes are implemented to conceal it.

Latest integration rerun: database.int.spec.ts suite failed its container health check (17 skipped); pipeline-config.service.int.spec.ts concurrent-save test failed with HTTP 409 because its container was not running. This is an observed infrastructure failure in unchanged backend files, not a passing integration result. No test or security settings were weakened. Earlier focused retry 17/17 remains revision-scoped history, not a substitute for the latest full-suite result.

Corrected-state implementation revision: aa1ab82ac8e9fd6230c36487de08a956b2b71e7f. Frozen install, workspace tests (17 web / 24 config / 611 contracts / 264 API), workspace production build, lint and typecheck PASS on this source. Browser sweep and production probe PASS; main hover has no underline, submenu #191919 with 1px #01d4e5 left border and 13px/600 text. Native Space/Enter and expanded semantics PASS. Submenu accent contrast 9.67:1; expanded parent cyan/sidebar 10.88:1. Main selection contrast remains 2.70:1. Owner disposition remains pending; Stage 6 is not complete.
