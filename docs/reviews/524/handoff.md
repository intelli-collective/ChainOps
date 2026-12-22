# Review Handoff - #524 harden rpc transport and http response headers

## 1. Phase
- Ticket: #524 (no tickets.json entry: hardening ticket) - harden RPC transport and response headers
- Module: M1 Pipeline & Execution, platform, web root
- Developer: Trishan
- Development tool: Claude Code (Sonnet 5.6)
- Date: 2026-12-22

## 2. Objective
One hardened outbound RPC transport and standard HTTP security headers.

## 3. Implemented
- One RPC transport with the address checked inside the socket lookup; no redirects, 1 MiB cap, one deadline
- Probes and client factory both use it through viem; one error mapping
- `environments.service.ts` split (connection service, view, network defaults, address rules, DNS rules)
- API headers middleware; web nonce CSP (`proxy.ts`) and static headers
- Zod `eval` probe turned off; `zod` 4.6.7 added to `apps/web`

## 4. Changed files
- M	apps/api/src/main.spec.ts
- M	apps/api/src/main.ts
- A	apps/api/src/modules/m1-pipeline/application/environment-connection.service.ts
- A	apps/api/src/modules/m1-pipeline/application/environment-view.ts
- M	apps/api/src/modules/m1-pipeline/application/environments.service.int.spec.ts
- M	apps/api/src/modules/m1-pipeline/application/environments.service.ts
- A	apps/api/src/modules/m1-pipeline/domain/network-defaults.ts
- A	apps/api/src/modules/m1-pipeline/domain/rpc-address.ts
- M	apps/api/src/modules/m1-pipeline/http/environments.controller.int.spec.ts
- M	apps/api/src/modules/m1-pipeline/http/environments.controller.ts
- A	apps/api/src/modules/m1-pipeline/infra/rpc/rpc-client.ts
- A	apps/api/src/modules/m1-pipeline/infra/rpc/rpc-probes.spec.ts
- A	apps/api/src/modules/m1-pipeline/infra/rpc/rpc-probes.ts
- A	apps/api/src/modules/m1-pipeline/infra/rpc/rpc-url-policy.ts
- A	apps/api/src/modules/m1-pipeline/infra/rpc/safe-rpc-fetch.spec.ts
- A	apps/api/src/modules/m1-pipeline/infra/rpc/safe-rpc-fetch.ts
- M	apps/api/src/modules/m1-pipeline/pipeline.http.module.ts
- M	apps/api/src/modules/m1-pipeline/public/rpc-client-factory.ts
- A	apps/api/src/platform/http/security-headers.spec.ts
- A	apps/api/src/platform/http/security-headers.ts
- A	apps/web/e2e/csp.e2e.ts
- M	apps/web/next.config.ts
- M	apps/web/package.json
- M	apps/web/src/app/layout.tsx
- A	apps/web/src/instrumentation-client.ts
- A	apps/web/src/lib/security/content-security-policy.spec.mjs
- A	apps/web/src/lib/security/content-security-policy.ts
- A	apps/web/src/proxy.ts
- M	pnpm-lock.yaml

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-021-audit-integrity-and-untrusted-input.md - r5.5 (headers), r6 (RPC)
- docs/predev/01-Decisions/ADR/ADR-012-hosting-oracle-vps.md - r7 (proxy headers, HSTS)
- Issues: #524, #375
- Not approved / open: nonce CSP and per-request rendering approved by the lead in session; `style-src-attr 'unsafe-inline'` is new in this change

