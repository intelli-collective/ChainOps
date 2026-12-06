# Review Handoff - #103 feat(web): add app shell with sidebar, header and project switcher

## 1. Phase
- Ticket: #103 / T-P-021 - feat(web): add app shell with sidebar, header and project switcher
- Module: M5 Platform & Access / platform shared frontend infrastructure
- Developer: Kaveesha Nethmal (kaveesha-neth)
- Development tool: Codex (model identifier UNAVAILABLE - not exposed)
- Date: 2026-12-06

## 2. Objective
Deliver the reusable shell for project screens, reusing #91's design system and ADR-003 routing. Preserve server-rendered page content; expose no authentication, membership or business functionality through temporary fixtures.

## 3. Implemented
- Thin server project/settings layouts; shared client chrome, native mobile drawer below 768px, server-rendered shared placeholder across 28 existing project routes.
- Fourteen main groups; existing links builders; exact/descendant matching; Registry report remains nested. Settings tabs use established paths.
- Central feature map defaults unfinished features off. Same components in development preview; production cannot enable preview or load fixture organizations.
- URL-authoritative display adapter and development-only searchable org/project switcher. Unknown context remains neutral; switching navigates to overview. No fabricated sessions/permissions.
- Distinct source-backed main green selection, cyan expanded parent/chevron and neutral selected submenu/left edge. Build › Runs reuses /build; no Configuration route invented. Native keyboard semantics, aria-current and independent visible focus.
- Semantic source-derived tokens, generated CSS, genuine brand export and visual evidence; no action-palette change or new dependency.

