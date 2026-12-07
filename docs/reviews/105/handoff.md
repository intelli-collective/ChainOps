# Review Handoff - #105 feat(web): add form, dialog, confirm and toast components

## 1. Phase

- Ticket: #105 / T-P-023 - Shared forms and interactions
- Module: Platform, shared web
- Developer: Kaveesha Nethmal
- Development tool: Codex
- Date: 2026-12-07

## 2. Objective

Deliver shared native controls and server field feedback, accessible dialogs and typed confirmation, and transient notification primitives. Prove responsive behavior and production isolation of the synthetic showcase.

## 3. Implemented

- Native text input, select, checkbox and textarea with shared field composition and a safe API-11 mapper.
- Controlled native modal with local Tab wrapping, focus restoration and a typed confirmation composition.
- Toast provider with ordered, bounded presentation, pauseable expiry, persistent warning and error, and polite announcements.
- Development-only showcase and Chromium regression across viewport and parent widths.

## 4. Changed files

- `M` `apps/web/package.json`
- `A` `apps/web/src/app/dev/ui/interaction-showcase.tsx`
- `M` `apps/web/src/app/dev/ui/ui-showcase.module.css`
- `M` `apps/web/src/app/dev/ui/ui-showcase.tsx`
- `A` `apps/web/src/components/dialog.spec.mjs`
- `A` `apps/web/src/components/dialog/dialog.module.css`
- `A` `apps/web/src/components/dialog/dialog.tsx`
- `A` `apps/web/src/components/dialog/typed-confirm.tsx`
- `A` `apps/web/src/components/forms.spec.mjs`
- `A` `apps/web/src/components/forms/fields.module.css`
- `A` `apps/web/src/components/forms/fields.tsx`
- `A` `apps/web/src/components/forms/problem-fields.ts`
- `A` `apps/web/src/components/problem-fields.spec.mjs`
- `A` `apps/web/src/components/toast.spec.mjs`
- `A` `apps/web/src/components/toast/toast.module.css`
- `A` `apps/web/src/components/toast/toast.tsx`
- `M` `apps/web/src/styles/README.md`
- `M` `apps/web/src/styles/figma-tokens.json`
- `M` `apps/web/src/styles/tokens.css`
- `M` `docs/predev/07-Development-Plan/Deferred-Decisions/M1.md`
- `A` `docs/reviews/105/browser-check.cjs`

## 5. Approved references

- `docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md` rules 3, 4 and 10, ADR-007 rules 6–9, ADR-021 rule 5, ADR-029 Rule 0, ADR-030 and ADR-031.
- `docs/predev/02-Platform/API-Conventions.md` API-10, API-11 and API-23, and `docs/predev/04-Contracts/contracts.d.ts` §17 and `FieldError`.
- `docs/predev/07-Development-Plan/Deferred-Decisions/M1.md` LATER-M1-028. Kaveesha Nethmal authorized Checkpoint 1 directly. Trishan0's required human PR review remains pending.
- [Finalized 11-25](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6290-39578). Contrast adaptations, source-node provenance and fallback asset limitations are in [validation.md](validation.md).
- Not approved / open: general API client and screen error handling in #119 and #136. Complex production forms may reopen the library decision under the documented criteria.

## 6. Acceptance criteria

| AC | Status (Met / Partially met / Not met / Not verified) | Evidence |
| --- | --- | --- |
| Component tests incl. server field-error display | Met | `apps/web/src/components/{forms,problem-fields,dialog,toast}.spec.mjs` and `browser-check.cjs`. |
| Dialogs trap focus and close on Escape | Met | `browser-check.cjs` and `evidence/browser-results.json`. |

