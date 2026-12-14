# Claude Review - #98 feat(m5): public pages

## 1. Phase and reviewed revision
- Handoff: docs/reviews/98/handoff.md
- Module / developer / tool: M5 / Dulmina03 / Antigravity
- Review range: 8255946c43487da6d0dd781358938e9838fb9e99...0a76931 (branch 98-build-public-pages, PR none; head bd8aaa1 adds the handoff only)
- Revision check: handoff matches the code (base, reviewed SHA, changed files)
- Reviewer: Claude (Sonnet 5.5), 2026-12-15
- Skills applied: code-review

## 2. Overall decision
**FAIL** - the header logo is wrong on all four pages, and the visual and Lighthouse criteria are not verified.
Blocking items: R98-01; AC "Match Figma / Lighthouse" not verified.

## 3. Critical findings
None.

## 4. High findings
### R98-01 Header logo is squashed and the name appears twice
- File: apps/web/src/features/m5-platform/public/public-shell.tsx:34
- Evidence: `chainops-brand.png` is a 165x51 lockup (mark, "ChainOps", tagline). It is rendered at `width={32} height={32}` with no CSS override, and `<span>ChainOps</span>` follows it. Other screens use it at 165x51.
- Impact: every public page shows a distorted logo next to a second wordmark; Figma is not matched.
- Recommended fix: render it at `width={165} height={51}` with `alt="ChainOps"` and delete the span.
- Status: CONFIRMED (image size and code) - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R98-02 | Medium | public-pages.module.css:56 (`.nav`) | The four tabs (14px text, 20px side padding, no wrap) need about 390px, more than a 390px screen leaves. Likely horizontal scrolling on phones | At `max-width: 560px` reduce tab padding or let the nav wrap; check at 360px | POSSIBLE (open at 360px and 390px) | Open |
| R98-03 | Medium | docs/reviews/98/handoff.md | Says `:focus-visible` outlines are "verified in public-pages.spec.mjs"; the spec has no focus or CSS assertion | Correct the handoff | CONFIRMED | Open |
| R98-04 | Low | docs/reviews/98/handoff.md | The ASSUMPTION says all four frames show "Get Started". Only the home frame does; the other three have no header button | Correct the wording, so the design check covers both added links | CONFIRMED | Open |
| R98-05 | Low | public-pages.module.css `.header` | The workflow, security and docs frames have a divider under the header; none is drawn | Add a bottom border on those three | CONFIRMED | Open |
| R98-06 | Low | home-page.tsx:38, public-feature-page.tsx:28 | Declared image ratios (640x480, 640x520) differ from the files (618x527, 1448x1086), so the page can shift while loading | Use the files' own sizes | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Four pages open signed out | Met | Met | `next build` prerenders `/`, `/workflow`, `/security`, `/docs` as static |
| Sign in and sign up links work | Met | Met | Links to `/sign-in` and `/sign-up`; both routes exist; spec asserts the hrefs |
| Keyboard only | Met | Not verified | Native links, skip link and focus styles are in the code; no tab-order run |
| Match Figma frames; Lighthouse accessibility >= target | Partially met | Not met (R98-01); Lighthouse not verified | Copy matches the four frame exports; no rendered comparison |

Not counted as requirements: Lighthouse score >= 90 (handoff ASSUMPTION; the ticket gives no number).