## 4. Changed files
Grouped from `git diff --name-status d907a4b...aa1ab82` (>30 files):
- M apps/web/package.json (private imports/test discovery only); A apps/web/public/chainops-brand.png.
- A apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/layout.tsx and settings/layout.tsx; M all 28 existing project page.tsx placeholders (no new route contracts).
- A apps/web/src/shell/{app-shell,context-switcher,header,placeholder-page,settings-navigation,sidebar}.tsx.
- A apps/web/src/shell/{feature-availability,navigation,stand-in-context,use-shell-context}.ts; shell.module.css; navigation.spec.mjs; shell-context.spec.mjs.
- M apps/web/src/styles/{README.md,figma-tokens.json,tokens.css} (CSS generated).
- A docs/reviews/103/validation.md, browser-check.cjs, evidence/ (genuine PNG/JSON); subsequent commits change only docs/reviews/103/.

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md - r2–8 routing, API boundary, shell ownership, link builders.
- docs/predev/01-Decisions/ADR/ADR-029-phase-3-reconciliation.md - Rule 0.
- docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md - branch/commits/review; ADR-031-ai-tooling-plan-mode-first.md - independent review.
- docs/predev/02-Platform/{Repository-Structure,Testing-Conventions}.md; docs/predev/06-AI-Dev-Kit/{Agent-Workflow,Definition-of-Done}.md.
- docs/predev/07-Development-Plan/tickets.json (T-P-021/T-M5-013); Deferred-Decisions/M5.md (LATER-M5-006); M1.md (frontend foundation).
- docs/requirements/03-UI-UX/{Navigation-Map,UI-Architecture}.md; docs/requirements/02-Modules/M5-Platform-and-Access/{Requirements,Acceptance-Criteria}.md - M5.3.F02 (FR-M5-007/036/037: real isolation remains M5 integration).
- Finalized Figma WS4Vdr0VXtoBYKx1FatKyX page 6290:39578; frames 6290:40216, 6290:40704, 6290:43540; switchers 6290:44561–62. Source state IDs and measurements: validation.md / styles/README.md.
- Owner approvals conveyed by Kaveesha: issue #103 comments 7452903741 (14 vs 15), 7453005242 (plan, stand-in/production, flags, tokens, responsive behavior, PR-size exception), 7453550056 (accepted 2.70:1 contrast limitation; follow-up #349).
- Requirements: ticket's three unnumbered ACs; no invented formal AC IDs. Backend M5.3.F02 authorization is not claimed.
- Not approved / open: no undocumented submenu destinations or real API/auth integration. No permission to add main underlines/indicators or adjust approved colours. No unresolved design decision.

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| Matches the Figma app shell frames | Met | Genuine frame/render PNGs, browser-results.json, measured 256px sidebar / 206×30px row / 40px padding; distinct states verified |
| Every sidebar link resolves to a route (placeholder page) | Met | [#103] route tests; browser-check.cjs verifies 14 destinations and all 28 project routes; report stays nested |
| Keyboard navigation and focus visible | Met | Focus captures, expanded-keyboard.json, native dialog Escape/return-focus and hidden-item exclusion; no comprehensive WCAG claim |
Main visual-state contrast against WCAG 2.2 SC 1.4.11: **not met, owner-accepted limitation**, 2.70:1; #349. Passing text contrast/aria-current do not cure this failure.

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| pnpm install --frozen-lockfile | Workspace | PASS | Lockfile/policy unchanged |
| pnpm lint / pnpm typecheck | Workspace | PASS | Final code; hooks preserved |
| pnpm test | Workspace | PASS | Web 17, config 24, contracts 611, API 264 |
| pnpm build | Workspace incl. production web | PASS | Final code, four tasks |
| pnpm test:int | Backend | FAIL | 169 pass / 1 fail / 17 skipped: unhealthy test container and HTTP 409 stopped container; unchanged backend |
| Focused database.int.spec.ts retry in earlier round | Backend | PASS | 17/17; does not supersede latest full-suite failure |
| node --test .github/scripts/test/*.test.mjs | CI scripts | PASS | 34; scripts unchanged |
| NODE_PATH=<environment-node-modules> node docs/reviews/103/browser-check.cjs | Actual Chromium | PASS | Five widths, all routes, Figma state styles, native keyboard; existing environment Playwright, no dependency added |
| Production Docker browser probe | Actual production | PASS | Fixture/preview isolation, neutral/long context, no overflow; static bundle scan no fixture names |
| Full Compose business-flow E2E | Future screens | NOT RUN | No repo web E2E runner or implemented business flow; shell smoke above |
- Coverage: UNAVAILABLE - commands did not print it.
- Not run, and why: full business E2E as above; no live authentication/permission APIs in scope.
- Test limitations: standalone Docker web, headless Chromium; no AT certification. Integration failures are actual failures, not claimed as baseline PASS. validation.md records prior results/revision boundaries.

## 8. Known limitations and unfinished items
- Accepted 2.70:1 main selection contrast limitation (SC 1.4.11); #349 tracks owner-approved future design-system refinement. Exact Figma retained; no WCAG compliance claim.
- R91-02 URL.pathname portability defect remains untouched; current checkout has no spaces. #91 is not re-reviewed here.
- Stand-in non-production; production switching unavailable until M5 integration. Feature flags are UX, not security. No business writes, API calls, contract/table/enum changes or module-internal imports.
- Backend integration infrastructure failures need a healthy rerun before merge readiness; no tests/timeouts/security settings weakened. Local green full integration is not established.
- ASSUMPTION: Inter binary equivalence cannot be established from Figma; loaded bundled Inter and observed metrics verified. Additional demo IDs are display examples, not memberships.
- Open questions for owners: none for approved scope; independent and human review remain outstanding.

## 9. Git
- Base branch: main
- Base commit SHA: d907a4bd5bc7f45c8312374cfe8fbf6a5ff028c2
- Implementation branch: 103-app-shell-navigation (created with gh issue develop; linked to #103)
- Reviewed implementation commit SHA: aa1ab82ac8e9fd6230c36487de08a956b2b71e7f
- Pushed to origin: yes
- Working tree at handoff: clean after documentation commit (verified before publication)
- PR: https://github.com/intelli-collective/ChainOps/pull/346 (draft; reviewers Trishan0/Fazreen11)

## 10. Instructions for Claude's review
- Review range: `d907a4bd5bc7f45c8312374cfe8fbf6a5ff028c2...aa1ab82ac8e9fd6230c36487de08a956b2b71e7f`; verify later commits change only docs/reviews/103/.
- Focus first on: production fixture/preview isolation, URL context, distinct navigation levels and native expanded/focus semantics, route coverage and generated token provenance. Compare actual Figma/browser evidence; do not assume build proves rendering.
- Security surfaces touched (A-K from the security invariants): none (display-only; verify fixture exclusion and absence of invented authorization).
- Documentation consistency check needed: yes - 14 groups, approved state rules, #349 accepted limitation, truthful integration results, production stand-in boundary.
- Commands to re-run: pnpm --filter @chainops/web test; pnpm lint; pnpm typecheck; pnpm build. Use existing Chromium/Playwright for browser-check.cjs; investigate/rerun failed integration suites on healthy Docker, then full pnpm test:int if warranted.
- Out of scope, don't review: module business internals and unrelated #91 defects. Do not implement #349 inside #103. Use chainops-code-review, write the genuine docs/reviews/103/review.md for this SHA; do not treat this handoff as a review. PASS never replaces human approval. Keep PR draft pending review.

## Fix round 1 — R103-02
- Previous base / implementation: `d907a4bd5bc7f45c8312374cfe8fbf6a5ff028c2` / `aa1ab82ac8e9fd6230c36487de08a956b2b71e7f`.
- New base / implementation (delta target): `d3633c7263c4667112d17b280ae851d6365f9090` / `2b39f2cb9d8544719160da2c4dfcd0d023493ef3`.
- Genuine review: old commit 654ff008 → rebased 2e0ceb4; review.md preserved byte-for-byte (SHA256 e684bf25fac42db6b95ffdf1b711db66efd9cc65595671197541dc7e23cceb93). Original verdict remains PASS WITH WARNINGS; no new independent verdict is claimed.
| Finding | Disposition / change | Files | Evidence |
|---|---|---|---|
| R103-01 | Open for direct owner confirmation at final human approval; accepted for implementation per developer's Stage 7 instruction, not formally resolved | Original review unchanged | Trishan0/Fazreen11 still must confirm decisions themselves |
| R103-02 | Corrected: guarded pathname reconciliation before paint; manual state shared across desktop/mobile; same-route renders do not reset toggles | app-shell.tsx, sidebar.tsx, navigation.ts, navigation.spec.mjs under apps/web/src/shell/ | 18 web tests; route-expansion-check.cjs and evidence/route-expansion-results.json |
| R103-03 | Deferred to Trishan; no tickets.json change | Original review unchanged | No docs/predev diff from main |
- Chosen React approach: [adjust state during render on prop changes](https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes), guarded by pathname identity. Avoids an effect committing stale collapsed UI and avoids remount/reset of manual toggles. Native details still handles keyboard behavior; same-value toggle events are no-ops.
- Actual browser: direct entry, client-side Next App Router entry, back/forward, manual collapse, unrelated renders, manual expansion on other routes and shared desktop/mobile state PASS. No product-only test links/routes introduced. Full prior shell sweep PASS after rebase.
- Frozen install, pnpm test (web 18 / config 24 / contracts 611 / API 280), pnpm build, pnpm lint and pnpm typecheck PASS on new implementation.
- Full integration: initial Docker creation failed (disk full); disposable ticket web containers/cache reclaimed. Healthy-container default retry FAIL (207 passed, 3 failed, worker error); serial diagnostic `pnpm test:int --maxWorkers=1` also FAIL (165 passed, 37 failed, 8 skipped, worker error). Shared fixture IDs remain committed by upstream HTTP suites, conflicting with M5 tests; no backend diff from main. No tests/assertions/timeouts weakened or unrelated fixes made. See validation.md.
- #349 and Figma states unchanged. R91-02 untouched. No extra delta review is mandated by the original non-blocking review; this delta is available for the human reviewers. No fabricated delta approval.
- PR must remain draft while the mandatory integration gate is red. Ready/merge requires upstream test-isolation repair or an explicit applicable repository disposition; direct owner confirmation remains a separate final human action. Do not merge.
