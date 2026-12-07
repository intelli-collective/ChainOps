# Review Handoff - #120 feat(platform): add ETag and 304 support for polled endpoints

## 1. Phase
- Ticket: #120 / T-P-025 - feat(platform): add ETag and 304 support for polled endpoints
- Module: platform (reviewer: team lead; lane M3 picks this platform ticket)
- Developer: achinim2004
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-07

## 2. Objective
Cut polling cost: polled GET endpoints answer 304 when nothing changed (ADR-003 rule 9, ADR-007).

## 3. Implemented
- `apps/api/src/platform/http/etag.interceptor.ts`:
  - `@Polled()` opt-in decorator.
  - `EtagInterceptor`: on a `@Polled()` GET/HEAD route it sets a weak ETag (`W/"<sha256 base64url of the JSON body>"`) and `Cache-Control: private, no-cache`.
  - When `If-None-Match` matches (RFC 9110 weak comparison, `*` included), it lets Express send 304 with no body.
  - At bootstrap it turns off Express's default ETag on every response, so ETags are opt-in.
- `apps/api/src/platform/platform.module.ts`: the interceptor is registered as `APP_INTERCEPTOR` in the API pipeline only. The worker is unchanged.
- `apps/api/src/platform/http/etag.http.spec.ts`: HTTP tests on test-only routes.
- No route is marked `@Polled()` yet. Out of scope here: that is a follow-up for the owners of the polled routes.

## 4. Changed files
```
A	apps/api/src/platform/http/etag.http.spec.ts
A	apps/api/src/platform/http/etag.interceptor.ts
M	apps/api/src/platform/platform.module.ts
A	docs/reviews/120/handoff.md
```

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md - rule 9 (polling, ETag / If-None-Match → 304)
- docs/predev/01-Decisions/ADR/ADR-007-api-conventions.md
- docs/predev/02-Platform/API-Conventions.md
- ASSUMPTION: `Cache-Control: private, no-cache` on polled responses. The browser keeps the body and revalidates every time, and a shared cache never stores it, because the body depends on the signed-in user. If this is wrong, only the header value changes.
- ASSUMPTION: Express's default ETag on every response (on until now) is turned off, so only `@Polled()` routes send one, as the ticket's "opt-in decorator" says. No existing test relied on it.
- ASSUMPTION: the match is decided in the interceptor, and Express is told the request is fresh (`req.fresh`). Express's own check also reads the request's `Cache-Control`, and `fetch()` adds `no-cache` whenever the caller sets `If-None-Match` itself. If the check were left to Express, such a client would never get 304. RFC 9110 13.1.2 says an origin server evaluates `If-None-Match` regardless of that header.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Integration test: same data → 304; changed data → 200 with new ETag | Met | `[AC-T-P-025-01] same data → 304 without a body; changed data → 200 with a new ETag` in `apps/api/src/platform/http/etag.http.spec.ts`: a real Nest + Express server over HTTP, no database needed, so it runs in the unit project |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm --filter @chainops/api typecheck` | api | PASS | |
| `pnpm lint` | workspace | PASS | |
| `pnpm --filter @chainops/api test` | api unit | 353/353 PASS | Node 24.23.0; includes the 5 new tests |
- Coverage: UNAVAILABLE - not measured
- Not run locally: `pnpm test:int` (no Docker on this machine). Every integration module imports `PlatformModule.forRuntime("api")`, so CI's `test-integration` job also checks that nothing else changed.

## 8. Known limitations and unfinished items
- No real route uses `@Polled()` yet. Candidates: the runs list and run detail (#157, PR #366) and the notification bell. Each route owner adds the decorator.
- The ETag hashes the whole JSON body on every polled request. That is cheap for page-sized responses, but the database query still runs: 304 saves bandwidth and client work, not the query.
- OpenAPI does not describe the 304 response or the ETag header.

## 9. Git
- Base branch: main
- Base commit SHA: 4473198
- Implementation branch: 120-etag-304
- Reviewed implementation commit SHA: f71f150
- Pushed to origin: no
- Working tree at handoff: clean except this file
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `4473198...f71f150`
- Focus first on: `etag.interceptor.ts` (the `req.fresh` override, the If-None-Match parsing, turning off the Express default)
- Security surfaces touched (A-K): none directly. Cache headers on per-user responses (`private`).
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api test`; `pnpm test:int` (Docker)
- Out of scope, don't review: marking real routes `@Polled()`