## 7. Security observations
No security surface touched: static pages, no API, auth, permission or data change.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/web lint` | PASS | PASS |
| `pnpm typecheck` | PASS | PASS (from Turbo cache) |
| `pnpm --filter @chainops/web test` | PASS | PASS (both AC-98 tests run) |
| `pnpm test` (all packages) | PASS | not re-run |
| `turbo run build --filter=@chainops/web` | not reported | PASS |

- Root `pnpm lint` fails here on one git-ignored local file under `.github/modernize/.runtime/`. It is not part of this branch; the changed files pass Prettier.
- Coverage: the two tests check static markup only.
- Missing tests: none required beyond the manual browser checks.

## 9. Unverified items
- Rendered match with Figma, image fringes on a dark background, narrow screens: open the pages in a browser at 1440px, 390px and 360px.
- Keyboard order and visible focus: Tab through each page.
- Lighthouse accessibility: run it on the four pages.
- Whether each commit builds on its own: not checked.

---

## Review round 2 - 2026-12-15
- Previous reviewed SHA: 0a76931; new reviewed SHA: 5037fc6 (head 5f00d98 adds the handoff only); delta reviewed: 0a76931..5037fc6
- Revision check: handoff matches the code

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R98-01 | Open, High | Fixed and verified (code and spec) | public-shell.tsx renders 165x51, `alt="ChainOps"`, no span |
| R98-02 | Open, Medium | Partially fixed: not verified in a browser | Tabs now wrap with smaller mobile padding. `overflow-x: clip` on `.page` would hide any remaining overflow, so look for cut-off content at 360px |
| R98-03 | Open, Medium | Fixed and verified | Handoff now says the focus styles need a browser check |
| R98-04 | Open, Low | Fixed and verified | Handoff says only the home frame has "Get Started" |
| R98-05 | Open, Low | Partially fixed | Divider added on three pages, but `.header` is capped at 1280px, so the line stops short on wider screens; the frames run it full width |
| R98-06 | Open, Low | Fixed and verified | Sizes match the files; spec asserts them |

- New findings: R98-07 (Low, CONFIRMED, open): `public-feature-page.tsx` and `home-page.tsx` give `next/image` no `sizes`, so with `width={1448}` it asks for much larger images than the 560px shown. Fix: `sizes="(max-width: 900px) 100vw, 560px"`. This came with the round 1 fix for R98-06.
- Re-run by reviewer: web lint PASS, typecheck PASS (7/7), web tests PASS (72 + 183), web build PASS, Prettier on changed files PASS. `pnpm test` for all packages not re-run.
- Requirements: signed-out access and links Met. Keyboard, Figma match and Lighthouse accessibility still Not verified.
- Decision: **FAIL** - no open Critical or High code finding, but required criteria are still not verified. A browser check (1440px, 390px, 360px, Tab order) and Lighthouse accessibility scores for the four pages would settle it.

---

## Review round 3 - 2026-12-15
- Previous reviewed SHA: 5037fc6; new reviewed SHA: 9f93184 (head 5d1e0e7 adds the handoff only); delta reviewed: 5037fc6..9f93184
- Revision check: handoff matches the code

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R98-02 | Partially fixed | Fixed (developer's browser check; not reproduced by reviewer) | Developer reports no cut-off content at 390px and 360px |
| R98-05 | Partially fixed | Fixed and verified (code and spec) | A full-width wrapper carries the divider; header stays capped at 1280px inside it |
| R98-07 | Open, Low | Fixed and verified | Both images set `sizes` |

- New findings: none
- Re-run by reviewer: web lint PASS, typecheck PASS, web tests PASS (72 + 183), web build PASS, Prettier on changed files PASS. `pnpm test` for all packages not re-run.
- Requirements:

| Criterion | Result | Evidence |
|---|---|---|
| Four pages open signed out | Met | Static prerender |
| Sign in and sign up links | Met | Spec and existing routes |
| Keyboard only | Met, reported | Developer's manual check: tab order and visible focus |
| Matches Figma frames | Met, reported | Developer's manual comparison; copy also checked against the frame exports |
| Lighthouse accessibility | Met, reported | Developer's run: 100 on `/`, `/workflow`, `/security`, `/docs` |

- UNVERIFIED (owner: Dulmina03): the "reported" rows above. No report files or screenshots were saved. CI does not run these checks. The non-author run of the test steps (DoD A19) is still pending.
- For the design check: "Sign in" (all pages) and "Get Started" (three subpages) are not in the Figma headers.
- Decision: **PASS WITH WARNINGS** - no open code finding; the browser and Lighthouse results rest on the developer's report.

## After review round 3 - 2026-12-15
- CI e2e failed on PR #472: `apps/web/e2e/smoke.e2e.ts` still expected the placeholder heading "Home".
- Commit c0ec353, written by the reviewer (Claude), changes that one assertion to the real heading. It was not reviewed independently; the module owner should check it.
- All CI checks on c0ec353 pass, including e2e. The decision is unchanged.
