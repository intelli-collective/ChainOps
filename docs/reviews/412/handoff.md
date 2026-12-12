# Review Handoff - #412 API docs in dev only

## 1. Phase
- Ticket: #412 / S-03
- Module: TM0; lead path (`apps/api/src/platform/`)
- Developer: Dulmina (M2)
- Development tool: Claude Code
- Date: 2026-12-12

## 2. Objective
A developer can read and try the API at `/api/docs`. The hosted profile does not have the page.

## 3. Implemented
- Swagger UI at `/api/docs` (plus `/api/docs-json`, `/api/docs-yaml`), from the existing OpenAPI builder.
- Served only when `NODE_ENV=development` and `CHAINOPS_INSTALL_PROFILE=local`. No new variable.
- A guide at the top of the page: Origin rule, cookie session, `Idempotency-Key`.
- No new dependency (`swagger-ui-dist` comes with `@nestjs/swagger`). `openapi.json` is unchanged.

## 4. Changed files
- M README.md
- M apps/api/src/main.ts
- A apps/api/src/platform/openapi/api-docs.ts
- A apps/api/src/platform/openapi/api-docs.spec.ts

## 5. Approved references
- `docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Demo-Tickets.md`, S-03.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| `/api/docs` opens in dev | Met | `[S-03] serves the page and the files it loads`; built API behind `next dev`: page and 4 assets 200 |
| Not available on the hosted profile | Met | `[S-03] answers %s with a Problem Details 404` (4 paths) |
| Guide explains Origin, cookie session, Idempotency-Key | Met | `[S-03] explains Origin, the cookie session and Idempotency-Key` |

## 7. Verification
- `vitest run --project unit api-docs main.spec openapi`: 20 passed.
- `pnpm typecheck` passed (also in the pre-commit hook).
- `pnpm lint`: ESLint passed; the root Prettier step flags only a git-ignored local file under `.github/modernize/.runtime/`.
- Through the `next dev` rewrite without a database: page, assets, `health/live` 200; a same-origin POST reaches validation; `/api/docs/` redirects (308) to `/api/docs`.
- Compose stack (`pnpm dev`): all services healthy; `/api/docs`, `health/live` and `health/ready` 200 on port 3000.
- Developer (the author) reports the manual browser steps passed on `9d11765`: try `health/ready`, sign up, sign in, `auth/me` with the session cookie.
- CI on `9419a24`: all checks passed, including integration and e2e.
- Not done: a test run by someone other than the author.

## 8. Security notes
- The docs routes are Express handlers outside Nest guards, so they carry no `@Public()`/`@Requires`. The two-setting gate is what keeps them off real installs.

## 9. Assumptions and open points
- ASSUMPTION: "the guide" in S-03 is the text on the docs page.
- ASSUMPTION: "dev only" also excludes a local install running with `NODE_ENV=production`.
- Swagger UI offers an `Idempotency-Key` field only on operations that declare the header.
