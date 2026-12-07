# Claude Review - #105 feat(web): add form, dialog, confirm and toast components

## 1. Phase and reviewed revision
- Handoff: docs/reviews/105/handoff.md
- Module / developer / tool: Platform (shared web) / Kaveesha Nethmal / Codex
- Review range: `447319804e709c33edb449e7891c53c189c0b230...4c9db6091395d496d40572774afbe438465c78ff` (branch `105-form-dialog-toast`, PR https://github.com/intelli-collective/ChainOps/pull/368, draft)
- Revision check: handoff matches the code. `git merge-base origin/main 4c9db60` is the stated base; `--name-status` matches the 21 listed files; `4c9db60..822c78a` adds only `docs/reviews/105/` handoff, validation and evidence. All 14 commits are Conventional with `Refs #105`; no co-author or AI trailers.
- Reviewer: Claude (Claude Code), 2026-12-07
- Skills applied: code-review + security-deployment-review (surfaces I and K only) + documentation-consistency

## 2. Overall decision
**FAIL** - pressing Escape twice closes a dialog that is pending or non-dismissible, and React still treats it as open. On the typed confirmation, the failure message is lost and the trigger stops working.
Blocking items: R105-01

## 3. Critical findings
None.

## 4. High findings
### R105-01 Consecutive Escape presses close a pending or non-dismissible modal and desynchronize controlled state
- File: `apps/web/src/components/dialog/dialog.tsx:112-118`, `apps/web/src/components/dialog/typed-confirm.tsx:69-71`
- Evidence: Chromium 158 (Playwright 1.63), dev showcase. Two back-to-back `Escape` presses fire `cancel` twice and then a native `close`, even though `onCancel` calls `preventDefault()`. This matches Chromium's close-watcher rule: without user activation, a repeated close request skips the cancelable step. Observed and repeated 2/2 for each case:
  - Pending typed confirmation, success path: the native dialog closes while the operation is still in flight. Focus returns to "Open typed confirmation". The operation then completes in the background.
  - Pending typed confirmation, rejection path: after `onConfirm` rejects, the `role="alert"` text "Confirmation failed. Try again." is in the DOM but not rendered (`getClientRects().length === 0`). Clicking "Open typed confirmation" does nothing, because `typed` is still `true`. The confirmation cannot be reopened until the user reloads or removes it.
  - Locked plain `Dialog` (`dismissible={false}`): the dialog closes on the second Escape.
  The cause: `onClose` forwards to `onOpenChange(false)`. `TypedConfirmDialog`'s `dismiss()` refuses while `inFlight`, so the parent keeps `open` true while the native `<dialog>` is closed. The layout effect depends on `[open, initialFocus]`, so it never calls `showModal()` again. With a single Escape, or with a DOM read between presses, the dialog stays open. The PR's browser check only presses Escape once while pending (`browser-check.cjs:212`), so it passes.
- Impact: a user who presses Escape twice to stop a destructive typed confirmation sees it close and thinks they cancelled. The operation still runs. If it fails, the error is invisible and the control stays stuck. This breaks the handoff's claim that "Typed confirmation suspends dismissal only while its submission is pending" and the `dismissible={false}` contract. Every future screen that uses `#ui/typed-confirm` or a locked `Dialog` inherits the problem.
- Recommended fix: keep the native state tied to `open`. In `onClose`, if `open` is still true after `onOpenChange(false)` is refused, or `dismissible` is false, call `showModal()` again and restore focus inside the dialog. Optionally also set the `closedby` attribute (`"none"` when not dismissible), with the re-show as the fallback. Add a browser regression with two back-to-back Escapes for: pending success, pending rejection (alert visible, trigger reopens later) and a locked dialog.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R105-02 | Medium | `apps/web/src/components/dialog.spec.mjs`, `toast.spec.mjs`; `docs/reviews/105/browser-check.cjs` | Dialog lifecycle, focus wrap and restore, the pending guard, and toast expiry, pause and promotion are tested only by a manual browser script outside `pnpm test` and CI. The CI specs render static markup only (2 dialog tests, 1 toast test). So R105-01 and any future regression in these paths pass CI. | Add the R105-01 cases to the browser check now. Track running it, or an equivalent lifecycle test, in CI (relates to #102). | CONFIRMED | Open |
| R105-03 | Medium | `docs/predev/07-Development-Plan/Deferred-Decisions/M1.md:35-37` | LATER-M1-028 is relabelled DECIDED on the developer's Checkpoint 1 authorization. M1.md:3 says platform items are decided by the lead (Trishan), with Kaveesha as design lead, and recorded as `DECIDED (date, #issue)`. The entry itself says lead approval is still pending. | Label it PROPOSED, or keep it open, until Trishan0 decides on the PR. Then record `DECIDED (2026-12-07, #105)` with the lead as source. | CONFIRMED | Open |
| R105-04 | Low | `docs/reviews/105/browser-check.cjs:6,301` | The evidence script cannot be reproduced as committed. It hard-codes `executablePath: "/usr/bin/chromium"`. Its default dev URL `127.0.0.1:3011` is blocked by Next 16 dev (`allowedDevOrigins`), so the page never hydrates and the first dialog step times out. | Read the executable path from an env var, or use Playwright's default, and default the dev URL to `localhost`. List both in validation.md. | CONFIRMED | Open |
| R105-05 | Low | `apps/web/src/components/toast/toast.tsx:118-123` | Dismissing a toast with the keyboard unmounts the focused button, and focus falls to `<body>`. No focus target is kept (WCAG 2.4.3). | Move focus to the next toast's dismiss button, or back to the previously focused element. | CONFIRMED (code trace) | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Component tests incl. server field-error display | Met | Met | `forms.spec.mjs` (3), `problem-fields.spec.mjs` (2), `dialog.spec.mjs` (2), `toast.spec.mjs` (1). Server field errors render through `mapProblemFields` + `FieldError` with `aria-invalid`/`aria-describedby`. Re-run: 66/66 web tests pass. Lifecycle depth is weak, see R105-02. |
| Dialogs trap focus and close on Escape | Met | Met | Re-ran `browser-check.cjs`: Tab/Shift+Tab wrap, dynamic and disabled controls, focus restoration and Escape close all pass. R105-01 is the opposite failure: a dialog closes when it must not. |

API-11 / Error-Codes fidelity: `problem-fields.ts` accepts only `status 400` + `PLATFORM_VALIDATION_FAILED`. It validates each `FieldError` (`path`, `code`, `message`) as `contracts.d.ts` defines it. Registered paths match exactly. Unmatched or empty paths go to the summary. The generic text is exactly "Some fields need attention." (Error-Codes.md:50). No contract, enum, payload or dependency changes (R4 respected).
Not counted as requirements (proposals or open questions): the LATER-M1-028 "DECIDED" entry (R105-03); Figma SVG parity (handoff: unverified after HTTP 403).

## 7. Security observations
- I (environment separation): `page.tsx` imports the showcase only when `NODE_ENV === "development"` and calls `notFound()` otherwise. Re-verified: the optimized build's `.next/static` and `.next/server/app` contain no `interaction-showcase`, synthetic feedback or demo-address strings, and production `GET /dev/ui` returns 404.
- K (UI duplicate suppression): the `inFlight` ref plus the disabled submit button block a second `onConfirm` while one is pending. Re-verified, call count stays 1 with a forced extra submit. The visibility guarantee around it fails (R105-01). There are no backend writes or idempotency changes; server idempotency stays authoritative.
- ADR-021 rule 5.2: all server and caller text renders through React escaping, and no `dangerouslySetInnerHTML` or `innerHTML` was added. No secrets in fixtures. No auth, permission, signer or sandbox surface touched.
- Toast live region while a modal is open: checked the Chromium accessibility tree, and the `role="status"` region is not ignored. Screen-reader speech is still unverified (§9).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm install --frozen-lockfile` (Node 24.23.0, pnpm 12.25.1) | PASS | PASS |
| `pnpm --filter @chainops/web test` | PASS | PASS - 18 + 48 = 66/66 (after `pnpm build`; in a fresh worktree it fails first on the missing `@chainops/contracts/dist`, an ordering prerequisite, not this change) |
| `pnpm typecheck` | PASS | PASS |
| `pnpm lint` | PASS | PASS |
| `pnpm build` | PASS | PASS - production `/dev/ui` 404, artifact scan clean |
| `node docs/reviews/105/browser-check.cjs` | PASS | PASS - run from a scratch copy that changed only the Chromium path and evidence folder, with `CHAINOPS_DEV_URL=http://localhost:3011` (R105-04) |
| `pnpm test` (workspace), `pnpm test:int` | PASS | not re-run; CI `test-unit` and `test-integration` succeeded at `4c9db60` (all 11 jobs green) |
- Coverage and the quality of the tests: no coverage report. The browser script covers the main paths well (8 widths, parent-width panels, short viewports, Strict Mode, stale submissions, rejection and retry, toast pause and expiry). The CI-run specs cover markup and the mapper only.
- Missing tests: back-to-back Escape on pending and locked dialogs (R105-01); lifecycle tests that run in CI (R105-02); focus after toast dismissal (R105-05).

## 9. Unverified items
- Screen-reader speech for toasts, field errors and the pending status. Verify with NVDA or VoiceOver.
- Behaviour in Firefox and Safari, including whether R105-01 appears there. Only Chromium was exercised.
- Physical mobile keyboards, browser toolbar zoom, Android back gesture on a pending dialog (likely the same close-watcher path as R105-01).
- Exact Figma SVG asset parity (handoff: download HTTP 403) and the per-node token provenance in validation.md. Not re-measured against Figma.
- Lead (Trishan0) decision on LATER-M1-028 and on the single-PR size exception.
