# ADR-007 — API conventions

Status: Accepted (owner, 2026-12-03, Gate 1) — routine items accepted with the recommendation [Gate1 routine, IMP-X-030…036, IMP-C-043]. Amended by the lead, 2026-12-12 (#108): the webhook path in rule 2 is the one the API already serves. OPEN parts: none blocking. Exact numeric rate limits for authentication routes belong to ADR-019.

Terms used here:
- **API**: the HTTP interface of the `api` process (NestJS) that the browser calls.
- **Problem Details**: the standard JSON error body from RFC 9457, sent with media type `application/problem+json`.
- **Cursor pagination**: the server returns an opaque token ("cursor") that marks where the next page starts, instead of page numbers.
- **Idempotency key**: a client-chosen value that makes a repeated request return the first result instead of doing the work twice.
- **Typed client**: TypeScript code, generated from the API description, that the frontend uses to call the API.

## Context
- Gap G-13 (S-CTX): the API has no agreed prefix or versioning.
- NFR-001 (organization isolation), NFR-002 (backend checks every permission), NFR-008 (no duplicate runs or deployments), BR-011, BR-019, DEC-M1-016, DEC-M5-004, DEC-M5-009, DEC-M5-012, AC-M4.4.F02-02 (reject without reason fails validation), FR-M5-082, FR-M4-023, FR-M3-038 (filtered lists and exports).
- Gate 1: browser calls the same-origin `/api` path; no business writes in Next.js server actions [Gate1 OQ-02, 2026-12-03]. NestJS 12 backend with Zod (Standard Schema) validation [Gate1 OQ-01; routine IMP-X-013 → ADR-002].
- Master prompt §2.2: no OpenAPI design now; endpoints are designed per feature during development, following these conventions.
- Five AI agents will write endpoints in parallel. Without one rule set, each invents its own URL style, error body and paging.

## Decision
1. **Prefix and version.** Every API route starts with `/api/v1`. Additive changes (new fields, new endpoints, new optional parameters) stay in v1. A breaking change to a route creates `/api/v2/...` for that route only; v1 stays until the frontend has moved. There are no version headers. (IMP-X-030)
2. **Fixed platform routes.** `POST /api/v1/github/webhook` (no session; authenticated by the GitHub signature, see ADR-018). `GET /api/v1/health/live` and `GET /api/v1/health/ready` (see ADR-009).
3. **Resource names.** Plural kebab-case nouns (`/deployment-attempts`, `/run-approvers`). IDs in paths, never slugs or names. JSON field names are camelCase; database columns stay snake_case (ADR-004). (IMP-X-031)
4. **Scope in the path.** Project resources live under `/api/v1/projects/{projectId}/...`. Organization resources live under `/api/v1/orgs/{orgId}/...`. Nesting stops at two levels: `/projects/{projectId}/runs/{runId}/stages` is the deepest form. A handler must load records with both IDs (`where project_id = :projectId and id = :runId`). Every repository read takes `projectId` or `orgId` as a required argument. A record from another tenant returns **404**, never 403 (do not reveal that it exists; final rule in ADR-020).
5. **Actions.** State changes that are not plain create/update/delete are `POST` sub-resources with a verb: `POST .../runs/{runId}/cancel`, `POST .../runs/{runId}/approvals`. No `GET` request changes state.
6. **Errors** use Problem Details (RFC 9457), `Content-Type: application/problem+json`. Members (IMP-X-032, IMP-C-043):
   - `type`: `urn:chainops:problem:<code in lowercase kebab-case>` (for example `urn:chainops:problem:m2-run-not-approved`). A URN avoids depending on a domain we do not have yet (F-6).
   - `title`: short, fixed per code. `status`: the HTTP status. `detail`: human sentence for this case. `instance`: the request path.
   - Extensions: `code` (stable machine code), `correlationId` (same ID as in logs and jobs, ADR-008/009), optional `errors: [{ path, code, message }]` for field validation, optional `denialReasons: [{ code, message }]` for permission and gate refusals.
   - `detail` never contains secrets, stack traces, SQL, file paths or RPC URLs.
7. **Error codes** are `UPPER_SNAKE_CASE` with the owner prefix: `PLATFORM_`, `M1_` … `M5_` (for example `PLATFORM_VALIDATION_FAILED`, `M5_FORBIDDEN`, `M2_RUN_NOT_APPROVED`). One catalogue, `packages/contracts/src/errors/`, listed in `04-Contracts/Error-Codes.md` (Phase 3). The module that defines a code owns its UI message.
8. **Status codes.** 400 malformed body/query or schema validation failed (`PLATFORM_VALIDATION_FAILED`); 401 not signed in; 403 signed in, resource visible, action not allowed; 404 not found or not visible; 409 state conflict (wrong state, archived project, duplicate in flight); 413 body too large; 422 idempotency key reused with a different body; 429 rate limited (with `Retry-After`); 500 unexpected; 503 database or dependency unavailable (with `Retry-After`).
9. **Frontend error display contract (IMP-C-043).** The web app maps `code` to a message table owned by the defining module. Unknown codes show `detail` plus the `correlationId`. Field errors attach to form fields by `path`. Disabled buttons in the UI use the same reason codes as `denialReasons` (DEC-M5-012).
10. **Pagination** (IMP-X-033). Cursor pagination on every list: `?limit=` (default 25, max 100) and `?cursor=` (opaque, base64url of the last row's sort key and ID). Response body: `{ "items": [...], "nextCursor": "<string>" | null }`. No page numbers. A total count is returned only when the screen shows it, as `totalCount`.
11. **Filtering and sorting.** Filters are plain query parameters named like the JSON fields (`status=pending_approval`, `from=`/`to=` as ISO 8601 UTC). Several values use commas (`status=queued,running`). Sorting uses `?sort=-createdAt` (minus = descending); each endpoint allow-lists sortable fields. Default sort `-createdAt`, ties broken by `id`.
12. **Idempotency-Key** (IMP-X-034). Clients may send `Idempotency-Key: <UUID>` on any POST. The typed client **always** sends it on: manual run, rerun, cancel, approve/reject, deployment request ("Deploy now"), archive/restore, invitation create/resend. The server stores `(actorUserId, key)` with a request fingerprint (method + path + SHA-256 of the body), state and the response, for 24 hours (table `idempotency_keys`, owner M5, defined in Phase 3 `Shared-Tables.md`, IMP-D-024). A command that must commit its key with its own business change (C-012 approval decision) claims it through the M5 `IdempotencyStore` (C-039) in its own transaction, and its route is marked `@IdempotencyDelegated()` so the interceptor skips it (amended 15 Dec 2026, #208).
    - Same key + same fingerprint, finished → replay the stored status and body.
    - Same key + same fingerprint, still running → 409 `PLATFORM_IDEMPOTENCY_IN_PROGRESS`.
    - Same key + different fingerprint → 422 `PLATFORM_IDEMPOTENCY_KEY_REUSED`.
    - Business uniqueness (one decision per run, one Registry entry per deployment) is still enforced by database constraints. The header protects against double clicks and network retries only.
13. **Rate limiting** (IMP-X-035). `@nestjs/throttler` with in-memory storage (one `api` instance). One global default per signed-in user (per IP when anonymous): 300 requests per minute (PROPOSED starting value). Stricter named limits on sign-in, sign-up, password reset and invitation acceptance; their values are in ADR-019. The GitHub webhook route has no user limit but a body-size limit (ADR-018). 429 is Problem Details with `Retry-After`. Shared storage (for example Redis) is "later, if needed" — trigger: more than one `api` replica.
14. **Numbers, times and IDs in JSON** follow ADR-005: IDs as UUID strings, times as ISO 8601 UTC strings with `Z`, wei and block numbers as decimal strings.
15. **OpenAPI and typed client** (IMP-X-036). Request and response schemas are Zod schemas in `packages/contracts` (ADR-002). `@nestjs/swagger` 12 with the Standard Schema converter (zod-openapi) writes `apps/api/openapi.json` at build time; the file is committed. `openapi-typescript` generates types and `openapi-fetch` provides the client in `packages/api-client`. CI check `openapi-drift` fails if the committed spec or client is stale (ADR-011). The web app calls the API only through `packages/api-client`.
16. **Correlation.** The API reads `X-Request-Id` from Caddy (or creates a UUIDv7), returns it in the `X-Request-Id` response header and as `correlationId` in errors (ADR-009).

Accepts: IMP-X-030, IMP-X-031, IMP-X-032, IMP-X-033, IMP-X-034, IMP-X-035, IMP-X-036, IMP-C-043

## Options considered
- Header or media-type versioning: invisible in logs and easy for generated clients to forget. No versioning: G-13 stays open.
- Flat routes (`/runs/{id}`) with scope looked up from the record: needs a database read before authorization and invites ID traversal across tenants.
- Custom `{ error: { code, message } }` body or the NestJS default: each agent would shape it differently; RFC 9457 is a standard and allows extension members.
- Offset/page-number pagination: skips or repeats rows on live lists (runs, events, audit).
- No idempotency header (database constraints only): cannot replay the first response after a network retry. Mandatory header on all POSTs: friction where duplicates are harmless.
- ts-rest shared contracts: couples routing to its own style; the core package has had no release since June 2025 (maintenance risk). Hand-written fetch wrappers: drift.
- Rate limits only in Caddy: cannot tell users apart.

## Consequences
- Positive: one URL, error and paging style for five agents; the permission guard can check membership from the path before loading data; the frontend gets types for free.
- Negative: path scoping makes some URLs long; in-memory rate counters reset on restart.
- Follow-ups (LATER, per module backlog): each feature's endpoints and payloads; the exact UI message tables; SSE or WebSockets (ADR-003 live updates).
- The same code catalogue serves in-process results (ADR-002 rule 7, IMP-C-003) and HTTP Problem Details, so a code means the same thing on both paths.

## Security notes
- 404 for other tenants' records hides their existence (NFR-001).
- Problem Details never carry secrets; the logger redacts the same fields (ADR-009).
- Idempotency records store response bodies: endpoints that return secrets must not exist (secrets are write-only, Gate1 OQ-31), so stored bodies contain none.
- Rate limits on authentication routes are a security control; values in ADR-019.

## Verification
- A unit test walks all registered routes and fails if a path does not start with `/api/v1` or a handler lacks a permission declaration (ADR-002 guard rule).
- Integration test: a cross-tenant ID returns 404 problem+json with `code` and `correlationId`.
- Integration test: same Idempotency-Key twice → one effect, same response; changed body → 422.
- CI `openapi-drift` check (ADR-011).

## Sources
- RFC 9457 "Problem Details for HTTP APIs", July 2023, obsoletes RFC 7807, extension members allowed — https://www.rfc-editor.org/rfc/rfc9457.html (checked 2026-12-02).
- IETF draft-ietf-httpapi-idempotency-key-header-09 (working-group draft, not an RFC; updated 2026-11-21) — https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/ (checked 2026-12-02). We follow its header name loosely; 24 h retention is an ASSUMPTION.
- npm versions (checked 2026-12-02, re-checked 2026-12-03): @nestjs/throttler 6.8.0, @nestjs/swagger 12.1.3, openapi-typescript 7.13.0, openapi-fetch 0.17.0, zod 4.6.7, zod-openapi 6.0.3; @ts-rest/core 3.52.1 last modified 2025-06-02.
- Discovery: `01-Decisions/discovery/P1-Platform-and-Data.md` IMP-X-030…036; `P1-Contracts.md` IMP-C-043.
