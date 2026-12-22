# Claude Review - #524 harden RPC transport and HTTP response headers

## 1. Phase and reviewed revision
- Handoff: docs/reviews/524/handoff.md
- Module / developer / tool: M1, platform, web root / Trishan / Claude Code (Sonnet 5.6)
- Review range: 201d242a840036b573ea719d859319433a63d6ed...7c48de2426bd895a188ceb67739593974edc4f2a (branch 524-harden-rpc-and-headers, PR https://github.com/intelli-collective/ChainOps/pull/527, draft)
- Revision check: handoff matches the code. Merge base equals the stated base; only handoff.md changed after the reviewed SHA.
- Reviewer: Claude (Sonnet 5.6), 2026-12-22
- Skills applied: code-review + security-deployment-review + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - the three ticket checks are met and no Critical or High finding was found; one Medium test gap and four Low items remain.
Blocking items: none. Not a merge approval: the lead review and the non-author run (DoD A19) are still needed.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R524-01 | Low | apps/web/src/app (no `not-found.tsx`); apps/web/src/proxy.ts:6 | On the production build, `/no-such-page` and `/dev/ui` report `style-src-elem inline`: Next's built-in 404 renders a `<style>` with no nonce, which the browser blocks. Its `style=` attributes are allowed, so only that block's body colours and heading border are lost. | Add `app/not-found.tsx` styled with classes, then check it on a production build. | CONFIRMED (violation); visual effect not looked at | Open (owner: Trishan) |
| R524-02 | Medium | apps/web/e2e/csp.e2e.ts:5; .github/workflows/e2e.yml:33 | CI runs this test against the dev server, whose policy allows eval and inline styles. No committed test checks the production policy in a browser, so R524-01 and later regressions pass CI. | Run the CSP test against a production build, including an unknown route (handoff names #526; its text does not mention this yet). | CONFIRMED | Open (owner: Trishan, #526) |
| R524-03 | Low | apps/api/src/modules/m1-pipeline/infra/rpc/safe-rpc-fetch.ts:101 | `new Request()` is outside the `try`. A URL with credentials throws a raw `TypeError` whose message holds the full URL, against the promise at line 90. Not reachable through viem, which moves credentials into a header; only a future direct caller would hit it. | Move it inside the `try`, or catch and throw `M1_RPC_UNREACHABLE`; add the case to the "keeps the URL out" test. | CONFIRMED (breaks J1 only for a future direct caller) | Open (owner: Trishan) |
| R524-04 | Low | apps/api/src/modules/m1-pipeline/infra/rpc/safe-rpc-fetch.ts:118 | No `accept-encoding` is sent and nothing decompresses. A gzip answer now gives `M1_RPC_ERROR`; the old `fetch` decoded it. | Send `accept-encoding: identity`. | CONFIRMED (with a gzip stub; no real gateway seen doing it) | Open (owner: Trishan) |
| R524-05 | Low | apps/api/src/main.ts:39 | The web app now hides `X-Powered-By`, but the API still sends `X-Powered-By: Express`. | Remove the header in `securityHeaders` or disable it on the app. | CONFIRMED (running API and no `powered` setting in src) | Open (owner: Trishan) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| "Test connection" still works | Partially met | Met (service level; screen click not run) | Reviewer ran `EnvironmentConnectionService` with the real probes against local Hardhat: reachable, chain 31337, block 0, balance read. Route and response shape unchanged; controller int tests pass in CI. |
| Existing RPC safety tests pass, plus #375 | Met | Met | safe-rpc-fetch.spec.ts (rebinding case [AC-524-03]); m1 unit and integration tests pass; CI test-integration passes. |
| Headers visible on pages and API | Met | Met | Production web build returns the CSP, nosniff, frame and referrer headers; API covered by main.spec.ts [AC-524-04]. |

Not counted as requirements (proposals or open questions): AC-524-xx IDs (ASSUMPTION in the handoff); `style-src-attr 'unsafe-inline'` (new, lead to confirm).

## 7. Security observations
Surfaces: E (submission), J (secrets and logging), K (timeouts), and the RPC/SSRF rules of ADR-021 r6 and headers of r5.5.
- E2 holds with the new error codes: any failed broadcast marks the attempt Unknown unless the node already has the hash (submit-deployment.handler.ts, `send` and `broadcast`), so a timeout or cut connection is never treated as not sent.
- The new codes reach two other readers safely: preflight reports `ESTIMATE_FAILED` only for `M1_RPC_ERROR` (request-deployment.service.ts:324) and the watcher stores the code as given.
- Address is checked inside the socket lookup; one blocked record refuses all; IP literals and `localhost` are refused before lookup for `public`.
- Redirects refused; 1 MiB cap on success and error bodies; one deadline covers a hung lookup and a stalled body (both gave `M1_RPC_TIMEOUT`).
- The probe's default policy is `public`, so a caller that omits it fails closed.
- No other RPC transport found in apps/api (other `fetch` calls go to GitHub or the queue nudge).
- `private` and `local` policies do no address check, as before (r6.4, r6.5).
- URL in errors: R524-03 (J1). No secret-like strings in the added lines.

Decisions needed: `style-src-attr 'unsafe-inline'` (content-security-policy.ts) goes beyond a strict reading of ADR-021 r5.5; lead to accept.

Documentation consistency: ADR-012 r7 gives nosniff and Referrer-Policy to Caddy; the apps now set them too, with the same values. HSTS (ADR-021 r5.5) is not set here and stays open in #121.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| vitest run m1-pipeline security-headers main.spec (at 7c48de24) | PASS | PASS - 604 passed, 7 skipped |
| vitest --project integration environments | part of PASS | PASS - 21/21 |
| node --test web CSP spec | PASS | PASS - 2/2 |
| web production build | not listed | PASS |
| playwright csp on the production build (system Chrome) | dev server only | PASS |
| Route sweep, production build, signed out | PASS, 26 routes, 0 violations (no API) | Wider set (every `page.tsx` plus an unknown URL; dev API reachable): violations on `/dev/ui` and the unknown URL only (R524-01). The handoff's route list is not committed, so its claim is neither reproduced nor contradicted |
| typecheck, lint, unit, integration, e2e | mixed (integration 4 failures) | not re-run; all 14 PR checks pass in CI |

- Coverage and quality: not configured. Transport tests cover refusal, rebinding and error codes well.
- Missing tests: production CSP (R524-02); credentials URL (R524-03).

## 9. Unverified items
- CSP on signed-in screens with real data: needs the click-through in the PR. The sweep was signed out, so those routes may only have shown their signed-out state.
- Whether `/dev/ui` was among the handoff's 26 routes (developer to confirm).
- "Test connection" from the screen, and the GitHub setup form reaching github.com under `form-action`: need a manual run.
- TLS certificate and hostname checking on the pinned connection: the handoff reports a temporary test; code leaves Node's defaults in place. No Sepolia call was made.
- Restart the local API before checking headers in the network tab: the process running during this review started 14:05, before its `dist` was rebuilt at 14:25 with the header code.

## Review round 2 - 2026-12-22

- Reviewed revision: 602f59ca3b57305f49ee78688bb458bc0f309e02; delta 7c48de24..602f59ca
- Revision check: matches fix round 1. Merge base unchanged; only handoff.md changed after the reviewed SHA.
- Not pushed: the branch is 5 commits ahead of origin, so the green checks on #527 cover 655fe902, not this code.
- Reviewer: Claude (Sonnet 5.6)

**Decision: PASS WITH WARNINGS.** No Critical or High finding. One Medium and one Low stay open. Not a merge approval.

| ID | Severity | Outcome | Evidence |
|---|---|---|---|
| R524-01 | Low | Fixed and verified | Production build: `/no-such-page`, `/dev/ui` and `/orgs/x/no-such` answer 404 with the new page, 0 CSP violations; screenshot of `/no-such-page` readable. |
| R524-02 | Medium | Not fixed; tracked in #526 (owner: Trishan) | The text of #526 now asks for the CSP test on a production build with an unknown route (the handoff says it does not yet). |
| R524-03 | Low | Fixed and verified | `new Request()` is inside a `try`; the credentials-URL test passes. |
| R524-04 | Low | Fixed and verified | `accept-encoding: identity` is sent; header test passes. |
| R524-05 | Low | Fixed and verified | Header removed in `securityHeaders`; main.spec.ts asserts it on four paths. |

### New findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R524-06 | Low | apps/web/src/app (no `global-error.tsx`) | Next's built-in global error page renders a `<style>` element with no nonce (read in next 16.5.0 `builtin/global-error.js`), so the production CSP should block it after a root crash. | Add `app/global-error.tsx` styled with classes. | POSSIBLE: trigger a root-layout error on a production build to confirm | Open (owner: Trishan) |

No other new problem in the delta. `dev/ui` is the only `notFound()` caller, so the root 404 page replaces no nested layout.

### Tests re-run at this revision
| Command | Result |
|---|---|
| vitest run m1-pipeline security-headers main.spec | PASS - 606 passed, 7 skipped |
| vitest --project integration environments | PASS - 21/21 |
| turbo lint typecheck --force; prettier check of api and web src | PASS |
| web production build | PASS; `/_not-found` is dynamic |
| Browser check, production build, signed out, 9 routes (system Chrome, script not committed) | PASS - 0 violations |
| Chain id, block and balance reads by the compiled probes against local Hardhat (`local` policy) | PASS - chain 31337 |

The three ticket checks stay Met (the "Test connection" screen click is still not run). Full unit, integration and e2e suites not re-run.

### Still needed before merge
- Push, and CI green on the new head.
- Lead: accept `style-src-attr 'unsafe-inline'`.
- Signed-in click-through, and the non-author run (DoD A19).
- 404 page wording and look: not checked against Figma.
- Rebuild and restart the local API and worker before the click-through: the running processes (started 14:05) predate the fixes.
