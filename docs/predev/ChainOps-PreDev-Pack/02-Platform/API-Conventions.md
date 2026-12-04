# API Conventions

**Purpose:** rules every HTTP endpoint in `apps/api` and every API call in `apps/web` follows, so five AI agents build matching APIs.
**Scope:** URL shape, scoping, errors, pagination, filtering, idempotency, rate limits, the typed client. Not in scope: per-feature endpoint design (LATER, per module backlog), authentication details (ADR-019), permission catalogue (Phase 3).
**Read with:** ADR-007 (this document's decisions), ADR-002 (validation, guards), ADR-005 (IDs, time, numbers), ADR-008 (correlation), ADR-020 (authorization).

Terms: **Problem Details** = the RFC 9457 JSON error body (`application/problem+json`). **Cursor** = an opaque token that marks where the next page starts. **Idempotency key** = a client-chosen UUID that makes a retried request return the first result.

---

### API-01 — Every route starts with `/api/v1`.
✅
```
GET  /api/v1/projects/{projectId}/runs
```
❌
```
GET  /runs?project=123
GET  /v1/projects/123/runs
```
Why: one prefix for Caddy routing and visible versioning (G-13). — ADR-007 rule 1

### API-02 — Breaking changes create `/api/v2` for that route only; additive changes stay in v1.
✅
```
// added optional field `tags` → still /api/v1/projects/{projectId}/runs
// renamed required field → new /api/v2/projects/{projectId}/runs
```
❌
```
// renamed `status` to `state` inside /api/v1 responses
```
Why: the web app and stored clients must not break silently. — ADR-007 rule 1

### API-03 — Resource names are plural kebab-case nouns; IDs (not slugs) in paths.
✅
```
/api/v1/projects/{projectId}/deployment-attempts/{attemptId}
```
❌
```
/api/v1/project/chainvault/deploymentAttempt/7
```
Why: one predictable style; slugs and names can change. — ADR-007 rule 3

### API-04 — Project resources sit under `/projects/{projectId}`, org resources under `/orgs/{orgId}`, at most two levels deep.
✅
```
GET /api/v1/projects/{projectId}/runs/{runId}/stages
GET /api/v1/orgs/{orgId}/members
```
❌
```
GET /api/v1/orgs/{orgId}/projects/{projectId}/runs/{runId}/stages/{stageId}/logs
GET /api/v1/runs/{runId}
```
Why: scope in the path lets the guard check membership before loading data. — ADR-007 rule 4

### API-05 — Load records with the scope ID and the record ID together; repository reads require `projectId` or `orgId`.
✅
```ts
runsRepo.findById(projectId, runId)
// where project_id = $1 and id = $2
```
❌
```ts
const run = await runsRepo.findById(runId);
if (run.projectId !== projectId) throw new ForbiddenException();
```
Why: blocks ID traversal across tenants by construction. — ADR-007 rule 4

### API-06 — A record from another tenant (or not visible to the user) returns 404, not 403.
✅
```
GET /api/v1/projects/{otherOrgsProject}/runs → 404 code M1_RUN_NOT_FOUND
```
❌
```
→ 403 "You are not a member of project ChainVault"
```
Why: do not reveal that another organization's resource exists (NFR-001). — ADR-007 rule 4, ADR-020

### API-07 — Non-CRUD state changes are `POST` sub-resources with a verb; `GET` never changes state.
✅
```
POST /api/v1/projects/{projectId}/runs/{runId}/cancel
POST /api/v1/projects/{projectId}/runs/{runId}/approvals
```
❌
```
GET  /api/v1/projects/{projectId}/runs/{runId}/cancel
POST /api/v1/cancelRun
```
Why: safe methods stay safe (CSRF rules rely on it, ADR-019). — ADR-007 rule 5

### API-08 — JSON field names are camelCase; database columns stay snake_case.
✅
```json
{ "runId": "0193…", "approvalStatus": "pending_approval", "createdAt": "2026-12-03T10:00:00Z" }
```
❌
```json
{ "run_id": "0193…", "ApprovalStatus": "PendingApproval" }
```
Why: one casing in TypeScript and JSON. Enum values follow `03-Shared-Data/Shared-Enums-and-States.md`. — ADR-007 rule 3

### API-09 — IDs are UUID strings, times ISO 8601 UTC with `Z`, wei and block numbers decimal strings.
✅
```json
{ "valueWei": "20000000000000000", "blockNumber": "7012345", "createdAt": "2026-12-03T10:00:00Z" }
```
❌
```json
{ "valueWei": 20000000000000000, "createdAt": "03/12/2026 15:30" }
```
Why: JavaScript numbers lose precision above 2^53; local times confuse. — ADR-005, ADR-007 rule 14

### API-10 — Every error response is Problem Details with `code` and `correlationId`.
✅
```json
{ "type": "urn:chainops:problem:m2-run-not-approved", "title": "Run not approved",
  "status": 409, "detail": "Run #128 has no approval for Sepolia.", "instance": "/api/v1/projects/…/deployments",
  "code": "M2_RUN_NOT_APPROVED", "correlationId": "0193…",
  "denialReasons": [{ "code": "M4_HUMAN_APPROVAL_REQUIRED", "message": "Sepolia needs a human approval." }] }
```
❌
```json
{ "error": "Something went wrong", "stack": "Error at …" }
```
Why: one error shape for the UI; extensions are allowed by RFC 9457. — ADR-007 rule 6

### API-11 — Validation errors use status 400, code `PLATFORM_VALIDATION_FAILED`, and an `errors` array with `path`.
✅
```json
{ "status": 400, "code": "PLATFORM_VALIDATION_FAILED",
  "errors": [{ "path": "reason", "code": "REQUIRED", "message": "A reason is required to reject." }] }
```
❌
```json
{ "statusCode": 400, "message": ["reason should not be empty"] }
```
Why: the form maps `path` to a field (AC-M4.4.F02-02). — ADR-007 rules 6, 8

### API-12 — Error codes are `UPPER_SNAKE_CASE` with the owner prefix and live in `packages/contracts/src/errors/`.
✅
```ts
export const M2_RUN_NOT_APPROVED = 'M2_RUN_NOT_APPROVED';
```
❌
```ts
throw new ConflictException('run-not-approved'); // ad-hoc string, no catalogue
```
Why: the UI and tests depend on stable codes. — ADR-007 rule 7

### API-13 — Use the fixed status codes: 400, 401, 403, 404, 409, 413, 422, 429, 500, 503.
✅
```
archived project write → 409 M5_PROJECT_ARCHIVED
DB unreachable after retries → 503 + Retry-After
```
❌
```
archived project write → 400 / 418 / 200 { ok:false }
```
Why: the client handles each status once. 422 is only for idempotency-key reuse. — ADR-007 rule 8

### API-14 — `detail` and logs never contain secrets, stack traces, SQL, file paths or RPC URLs.
✅
```
"detail": "The RPC endpoint could not be reached."
```
❌
```
"detail": "connect ECONNREFUSED https://sepolia.<provider>/<API_KEY>"
```
Why: errors are shown to users and stored in idempotency records. — ADR-007 rule 6, ADR-009

### API-15 — Lists use cursor pagination: `limit` (default 25, max 100) and `cursor`; response `{ items, nextCursor }`.
✅
```
GET …/runs?limit=25&cursor=eyJjIjoiMjAyNi0xMi0wM1QxMDowMDowMFoiLCJpIjoiMDE5MyJ9
→ { "items": [ … ], "nextCursor": null }
```
❌
```
GET …/runs?page=3&pageSize=1000
→ [ … ]   // bare array
```
Why: stable on live lists; bare arrays cannot grow fields. — ADR-007 rule 10

### API-16 — Filters are query parameters named like JSON fields; several values are comma-separated; time ranges use `from`/`to`.
✅
```
GET …/audit-events?action=run.approved,run.rejected&from=2026-12-01T00:00:00Z&to=2026-12-03T00:00:00Z
```
❌
```
GET …/audit-events?filter={"action":{"$in":["run.approved"]}}
```
Why: simple, cacheable, easy to validate with Zod. — ADR-007 rule 11

### API-17 — Sorting uses `sort=<field>` or `sort=-<field>` from an allow-list; default `-createdAt`, ties by `id`.
✅
```
GET …/runs?sort=-createdAt
```
❌
```
GET …/runs?orderBy=created_at DESC
```
Why: no raw column names reach SQL. — ADR-007 rule 11

### API-18 — The typed client sends `Idempotency-Key: <uuid>` on the listed command POSTs.
✅
```ts
api.POST('/api/v1/projects/{projectId}/runs/{runId}/approvals',
  { params: { path: { projectId, runId } }, body, headers: { 'Idempotency-Key': crypto.randomUUID() } });
```
❌
```ts
fetch(`/api/v1/projects/${projectId}/runs/${runId}/approvals`, { method: 'POST', body }); // no key, no client
```
Why: double clicks and retries must not create two approvals or deployments. List: manual run, rerun, cancel, approve/reject, Deploy now, archive/restore, invitation create/resend. — ADR-007 rule 12

### API-19 — The server replays a finished key, returns 409 for an in-flight key, 422 for a reused key with a different body.
✅
```
same key + same body (done)     → stored status + body
same key + same body (running)  → 409 PLATFORM_IDEMPOTENCY_IN_PROGRESS
same key + different body       → 422 PLATFORM_IDEMPOTENCY_KEY_REUSED
```
❌
```
same key + different body → run the new request
```
Why: a key identifies one intent. Database uniqueness still applies on top. — ADR-007 rule 12

### API-20 — Rate limits use `@nestjs/throttler`; 429 is Problem Details with `Retry-After`.
✅
```ts
@Throttle({ auth: { limit: 5, ttl: 60_000 } }) // value from ADR-019
@Post('sign-in')
```
❌
```ts
// custom counter Map in a controller
```
Why: one mechanism; values for auth routes come from ADR-019. — ADR-007 rule 13

### API-21 — Request and response schemas are Zod schemas in `packages/contracts`; the OpenAPI file is generated and committed.
✅
```ts
@Post() @ApiBody(…) create(@Body({ schema: CreateRunBody }) body: CreateRunBody) { … }
// pnpm openapi:generate → apps/api/openapi.json (committed)
```
❌
```ts
create(@Body() body: any) { … } // no schema, nothing in OpenAPI
```
Why: one source of truth; CI `openapi-drift` fails on stale specs. — ADR-007 rule 15, ADR-011

### API-22 — The web app calls the API only through `packages/api-client` on the same origin.
✅
```ts
import { api } from '@chainops/api-client';
const { data, error } = await api.GET('/api/v1/projects/{projectId}/runs', { params: { path: { projectId } } });
```
❌
```ts
await fetch('http://localhost:3001/api/v1/…'); // other origin, untyped
```
Why: types match the server; cookies stay same-origin (ADR-003). — ADR-007 rule 15

### API-23 — The UI shows errors by `code` from the owning module's message table; unknown codes show `detail` and `correlationId`.
✅
```ts
showError(messages[problem.code] ?? `${problem.detail} (ref ${problem.correlationId})`);
```
❌
```ts
showError(problem.status === 409 ? 'Conflict' : 'Error');
```
Why: consistent messages; support can find the log line by `correlationId`. — ADR-007 rule 9 (IMP-C-043)

### API-24 — Disabled buttons use the same reason codes the backend returns in `denialReasons`.
✅
```ts
<Button disabled={!can.deploy} title={messages[can.reasonCode]} />
```
❌
```ts
<Button disabled={user.role !== 'pm'} title="Only PMs" /> // role logic copied into the UI
```
Why: one source of truth for refusals (DEC-M5-012). — ADR-007 rule 9

### API-25 — Every response carries `X-Request-Id`; the API reuses Caddy's value or creates a UUIDv7.
✅
```
HTTP/1.1 200 OK
X-Request-Id: 0193a1b2-…
```
❌
```
// a new random ID per log line inside the same request
```
Why: one ID follows the request through logs, jobs and audit. — ADR-007 rule 16, ADR-008 rule 26
