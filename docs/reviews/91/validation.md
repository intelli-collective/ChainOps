# Validation evidence - #91 design tokens and base UI kit

Independent validation by Claude Code (Opus 5.5) on 2026-12-06 for PR #338, head `f81935a2cff2213de88cdc55612d32dd7f7cb471` (code revision `075b753`, docs revision `02c7763`). Companion to `review.md`, which holds the findings and the decision. All results below come from commands and browser sessions run during this review. Nothing is copied from the handoff.

## 1. Environment
- Linux, Node 24.23.0, pnpm 12.25.1, Docker 29.10.1, Google Chrome (headless, driven over the DevTools protocol; the Chrome extension was not connected).
- Two detached worktrees at the PR head: one whose path contains spaces (`.../L2 SE Project/review-91`), one with no spaces (scratch directory). The user's working tree was not touched.
- Servers: `next dev --port 3100` (development) and `next start --port 3101` after `pnpm build` (production).

## 2. Automated checks

| Command | Result | Notes |
|---|---|---|
| `pnpm install --frozen-lockfile` | PASS | "Lockfile passes supply-chain policies". No changes to `pnpm-workspace.yaml` or `.npmrc` in the diff, so no release-age exclusions or overrides. |
| `pnpm lint` (includes `tokens:check`) | PASS | |
| `pnpm typecheck` | PASS | |
| `pnpm --filter @chainops/web tokens:check` | PASS | generated `tokens.css` matches the snapshot |
| `pnpm test` (turbo, `--continue`) | **FAIL in a path with spaces**; PASS otherwise | contracts 611/611, api 254/254. Web: 10/11 in the spaced checkout (drift-check test, see R91-02); 11/11 in the no-space worktree. |
| `node --test .github/scripts/test/*.test.mjs` | PASS 34/34 | |
| `pnpm build` (includes `@chainops/web` build) | PASS | `/dev/ui` is prerendered as static (`○`); in production it serves the 404 page |
| `pnpm test:int` on PR head | FAIL 169/171 (20 files, 1 failed) | Both failures are in `apps/api/src/platform/db/database.int.spec.ts`: line 107 (`[#87 AC1]`, journal length expected 3, got 6) and line 192 (`[#87]`, `EISDIR`). These are the same two baseline failures the handoff reports. The PR changes no backend code. | |
| `pnpm test:int` on current `main` (`e2e4226`) | **PASS 187/187** (21 files) | Fixed upstream by `4398a23` (#127), which updated `database.int.spec.ts`. The failures are therefore pre-existing and **not a regression from #91**; they go away when the branch is rebased on `main`. | |
| CI on head `f81935a` (`gh pr checks 338`) | PASS 9/9 | build, commit-hygiene, commitlint, install, lint, pr-body, pr-title, test-unit, typecheck |

Handoff claim "900 local tests": not reproduced exactly. This run gives 876 unit tests (611 + 254 + 11) plus 34 CI-script tests. The difference is not material.

## 3. Dependencies

| Package | Pinned | Published | Licence | Check |
|---|---|---|---|---|
| `lucide-react` | 1.87.0 (exact) | 2026-12-03T06:14Z | ISC | Peer `react ^16.5.1 \|\| … \|\| ^19.0.0` covers React 19.3.1. Individual import `lucide-react/icons/chevron-down` builds and renders. 1.88.0 was published 2026-12-05T06:11Z, so it was inside the 24 h window when the change was made. |
| `@fontsource-variable/inter` | 5.3.0 (exact) | - | OFL-1.1 | No runtime dependencies |
| `@opentelemetry/api` (lock only) | 1.10.0 | - | - | Next's optional peer is now bound to the workspace version that was already in the lockfile. It is not a new package. |

## 4. Browser validation (development, 1440x900 unless stated)

| Check | Result | Evidence |
|---|---|---|
| `GET /dev/ui` (dev) | 200 | curl |
| `GET /dev/ui` (production `next start`) | 404, "This page could not be found." | curl, `evidence/prod-dev-ui-404.png` |
| `GET /` dev / prod | 200 / 200 | curl |
| Robots meta | `noindex, nofollow` | served HTML |
| Inter loaded | `Inter Variable` face status `loaded`; `document.fonts.check` true for 400/16px, 600/12px, 700/36px | CDP |
| Root tokens (computed) | `--co-bg-canvas #0b0a09`, `--co-action-primary-bg #74e6ef`, `--co-border-focus #74e6ef`, `--co-text-primary #edf3f1`, `--co-status-info-bg #0a2825`, `--co-disabled-fg #66736e`, `--co-space-md 16px`, `--co-radius-md 8px`, `--co-button-height 30px`, `--co-type-body-line-height 1.4`; `data-theme="dark"`, `color-scheme: dark` | CDP |
| Body | bg `rgb(11,10,9)`, text `rgb(237,243,241)`, `"Inter Variable"` 16px / 22.4px | CDP |
| Buttons (computed) | All 30px tall, 8px radius, 12px inline padding, Inter 12px/600, line height 16.8px. Primary `#74e6ef`/`#101818`, secondary `#242b2a`/`#e4edeb`, caution `#332528`/`#f0a4a9`, disabled `#151d1b`/`#66736e`, cursor `not-allowed`. Chevron SVG has `aria-hidden="true"`. All `type="button"`. | CDP |
| Hover | `text-decoration: underline`; background unchanged (as documented) | CDP mouse move |
| Keyboard order | Tab → Continue → Select project → Review warning → (disabled skipped) → Next dev-tools portal | CDP key events |
| Focus ring | `solid 2px rgb(116,230,239)`, offset 2px on every enabled variant | CDP, `evidence/focus-primary.png` |
| Activation | Enter activates "Continue"; Space activates "Select project"; the disabled button cannot be focused and `click()` fires no handler | CDP |
| Long label, 360px | Caution label replaced with a 90-character string: the button wraps to 34px tall, 297px wide; document width 345 ≤ viewport 360; no horizontal overflow | CDP, `evidence/dev-ui-360-full.png` |
| 768px | No overflow (753 ≤ 768); long-label button 550x30 | `evidence/dev-ui-768-full.png` |
| Console | No errors or exceptions from the page. One 404 for `/favicon.ico`, which also happens on main and is not from this PR. | CDP |
| Cosmetic | At 360px the 64px "display" sample breaks inside a word ("confiden-ce") because of `overflow-wrap: anywhere`. Only affects the showcase. | `evidence/dev-ui-360-full.png` |

## 5. Contrast (WCAG 2.2, computed from the emitted hex values; all alpha = 1)

Text on surfaces (needs ≥ 4.5):

| Surface | primary | secondary | muted | link |
|---|---|---|---|---|
| canvas `#0b0a09` | 17.61 | 9.09 | 6.55 | 9.71 |
| shell `#111111` | 16.81 | 8.67 | 6.25 | 9.27 |
| section `#171717` | 15.96 | 8.23 | 5.93 | 8.80 |
| card `#202020` | 14.50 | 7.48 | 5.39 | 8.00 |
| nested `#272727` | 13.30 | 6.86 | 4.94 | 7.33 |
| control `#242b2a` | 12.86 | 6.63 | 4.78 | 7.09 |
| elevated `#292929` | 12.95 | 6.68 | 4.81 | 7.14 |
| input `#080e0d` | 17.32 | 8.94 | 6.44 | 9.56 |

Pairs (needs ≥ 4.5): status success 9.42, warning 8.78, error 5.84, info 7.68, neutral 7.88; button primary 12.27, secondary 12.11, caution 7.37; tab default 9.28, tab selected 7.19. Disabled button 3.47: inactive controls are exempt under SC 1.4.3, so this is not a failure.

Non-text (SC 1.4.11, needs ≥ 3): the focus ring `#74e6ef` against every surface measures 9.84-13.48 (pass). The control border `#53615e` measures 3.05 on canvas and 2.51 on card; no input uses it yet, so judge it when inputs ship. Secondary/caution button fills against canvas measure 1.37/1.35. That is acceptable, because the text label identifies the control and SC 1.4.11 does not require a visible boundary.

Other criteria:
- 2.5.8 Target size: 30px tall, ≥ 77px wide. Pass.
- 2.4.7 / 2.4.11 Focus visible and not obscured: pass on the showcase.
- 4.1.2 Name, role, value: native `<button>` elements with text names; the icon is hidden. Pass.
- 1.4.1 Use of colour: status samples carry a visible text name. Pass for the showcase; real status badges are a later ticket.

## 6. Figma fidelity

| Item | Result |
|---|---|
| Snapshot provenance | `figma-tokens.json`: file `WS4Vdr0VXtoBYKx1FatKyX`, page `6290:39578`, reference node `6290:40216`, captured 2026-12-05. 93 records: 46 finalized-atlas, 34 finalized-primitive, 5 supplemental, 4 supplemental-primitive, 4 shared-geometry. Also 6 text styles and 3 effect styles (all empty). |
| Snapshot → CSS | Verified by tests and by computed values: every alias is emitted as `var()`, every primitive round-trips within 1e-5 per channel, and output is order-independent |
| Snapshot → live Figma | **Not verified.** The Figma MCP server in this session was not authenticated, and no reference export was committed (the handoff's `/workspace/chainops-stage2/dashboard-reference.png` is not reachable from here). |
| Rendered vs Figma side-by-side | **Not produced.** Only the rendered side was captured (section 4). |

Supplying a Figma frame export of `6290:40216` (or authenticating the Figma connector) is the only remaining step for AC 1.

## 7. Evidence files
`evidence/dev-ui-1440-top.png`, `evidence/focus-primary.png`, `evidence/dev-ui-768-full.png`, `evidence/dev-ui-360-full.png` (with the long-label edit), `evidence/prod-dev-ui-404.png`. All are real captures from headless Chrome against the PR head.
