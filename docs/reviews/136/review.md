# Claude Review - #136 feat(web): add query client, api-client, polling hook and error display

## 1. Phase and reviewed revision
- Handoff: docs/reviews/136/handoff.md
- Module / developer / tool: platform (web foundation, lead-owned) / achinim2004 / Codex
- Review range: 29d1bfd...89cd6c8 (branch 136-query-client-polling-errors, PR https://github.com/intelli-collective/ChainOps/pull/384)
- Revision check: the handoff matches the code. `merge-base origin/main 89cd6c8` = 29d1bfd. The changed files equal handoff §4. `89cd6c8..211a647` adds only `docs/reviews/136/handoff.md` and `source-review.md`.
- Reviewer: Claude (Opus 5.5), 2026-12-07
- Skills applied: code-review + security-deployment-review (surface A, browser session/CSRF only) + documentation-consistency (C-037, ADR-003 r9/r10, ADR-019 r3)

## 2. Overall decision
**PASS WITH WARNINGS** - Both acceptance criteria are met and verified. The remaining items are one Medium finding, two Low findings and two lead confirmations that the handoff already flags.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R136-01 | Medium | apps/web/src/lib/polling/polling-options.ts:24-35 | Polling never stops on an error. `active()` only looks at `data`, so after a failed request `refetchInterval` keeps firing at the full rate. A reviewer test with a `queryFn` that always throws, a 3 s interval and 15 s of ticks made **6 requests**. A screen showing 403 Forbidden or 404 polls the API forever. A 429/503 is polled again every 3 s and ignores `Retry-After`, which makes the rate limit worse. | Stop polling while the last fetch failed with 403/404 (wait for a manual retry or remount). For 429/503, wait at least `Retry-After` before the next tick (or back off). Add an observer test for each case. | CONFIRMED | Open |
| R136-02 | Low | apps/web/src/lib/api/client.ts:31 | The sign-in redirect uses the query parameter `returnTo`. No approved document names this parameter: Error-Codes.md row `PLATFORM_NOT_AUTHENTICATED` only says "keeping the return path". The sign-in page (`apps/web/src/app/(auth)/sign-in/page.tsx`) does not read it yet. It is not labelled ASSUMPTION (R6). | Add an `ASSUMPTION:` comment naming the parameter and its consumer (M5 sign-in), and list it in the handoff §8 for the M5 owner. | CONFIRMED | Open |
| R136-03 | Low | apps/web/src/lib/api/error-display.tsx:14 | `ErrorMessageTable` uses `string` keys. Rule-0 `contracts.d.ts` §17 types them as `ErrorCode \| ReasonCode`, and `@chainops/contracts` already exports `ErrorCode`. A typo in an owner's table key would compile. | Type the keys with the exported `ErrorCode` (and the reason-code union, if exported). Otherwise label the wider type ASSUMPTION until the runtime package exports C-037 types. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| AC-T-P-024-01 Unit test: polling stops when the tab is hidden and on terminal state | Met | Met | `polling.spec.mjs:12` drives the real `QueryObserver` with fake timers. It covers: 0 requests while hidden for 15 s; the race where the tab hides before the options update; resume on visible; no request after terminal data, including across visibility toggles; and cleanup. Re-run by reviewer: PASS. |
| AC-T-P-024-02 A 403 problem shows the forbidden state | Met | Met | `error-display.tsx:106` renders `Denied` titled "Forbidden" for 403. `api.spec.mjs:18` renders it and checks the title and the owner reason messages. Re-run: PASS. |
| Scope: query library choice recorded | Met (proposal) | Met as a proposal | `Deferred-Decisions/M1.md` LATER-M1-027 records TanStack Query 5.108.5. This is a lead path, so CODEOWNERS makes Trishan0's PR approval the decision. |
| Scope: `lib/api` client, CSRF header, 401 → sign-in | Met | Met (see R136-02) | `client.ts`: same-origin check, `credentials`/`mode: same-origin`, `redirect: error`, no forged headers (ADR-019 r3), 401 redirect with a local-path guard. Tests at `api.spec.mjs:79` and `:108`. |
| Scope: `usePolling` with ADR-003 r9 intervals | Met | Met (see R136-01) | `polling-options.ts:8`: run 3 s, list 15 s, bell 30 s. Visibility is checked both at schedule time and at execution time. |
| Scope: ErrorDisplay from error code (C-037) | Met | Met | Messages match Error-Codes.md §2 rows 50-59 exactly. Unknown codes and 5xx show the `correlationId` (contracts.d.ts §17). 404 always shows "Not found, or you don't have access." Field errors use a null-prototype map. |

Not counted as requirements (proposals or open questions):
- The TanStack Query 5.108.5 choice (LATER-M1-027 stays OPEN until the lead approves).
- Reading the ticket's "CSRF header" as the browser-managed Fetch Metadata / Origin headers (ADR-019 r3).

Both need confirmation from Trishan0 on the PR.

## 7. Security observations
Surface A (browser session and CSRF request handling) was checked. Findings:
- The client refuses any non-same-origin URL before sending (`client.ts:14`). Requests use `credentials: same-origin`, `mode: same-origin` and `redirect: error`, so cookies never go to another origin and never follow a redirect.
- No `Sec-Fetch-*`, `Origin` or token header is forged; the server guard is unchanged. This matches ADR-019 r3.
- The 401 return path accepts only local paths (`/` but not `//`) and is URL-encoded. The sign-in page must still validate `returnTo` itself when M5 implements it (R136-02).
- Problem text is rendered through React text nodes, never as HTML, so a hostile `detail` is escaped. Message lookup uses `Object.hasOwn`, so prototype keys are ignored.
- `QueryProvider` creates one `QueryClient` per mounted app, with no module-level cache and no persistence, so no data is shared across SSR requests or users. The README asks for a full page navigation on sign-out.
- No secrets, environment variables or keys are present.

Surfaces B-K (permissions, approvals, signer, wallets, webhooks, sandbox, deployment) are not touched.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `node --import ./src/components/register-test-modules.mjs --test src/lib/api/api.spec.mjs src/lib/polling/polling.spec.mjs` (apps/web) | PASS 10/10 | PASS 10/10 (Node 24.23.0) |
| `pnpm --filter @chainops/web typecheck` | PASS | PASS |
| `pnpm install --frozen-lockfile` | PASS | PASS |
| `pnpm lint` | PASS | not re-run; CI `lint` pass on PR #384 |
| `pnpm --filter @chainops/web build` | PASS | not re-run; CI `build` pass on PR #384 |
| Full web unit suite (Linux) | Windows FAIL 76/77 (known path issue) | CI `test-unit` pass on PR #384, which runs `apps/web` `test` including the new specs |

- **Test quality.** Good. The polling test drives TanStack's real `QueryObserver` with fake timers, rather than mocks, and covers the hide-before-update race. The client tests inspect the real `Request` the client sends.
- **Missing tests:**
  - polling after an error, including 429 with `Retry-After` (R136-01);
  - a mounted `usePolling` hook reacting to real `visibilitychange` events (only `pollingOptions` is tested);
  - an initial 304 with no cached data.

## 9. Unverified items
- How a browser treats the manual `If-None-Match`. Fetch adds `Cache-Control: no-cache`, so Express's own `req.fresh` never answers 304. Real 304s therefore depend on the `EtagInterceptor` from #120 (PR #369, not merged). Until then polled routes answer 200 and the client still works. This would be verified by an e2e test once #369 merges and a route is marked `@Polled()`.
- The lead's approval of LATER-M1-027 (the library) and of the CSRF interpretation. Owner: Trishan0, on PR #384.
- `docs/reviews/136/source-review.md` is a Codex self-review and not part of this review. Nothing in it was relied on.

---

## Review round 2 - 2026-12-07

- Previous reviewed SHA: 89cd6c8. New reviewed SHA: c5b407f (same base 29d1bfd).
- Delta reviewed: `git diff 89cd6c8 c5b407f`, 5 files, about 95 lines, all in `apps/web/src/lib/`.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R136-01 | Open (Medium) | Fixed and verified | `polling-options.ts` `intervalAfterError`: 401/403/404 → `false`; 429/503 → `max(interval, Retry-After)`, capped at 2^31-1 ms. The new test `[C-037] polling stops after 403/404 and waits for Retry-After on 429/503` uses the real `QueryObserver`: 403 makes 1 request in 30 s (before the fix, 6 in 15 s); 429 with `Retry-After: 20` makes 2 requests in 30 s. Re-run: 11/11 PASS. |
| R136-02 | Open (Low) | Fixed and verified | `client.ts` now has an `ASSUMPTION:` naming `returnTo`, its M5 consumer and the re-validation duty. Handoff Fix round 1 lists it for M5. |
| R136-03 | Open (Low) | Fixed and verified | `ErrorMessageTable` is `Record<ErrorCode \| ReasonCode, string>` from `@chainops/contracts`. The lookup casts only after an `Object.hasOwn` check. `pnpm --filter @chainops/web typecheck` and `build` pass. |

- New findings: none. A loop risk the delta introduced (a large `Retry-After` overflowing the timer) was raised during this round and fixed in the same commit, with a test.
- Re-run by reviewer:
  - web specs 11/11;
  - `pnpm lint` (8/8 tasks);
  - web typecheck;
  - web production build (Node 24.23.0).
- Decision: **PASS WITH WARNINGS**. Every finding is fixed. Two warnings remain open, owned by Trishan0:
  - the LATER-M1-027 library choice;
  - the CSRF-header interpretation.

  An unverified item also remains: real 304s depend on #369.