## 7. Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace | PASS | Pinned Node and pnpm. |
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | Workspace | PASS | Includes web component tests and token drift. |
| `pnpm test:int` | PostgreSQL Testcontainers | PASS | 401 passed and 1 skipped across 53 files. |
| `pnpm build` | Workspace | PASS | Optimized output. |
| `node docs/reviews/105/browser-check.cjs` | Chromium, development and optimized production | PASS | See command environment and evidence in validation.md. |
| GitHub Actions | Reviewed revision | PASS | [All 11 jobs passed](https://github.com/intelli-collective/ChainOps/actions/runs/47759007357), including migrations and commit hygiene. |

- Coverage: UNAVAILABLE - no coverage reporter was used.
- Not run, and why: optional Hardhat RPC test gated by environment, Compose product E2E tracked in #102, screen reader and physical mobile keyboard unavailable.
- Test limitations: Chromium only. Zoom used CDP visual scaling and reduced layout width. Exact SVG asset parity is unverified.

## 8. Known limitations and unfinished items

- Form consumers own their schema conversion and error display, and may integrate the mapper when #119/#136 land.
- R91-02, #349 and #102 remain outside this ticket. Kaveesha approved the single-PR exception. Actual sizes are in validation.md.
- Genuine Claude review and Trishan0 human review remain pending. Keep the PR in draft at Checkpoint 2.

## 9. Git

- Base branch: main
- Base commit SHA: `447319804e709c33edb449e7891c53c189c0b230`
- Implementation branch: `105-form-dialog-toast`
- Reviewed implementation commit SHA: `4c9db6091395d496d40572774afbe438465c78ff`
- Pushed to origin: yes
- Working tree at handoff: clean after publishing this handoff and its companion validation.
- PR: [#368 (draft)](https://github.com/intelli-collective/ChainOps/pull/368)

## 10. Instructions for Claude's review

- Use `chainops-code-review` for #105 and publish the independent `docs/reviews/105/review.md`.
- Review range: `447319804e709c33edb449e7891c53c189c0b230...4c9db6091395d496d40572774afbe438465c78ff`.
- Focus first on native form semantics and APIs, API-11 fidelity and safe mapping, focus wrapping/restoration, async guards and stale lifecycles, toast accessibility and cleanup, responsive layout and production showcase isolation.
- Security surfaces touched: I for development/production separation and K for UI duplicate suppression. ADR-021 governs rendering server error text. No business write, permission, or backend idempotency changes.
- Documentation consistency check needed: yes, LATER-M1-028 and token provenance.
- Commands to rerun: `pnpm --filter @chainops/web test`, `pnpm typecheck`, and focused Chromium and production checks in validation.md.
- Out of scope: business screens, API transport, persistent notifications, R91-02, #349 and #102.

## Fix round 1

- Original independent review: [bf92aed](https://github.com/intelli-collective/ChainOps/blob/bf92aedf7f62d5a2500f68fb16c1674b44acf61a/docs/reviews/105/review.md), verdict FAIL. The branch copy of `review.md` is byte-identical and retains its original Git author after autosquash.
- Reviewed implementation before fixes: `4c9db6091395d496d40572774afbe438465c78ff`. Corrected implementation for independent delta review: `8294f9dea9385b3189dd329f5d5b371e4d14ec4a`.
- Latest `main` at the rebase: `447319804e709c33edb449e7891c53c189c0b230`, also the original base. Use `git diff 4c9db6091395d496d40572774afbe438465c78ff 8294f9dea9385b3189dd329f5d5b371e4d14ec4a` or compare the two base-to-implementation ranges with `git range-diff`.

| Finding | Change | Evidence |
| --- | --- | --- |
| R105-01 | The local Escape guard and native `closedby` policy protect locked dialogs. A native close that bypasses cancellation resynchronizes the modal with controlled `open`. | `dialog.tsx`, `dialog.spec.mjs`, consecutive Escape and forced native-close regressions in `browser-check.cjs`. |
| R105-02 | Added locked, pending success and rejection, reopen and focus regressions. Permanent browser CI belongs to [#102](https://github.com/intelli-collective/ChainOps/issues/102). | `browser-check.cjs` and Round 1 [validation](validation.md#fix-round-1). |
| R105-03 | LATER-M1-028 is OPEN and the native architecture remains the #105 implementation proposal. Trishan0's formal decision is pending. | `Deferred-Decisions/M1.md` and web foundation usage notes. |
| R105-04 | Playwright defaults to its own Chromium and a localhost URL. Project-specific settings have documented environment overrides. | `browser-check.cjs` and [browser prerequisites](validation.md#browser-harness). |
| R105-05 | Dismissal moves focus to the next or previous toast, or returns it to the point of entry to the list. | `toast.tsx` and keyboard dismissal and expiry assertions in `browser-check.cjs`. |

- Validation: Frozen install, lint, typecheck, unit, integration, token drift, optimized build and Chromium checks passed. GitHub Actions passed all 11 jobs on the rebased change set. See [Round 1 results](validation.md#fix-round-1).
- Independent action: use `chainops-code-review` in Claude Code to verify this delta and append an independent review round. Keep the PR in draft until the independent verdict permits proceeding. Human approval remains with Trishan0.
