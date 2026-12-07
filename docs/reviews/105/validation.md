# Validation — #105 shared form and interaction components

Implementation `4c9db6091395d496d40572774afbe438465c78ff`, based on `447319804e709c33edb449e7891c53c189c0b230`. Draft [PR #368](https://github.com/intelli-collective/ChainOps/pull/368).

Kaveesha Nethmal authorized native React forms with shared Zod, the validation-only API-11 adapter, native modal focus wrapping, typed matching and async policy, scoped toast state, visual adaptations, responsive component architecture and one PR. Trishan0 is the requested platform reviewer. No dependencies, backend changes or contract changes. See [LATER-M1-028](../../predev/07-Development-Plan/Deferred-Decisions/M1.md#later-m1-028--form-library-platform--open).

| Issue criterion | Result | Evidence |
| --- | --- | --- |
| Component tests incl. server field-error display | Met | `forms.spec.mjs`, `problem-fields.spec.mjs`, `dialog.spec.mjs`, `toast.spec.mjs` and `browser-check.cjs`. |
| Dialogs trap focus and close on Escape | Met | Chromium verifies wrapping and Escape dismissal, including repeat opens, dynamic and disabled controls, an empty tab sequence, focus restoration and unmount. Typed confirmation suspends dismissal only while its submission is pending. |

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace | PASS | Node 24.23.0 and pnpm 12.25.1. Lockfile and supply-chain policy pass. |
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | Workspace | PASS | 66 web tests/subtests, 24 config tests, 611 contracts tests and 348 API unit tests passed. |
| `pnpm --filter @chainops/web tokens:check` | Generated token drift | PASS | Scoped form stroke regenerates exactly. |
| `pnpm test:int` | PostgreSQL 18 Testcontainers | PASS | 401 passed and 1 skipped across 53 files. |
| `pnpm build` | Workspace optimized production | PASS | Next 16.5.0. Production HTTP 404 and artifact scan passed. |
| `CHAINOPS_PROD_URL=http://127.0.0.1:3013 node docs/reviews/105/browser-check.cjs` | Chromium 156, Playwright 1.62.1 | PASS | `NODE_PATH` points to the prepared Playwright installation. See evidence. |
| GitHub Actions | Implementation SHA | PASS | [All 11 jobs passed](https://github.com/intelli-collective/ChainOps/actions/runs/47759007357), including migrations and commit hygiene. |

Coverage unavailable. The runner did not emit coverage. Product Compose E2E, screen-reader speech and physical mobile keyboards were not run. The optional Hardhat-only integration case requires `CHAINOPS_LOCAL_RPC_URL`. An earlier local integration attempt hit a RootlessKit port collision on 32778 during Testcontainers setup. The same command was retried without changes to the suite. Known unrelated work includes R91-02, #349, #102 and API integration in #119/#136.

## Browser and production evidence

- Chromium verified 1440, 1280, 1024, 900, 768, 600, 360 and 320 px widths. Independent 148, 188 and 232 px desktop panels gave the field 116, 156 and 200 px, respectively. The page retained focus and entered values while resizing. Dialogs measured 560 px on desktop and 282 px at 320 px. Portrait, landscape and a 170 px-high viewport covered internal scrolling and action reachability.
- Chromium CDP applied 2× visual zoom and a smaller layout viewport. Browser toolbar zoom and physical soft-keyboard behavior were unavailable in the headless environment. Scoped selections keep native keyboard and single-line text editing behavior.
- Strict Mode showcase tests cover native validation semantics, multiple inline and form-level error messages, text escaping in component tests, stale responses, repeat and direct modal opens, disabled/dynamic controls, removed triggers, pending confirmation, rejection and retry, and stale completion after reopen. A bounded toast queue, keyboard dismissal, polite live-region additions, hover/focus pause, persistence and expiry across resizing were exercised.
- Rendered control border is 3.44:1 against its fill and 3.13:1 against the card. Error borders measured 6.01:1 and 5.46:1 against the same adjacent colors. Focus outline against card was 11.10:1. Default input text measured 15.96:1. Toast text measured 13.92:1 or higher, severity icons 5.84:1 or higher, and dismissal icon against its button 12.11:1. See [toast contrast measurements](evidence/toast-contrast.json). Disabled controls use the existing disabled tokens. These are targeted measurements.
- The optimized build had neither the showcase client module path nor its synthetic feedback and address strings in `.next/static` or `.next/server/app`. Production served HTTP 404 for `/dev/ui`. The development interaction pass recorded no page errors or hydration errors. The browser reports the expected failed resource on the production 404 navigation.
- [Measurements](evidence/browser-results.json) · [Narrow validation](evidence/fields-360.png) · [Desktop confirmation](evidence/typed-1440.png) · [Short toast viewport](evidence/toast-320.png)

## Design evidence and size

- [Finalized 11-25](https://www.figma.com/design/WS4Vdr0VXtoBYKx1FatKyX/?node-id=6290-39578) controls the visual reference. Input and label `6290:39766` / component `2:73`, select `6616:23944`, textarea `6616:23956`, validation `6290:41881`, modal `6290:46494` / `6065:17714`, typed popup `6290:44564` / `5078:589`, and success toast `6800:23188` / `6752:79716`.
- Scope the control stroke `#58726b` to forms, from `I6290:44564;5078:636`. Use Atlas focus `6688:22871`, error foreground `6688:22884` and success `6688:22886` / `6688:22882`. Figma’s white toast text on `#008b3a` measured 4.42:1, so the toast uses Atlas severity pairs. The existing generator emits the one new CSS declaration.
- CSS-driven responsive sizing, native checkbox and read-only, focus, pending confirmation and additional toast severities apply the approved implementation decisions. Figma SVG downloads received a proxy 403. The showcase uses the authorized Lucide fallback. Exact asset parity remains unverified.
- Diff at handoff: 860 changed lines in shared application components, 271 in the development showcase and 1,875 reviewable changed lines overall against the 1,250–1,800 estimate. The 75-line overage is browser coverage and handoff documentation. One generated CSS line and evidence (305 JSON lines and three screenshots) are counted separately. The browser suite and showcase include the expanded responsive and lifecycle cases authorized at Checkpoint 1.

## Fix round 1

The corrected implementation is `8294f9dea9385b3189dd329f5d5b371e4d14ec4a`, rebased on `447319804e709c33edb449e7891c53c189c0b230`. The original independent FAIL report is preserved. The table above records the original implementation's validation.

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace | PASS | Node 24.23.0 and pnpm 12.25.1. |
| `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm --filter @chainops/web tokens:check` | Workspace and tokens | PASS | 67 web tests/subtests, 24 config tests, 611 contract tests and 348 API unit tests passed. |
| `pnpm test:int` | PostgreSQL Testcontainers | PASS | 401 passed, with one existing optional Hardhat integration case skipped, across 53 files. |
| `pnpm build` and artifact scan | Optimized workspace build | PASS | Showcase code and fixture markers absent from client and server application output. |
| `node docs/reviews/105/browser-check.cjs` | Chromium dev and production | PASS | Chromium 156.0.8078.79 and Playwright 1.62.1. [Round 1 browser evidence](evidence/fix-round-1/browser-results.json). |
| GitHub Actions | Rebased change set | PASS | [All 11 jobs passed](https://github.com/intelli-collective/ChainOps/actions/runs/47765362862) on `02ea90344eff6b3c9fe02c39dfb6a1ddd6ac1a05`, which contains the corrected implementation and preserved original review. |

The browser regressions reproduced the locked dialog closing after two consecutive Escape presses and keyboard dismissal of a toast leaving focus on the body. After correction, Chromium verified consecutive Escape during a locked dialog and pending success and rejection, recovery after a direct native close, focused error visibility, retry, subsequent reopening, and focus transfer to neighboring toasts or back to the originating control. Normal Escape still closes a dismissible dialog and restores focus. Auto-expiry leaves unrelated focus in place. The responsive, contrast, field feedback and production 404 checks were rerun. All three screenshot captures were byte-identical to the originals, so the evidence directory keeps one copy of each. No contract, dependency, visual design or generated-token changes were made in this round. Coverage, actual assistive technology and mobile keyboard limitations remain as above.

The fix delta is six files with 114 insertions and 30 deletions before the updated evidence and handoff. The corrected shared application diff has 896 changed lines. A standing browser CI job belongs to [#102](https://github.com/intelli-collective/ChainOps/issues/102). LATER-M1-028 remains open pending Trishan0's authorization. The independent delta verdict is pending.

### Browser harness

Run with Node 24.23.0 after `pnpm install --frozen-lockfile` and `pnpm --filter @chainops/contracts build`. Start the web development server with `pnpm --filter @chainops/web dev`. The harness resolves `playwright` through Node, so use an existing installation or point `NODE_PATH` at an external directory containing it. Playwright's managed Chromium must already be available, or set `CHAINOPS_CHROMIUM_EXECUTABLE` to an installed Chromium executable path. The repository's package manifests and lockfile do not add Playwright.

| Setting | Purpose |
| --- | --- |
| `CHAINOPS_DEV_URL` | Defaults to `http://localhost:3000`. Set this when using a different dev port. Use a hostname admitted by Next's dev-origin policy. |
| `CHAINOPS_PROD_URL` | Optional URL of a separate optimized Next server from `pnpm build`. Set it to assert the production `/dev/ui` 404. |
| `CHAINOPS_CHROMIUM_EXECUTABLE` | Optional system Chromium override. With no override, use Playwright Chromium. |
| `CHAINOPS_EVIDENCE` | Optional output directory. The default is a new temporary directory printed by the harness. |

For this run, the existing Playwright directory was `/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules`, the Chromium executable was `/usr/bin/chromium`, and the dev and production URLs were `http://localhost:3011` and `http://localhost:3013`.