## 6. Acceptance criteria
(AC-524-xx IDs are ASSUMPTION: the issue has none.)
| AC | Status | Evidence |
|---|---|---|
| Test connection still works | Partially met | environments.controller.int.spec.ts (fake probes); read-only run of the new probes against local Hardhat; UI click not done |
| Existing RPC safety tests and #375 rebinding test | Met | safe-rpc-fetch.spec.ts [AC-524-02/03], environments.service.int.spec.ts |
| Headers visible on pages and API | Met | main.spec.ts, security-headers.spec.ts; web: see below |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| pnpm typecheck; turbo lint apps/* | all | PASS | root Prettier check fails only on the developer's uncommitted compose file |
| vitest --project unit | apps/api | PASS | 1051/1051 on the last run; the run-sandbox detachment timeout test failed in some earlier runs, before and after this change (#522) |
| vitest --project integration | apps/api | FAIL | 1100 passed, 4 failed, 16 skipped; the 4 are in database.int.spec.ts, which passes 18/18 alone |
| vitest --project integration m1 m2 m3 | after the last transport fix | PASS | 450 passed, 15 skipped |
| node --test (all web specs but tokens.spec) | apps/web | PASS | 468/468; tokens.spec fails on a folder path with spaces (#522) |
| playwright test csp | dev server only | PASS | the dev policy allows eval and inline styles, so this does not check the production policy |
| Browser sweep, production build, 26 routes, no API | apps/web | PASS | 0 CSP violations; script not committed |
- Coverage: UNAVAILABLE - not configured
- Not run, and why: smoke and runs E2E (need the Compose stack); TLS pinning was checked once with a temporary self-signed test, not committed
- Test limitations: signed-in screens were loaded without API data; no Sepolia call

## 8. Known limitations and unfinished items
- Signed-in screens with real data need the click-through in the PR; no report-only stage was used
- Behaviour change (factory, old code reported M1_RPC_ERROR for all): 429 is M1_RPC_RATE_LIMITED, timeout is M1_RPC_TIMEOUT, a failing status without a JSON-RPC error is M1_RPC_UNREACHABLE; with one it stays M1_RPC_ERROR
- Behaviour change: no connection reuse, so every call (watcher polls included) opens a new connection
- The production CSP was checked only by the uncommitted 26-route sweep; a production-build check belongs in #526
- Every page now renders per request
- HSTS: #121
- Open questions for owners: none

## 9. Git
- Base branch: main
- Base commit SHA: 201d242a840036b573ea719d859319433a63d6ed
- Implementation branch: 524-harden-rpc-and-headers
- Reviewed implementation commit SHA: 7c48de2426bd895a188ceb67739593974edc4f2a
- Pushed to origin: yes
- Working tree at handoff: uncommitted, unrelated: infra/compose/compose.dev.yaml, infra/compose/compose.local.yaml, CODEBASE-GUIDE.md, a PDF
- PR: https://github.com/intelli-collective/ChainOps/pull/527

## 10. Instructions for Claude's review
- Review range: `201d242a840036b573ea719d859319433a63d6ed...7c48de2426bd895a188ceb67739593974edc4f2a`
- Focus first on: infra/rpc/safe-rpc-fetch.ts, rpc-url-policy.ts, rpc-client.ts, apps/web/src/proxy.ts
- Security surfaces touched (A-K): RPC/SSRF, secrets in errors, browser headers (letters: see the security skill)
- Documentation consistency check needed: yes - ADR-012 r7 header ownership
- Commands to re-run: pnpm --filter @chainops/api exec vitest run m1-pipeline security-headers
- Out of scope, don't review: infra/compose/*

## Fix round 1 - 2026-12-22
- Previous reviewed SHA: 7c48de2426bd895a188ceb67739593974edc4f2a
- New reviewed SHA: 602f59ca3b57305f49ee78688bb458bc0f309e02
- Pushed to origin: no, so CI has not run on these commits (section 9 and the green checks on #527 predate them)

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R524-01 | Own 404 page, styled by a CSS module | apps/web/src/app/not-found.tsx, not-found.module.css | Temporary browser test on a production build: `/no-such-page` and `/dev/ui`, 0 CSP violations |
| R524-03 | Request built inside a `try` | apps/api/src/modules/m1-pipeline/infra/rpc/safe-rpc-fetch.ts, .spec.ts | New credentials-URL test |
| R524-04 | Sends `accept-encoding: identity` | apps/api/src/modules/m1-pipeline/infra/rpc/safe-rpc-fetch.ts, .spec.ts | New header test |
| R524-05 | API removes `X-Powered-By` | apps/api/src/platform/http/security-headers.ts, apps/api/src/main.spec.ts | main.spec.ts |

| Command | Result |
|---|---|
| vitest run m1-pipeline security-headers main.spec | PASS, 606 passed, 7 skipped |
| pnpm typecheck; turbo lint apps/*; prettier check of apps src | PASS |
| web production build | PASS |

- Not fixed: R524-02. To go to #526, whose text does not cover it yet.
- Found while fixing, not fixed: Next's built-in global error page also renders a `<style>` tag (no `app/global-error.tsx`), so a crash there should hit the same CSP block (read in Next's source, not run).
- ASSUMPTION: no Figma frame was checked for the 404 page; confirm its wording and look.
