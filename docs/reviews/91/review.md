# Claude Review - #91 feat(web): add design tokens and base UI kit from Figma

## 1. Phase and reviewed revision
- Handoff: docs/reviews/91/handoff.md
- Module / developer / tool: platform (shared frontend) / kaveesha-neth / Codex
- Review range: 2241038eeca71d117783060dcb5d62c20fc95c9e...02c7763cc745000e9f03eb845db9d7d3b4fe6d40 (last code `075b753`; branch 91-design-tokens-ui-kit, PR https://github.com/intelli-collective/ChainOps/pull/338, draft)
- Revision check: the handoff matches the code. The merge-base is the stated base. The 15 changed files match §4. Between `02c7763` and head `f81935a` only `docs/reviews/91/handoff.md` changed. All 5 commits are by Kaveesha Nethmal, use the Conventional format and carry `Refs #91`. There are no co-author or AI-attribution lines and no `.only`/`.skip`. `main` has moved since the base; the branch is still MERGEABLE.
- Reviewer: Claude (Opus 5.5), 2026-12-06
- Skills applied: code-review + documentation-consistency (no business security surface is touched; the production exclusion of `/dev/ui` was checked)
- Validation evidence: docs/reviews/91/validation.md (commands, computed styles, contrast table, screenshots in `evidence/`)

## 2. Overall decision
**PASS WITH WARNINGS** - the implementation is sound and the remaining acceptance criteria are met. The lead deferred the light theme (R91-01) and the Figma screenshot comparison (R91-03) out of this PR on 2026-12-06. The remaining warnings are R91-02 (Medium) and R91-04 to R91-07 (Low).
Blocking items: none. Required before merge: fix R91-02 (one line) and rebase on `main`.

**Lead decision (Trishan, team lead / M1 owner, 2026-12-06):** "skip the light theme the figma comparison for now". Both items are deferred, not satisfied, and nothing claims a light theme or a Figma match. Follow-ups: #341 (light theme) and #342 (Figma comparison). Issue #91's acceptance list should point to them. R91-02 breaks `pnpm test` on the lead's machine, so fix it before merge. Rebase on `main` to pick up the fix for the two #87 integration failures (`4398a23`).

## 3. Critical findings
None

## 4. High findings
### R91-01 Acceptance criterion "Light theme works" is not met
- File: apps/web/src/app/layout.tsx:13, apps/web/src/styles/generate-tokens.mjs:6
- Evidence: `<html lang="en" data-theme="dark">`; the generator throws on any theme other than `dark`; `globals.css` sets `color-scheme: dark`. The handoff §6, PR body, README and Deferred-Decisions M1 all say the AC is unsatisfied and that the dark-only scope was approved by the developer, not the lead.
- Impact: issue #91 AC 2, first half, is not met. Under ADR-030 r5 and the ticket header, the platform reviewer is the lead (M1 owner), and a developer cannot approve a scope change on a lead-path ticket.
- Assessment: the deviation itself is justified. The Figma variable collections the snapshot was taken from have only a Dark mode (`modeId` checked; no `6:0` mode), and the issue says Figma is the visual authority and read-only. Inventing light values would break "Token values match the Figma variables". The structure (semantic aliases over primitives, `data-theme` hook, documented same-root override rule) leaves room for a later theme. Nothing claims light mode was implemented.
- Recommended fix: **formal lead action is required.** Either (a) edit #91's acceptance list to "Dark theme (only approved Figma mode) works; status colours have WCAG AA contrast", with a follow-up ticket "Light theme once Figma publishes a Light mode", or (b) leave the AC and keep the PR open. Then change "lead review pending" in `Deferred-Decisions/M1.md` LATER-M1-025/026 to the lead's name and date. No code change.
- Status: CONFIRMED - Deferred by lead (Trishan, 2026-12-06); follow-up #341

### R91-03 No Figma-vs-rendered screenshot comparison in the PR
- File: PR #338 body; docs/reviews/91/validation.md §6
- Evidence: AC 1 asks for "screenshot comparison in PR". The PR has no attachments. The handoff's reference capture is in the implementer's workspace only. The Figma connector in this review session was not authenticated, so I could not export the reference frame. I verified the snapshot → CSS → computed values with tests and in the browser, but not the snapshot against live Figma.
- Impact: AC 1 is not verified. A transcription error between Figma and `figma-tokens.json` would not be caught by any check here.
- Recommended fix: export frame `6290:40216` (or a Variables panel capture of the Atlas collection, Dark mode) read-only and attach it to PR #338 next to `evidence/dev-ui-1440-top.png` and `evidence/focus-primary.png`. Spot-check 5-10 values (canvas `#0b0a09`, card `#202020`, primary action `#74e6ef`/`#101818`, status error `#f06b70`/`#291416`, radius 8, button height 30). Anyone with Figma access can do this; no Codex time is needed.
- Status: CONFIRMED (missing) - Deferred by lead (Trishan, 2026-12-06); follow-up #342

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R91-02 | Medium | apps/web/src/styles/tokens.spec.mjs:146 | `new URL("./generate-tokens.mjs", import.meta.url).pathname` keeps percent-encoding, so in a checkout such as `.../L2 SE Project/...` Node is asked for `L2%20SE%20Project/...` and fails with `MODULE_NOT_FOUND`. The drift-check test then fails, and so do `pnpm --filter @chainops/web test` and root `pnpm test`. CI and the implementer's path have no spaces, so this was missed. The generator itself (line 126) correctly uses `fileURLToPath`. | `fileURLToPath(new URL("./generate-tokens.mjs", import.meta.url))` (already imported in the generator; import it in the spec). | CONFIRMED - 10/11 in the spaced worktree, 11/11 in a no-space worktree at the same SHA | Open (owner: developer) |
| R91-04 | Low | apps/web/src/styles/tokens.css:102 | Float32 line heights leak into CSS: `--co-type-*-line-height: 1.399999976158142`. Browsers compute 22.4px, so nothing renders wrong, but the value is noisy and differs from how colour channels are rounded. | Round unitless line heights in the generator (for example `Number(v.toFixed(4))`) and keep the raw value in the snapshot, as colours already do. | CONFIRMED | Open |
| R91-05 | Low | apps/web/src/styles/tokens.css:36-69; Deferred-Decisions/M1.md LATER-M1-025 | Primitives are named by value (`--co-palette-74e6ef`). The earlier recommended option said "name tokens by role, not by value". The semantic layer follows that, and components use only semantic roles, so this is acceptable. But if a Figma primitive changes value, its CSS name becomes misleading or all aliases change. | Record in LATER-M1-025 that primitives are value-named on purpose (or name them after the Figma primitive variable), and that components must use only `--co-<role>` names. A lint rule banning `--co-palette-` in `src/features/**` would enforce it. | CONFIRMED | Open (owner: lead) |
| R91-06 | Low | apps/web/src/app/dev/ui/ui-showcase.module.css:71 | At 360px the 64px display sample breaks inside a word ("confiden/ce") because of `overflow-wrap: anywhere`. Only the showcase is affected. | `overflow-wrap: break-word` for `.typeSample`, or scale the sample down on narrow viewports. | CONFIRMED (`evidence/dev-ui-360-full.png`) | Open (optional) |
| R91-07 | Low | apps/web/package.json:31 | `#ui/button` and `#dev/ui-showcase` subpath imports are a new import style in the repo, created to work around Turbopack's `.js` → `.tsx` substitution. They are documented in the README but not in Repository-Structure or Backend conventions, and each new shared component will need its own entry. | Lead: accept and record the pattern in Repository-Structure (frontend), or use a single `"#ui/*": "./src/lib/ui/*.tsx"` wildcard so new components need no new entry. | CONFIRMED | Open (owner: lead) |

Optional (not findings): the `:active` outline repeats the focus ring with no offset, which is acceptable. `--co-status-neutral-bg` and `--co-disabled-bg` share a source, which is documented.

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Token values match the Figma variables (screenshot comparison in PR) | Partially met | Not verified (snapshot → CSS Met; Figma → snapshot and PR screenshots missing) | validation §6; R91-03 - deferred by lead 2026-12-06 |
| Light theme works | Not met | Not met - deferred by lead 2026-12-06 (deviation justified) | R91-01 |
| Status colours have WCAG AA contrast | Partially met | Met | Status pairs 5.84-9.42; all text/surface pairs ≥ 4.78; focus ring ≥ 9.84 (validation §5) |
| `pnpm --filter web build` passes | Met | Met | `pnpm build` PASS locally; CI `build` PASS on `f81935a` |
| Scope: decision recorded in PR and Deferred-Decisions (UI kit, styling, icons) | - | Met (pending lead sign-off) | M1.md LATER-M1-025/026; PR body |
| Scope: colour, type scale, spacing, radius, shadow, status tokens | - | Met | `tokens.css`; shadow `none`, backed by 3 empty effect styles; supplements listed in the README as the ticket's "nearest existing one" rule requires |
| Scope: hidden `/dev/ui` | - | Met | dev 200, prod 404, `noindex, nofollow`, not linked |
Not counted as requirements: the Button component (not in the ticket scope list, but the title says "base UI kit", so it is in scope); light-theme design (no approved Figma source).

## 7. Security observations
- No business security surface (A-K) is touched. No contracts, migrations, permissions or secrets are involved.
- `/dev/ui` exclusion: the `NODE_ENV !== "development"` guard calls `notFound()`. The production build prerenders the route as a static 404 (verified with `next start`). The showcase reads only the committed public token snapshot, so nothing sensitive would leak even if it were exposed.
- Dependencies: two exact pins with ISC and OFL-1.1 licences. The supply-chain policy passed on frozen install, and no release-age exclusion or override was added (the workspace and `.npmrc` are unchanged). The lockfile delta adds the two packages and binds Next's optional `@opentelemetry/api` peer to the version already present.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm install --frozen-lockfile` | PASS | PASS |
| `pnpm lint` | PASS | PASS |
| `pnpm typecheck` | PASS | PASS |
| `pnpm test` | PASS (900) | FAIL in a spaced path (R91-02); PASS in a no-space path: 611 + 254 + 11 |
| `pnpm --filter @chainops/web tokens:check` | PASS | PASS |
| `pnpm build` / web build | PASS | PASS |
| `node --test .github/scripts/test/*.test.mjs` | PASS 34 | PASS 34 |
| `pnpm test:int` | FAIL (2 baseline) | PR head: FAIL 169/171, the same two `database.int.spec.ts` #87 tests (pre-existing, not from #91). Current `main` `e2e4226`: PASS 187/187, fixed by `4398a23`. Rebase to pick up the fix. |
| Browser / a11y | NOT RUN (delegated) | PASS (validation §4-5) except Figma side-by-side |
- Coverage and the quality of the tests: the generator tests are good. They check determinism with reversed input, alias preservation, primitive round-trip, both alias type directions plus intermediate chains, missing/cyclic aliases, invalid values, provenance, a non-destructive drift check and source contrast. Test names use `[#91]` because the ticket has no AC IDs (TST-02); that is acceptable.
- Missing tests: no component test for `Button` (default `type="button"`, variant class, passthrough of `disabled`). The repo has no web test runner yet, so this is acceptable for now; add one with the first web test-runner ticket.

## 9. Unverified items
- Figma → `figma-tokens.json` values: export the reference frame or Variables panel and compare (R91-03).
- Exact Inter binary revision against Figma's font: Figma does not expose it. The rendered metrics look like Inter, but pixel-level glyph fidelity is not verified.
- Light-theme behaviour: nothing to verify until Figma has a Light mode.
