# ADR-003 — Frontend: Next.js, route layout, API access, live updates

Status: Accepted with OPEN parts (route segment for the release report is PROPOSED here and needs M5 confirmation; final sidebar labels may change with Figma DS items)

Terms used here:
- **App Router**: Next.js's folder-based router under `src/app/`. A folder is a URL segment; `page.tsx` is the page.
- **Route group**: a folder in parentheses, e.g. `(auth)`, that groups pages without adding a URL segment.
- **Dynamic segment**: a folder in brackets, e.g. `[projectId]`, filled from the URL.
- **Server action**: a Next.js function that runs on the Next.js server when a form is submitted.
- **Same origin**: the browser loads pages and calls the API on the same scheme + host + port, so no CORS (cross-origin resource sharing) setup is needed.
- **Polling**: the browser asks the server again every few seconds.
- **ETag**: a version tag the server sends; the browser sends it back (`If-None-Match`) and gets `304 Not Modified` if nothing changed.

## Context
- Next.js 16 App Router; no business writes in server actions; browser → same-origin `/api` [Gate1 OQ-02, 2026-12-03].
- Sessions: server-side PostgreSQL sessions, opaque cookie `__Host-…`, HttpOnly, Secure, SameSite=Lax [Gate1 OQ-17; ADR-019].
- Live-update transport: polling first (DECIDED, master prompt §1.3). Hosted database is Compose Postgres; Neon Free is dev/demo [Gate1 OQ-04].
- Release = one Registry entry; live report; any project member [Gate1 OQ-37]. Invitations with copyable link [Gate1 OQ-36]. Email verification on hosted [Gate1 OQ-10]. GitHub App setup protected by a one-time setup token [Gate1 OQ-16].
- S-REQ `03-UI-UX/Navigation-Map.md`: sidebar groups Dashboard, Build(CI) Pipeline, Build Artifacts, Security Scans, Approvals, Release(CD) Pipelines, Contract Registry, Monitoring, Alerts, Environments, Environment Variables, Team Info, Audit, Settings; "No frontend URL routes have been specified". `UI-Architecture.md`: contexts public/account → organization → project; ownership by module, not by sidebar group (environments = M1; audit and report = M5).
- Requirements served: FR-M5-007, FR-M5-017, FR-M5-026, FR-M5-078, NFR-001, NFR-019, DEC-M3-013, DEC-M5-004, BR-014, DS-01…DS-13.

## Decision
1. **Framework.** Next.js 16 (App Router), pinned exactly. Authenticated screens are mostly client components. Public pages may be server-rendered.
2. **No business writes outside the Nest API.** Server actions and Next.js route handlers must not change business data. Every write goes through `/api/v1/...` on the Nest API, so authorization stays in one place (ADR-002 rule 10).
3. **Browser → API: same origin.** The browser calls `/api/v1/...` on the web origin.
   - Hosted: the reverse proxy routes `/api/*` to `api` and everything else to `web` (ADR-012).
   - Local dev: `next.config.ts` `rewrites` forward `/api/:path*` to `http://api:3001/api/:path*` (inside Compose) or `http://localhost:3001/api/:path*` (outside Compose). The target comes from an env variable (name in ADR-009).
   - No CORS configuration. The session cookie stays first-party.
4. **API client.** Browser code calls the API only through `packages/api-client` (typed client; toolchain ADR-007). No hand-written `fetch('/api/...')` in features.
5. **Server components that need data** call the API server-to-server with the incoming cookie forwarded. This is rare; prefer client fetching for authenticated screens.
6. **Route layout** (`apps/web/src/app/`). Paths are code, not UI text; they do not change when labels change.
   - Public, group `(public)`: `/`, `/workflow`, `/security`, `/docs`.
   - Auth, group `(auth)`: `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/verify-email` [OQ-10], `/invitations/accept` [OQ-36], `/setup` (first-run GitHub App setup with the one-time setup token [OQ-16]; PROPOSED path).
   - User: `/notifications`, `/account`.
   - Organization: `/orgs/new`, `/orgs/[orgSlug]` (projects list), `/orgs/[orgSlug]/people`, `/orgs/[orgSlug]/settings`, `/orgs/[orgSlug]/integrations`, `/orgs/[orgSlug]/projects/new` (wizard).
   - Project base `P = /orgs/[orgSlug]/projects/[projectId]`:

   | Sidebar item | Path under `P` | Detail path | Owner module |
   |---|---|---|---|
   | Dashboard | `/overview` | — | M5 |
   | Build (CI) Pipeline | `/build` | `/build/runs/[runNumber]` | M1 |
   | Build Artifacts | `/artifacts` | `/artifacts/[artifactId]` | M1 |
   | Security Scans | `/security/scans` | `/security/scans/[scanId]` | M4 |
   | Approvals | `/approvals` | `/approvals/[runNumber]` | M4 |
   | Release (CD) Pipelines | `/deployments` | `/deployments/[deploymentId]` | M2 |
   | Contract Registry | `/registry` | `/registry/[entryId]` | M2 |
   | Release report | — | `/registry/[entryId]/report` | M5 |
   | Monitoring | `/monitoring` | `/monitoring/watchers/[watcherId]`, `/monitoring/events` | M3 |
   | Alerts | `/alerts` | `/alerts/[alertId]` | M3 |
   | Environments | `/environments` | `/environments/[environmentId]` | M1 |
   | Environment Variables | `/variables` | — | M1 |
   | Audit | `/audit` | — | M5 |
   | Team Info | `/team` | — | M5 |
   | Settings | `/settings/general`, `/settings/integrations`, `/settings/governance`, `/settings/danger-zone` | — | M5 (Governance tab content: M4) |

   - **Change from IMP-X-016:** the CD pages use `/deployments` instead of `/releases`. Reason: since Gate 1 OQ-37, "Release" means one Registry entry and its report; reusing the word for deployment pages would confuse agents. The release report hangs under its Registry entry. PROPOSED; M2 and M5 confirm in the Phase 3 review.
   - The "Auto-approved — Local only" view [OQ-20] is a filter on `/approvals` (`?filter=auto-approved-local`), not a new route.
   - Projects have no slug in the S-REQ model (ENT-005), so the URL uses the project UUID. Runs use the per-project run number.
7. **Folder ownership in `apps/web`.** Route files (`page.tsx`, `layout.tsx`) stay thin. Each feature's components, hooks and data adapters live in `apps/web/src/features/<mX-name>/`, owned by the module in the table above (CODEOWNERS, ADR-001 rule 12). Shared shell (sidebar, header, org/project switcher, notification bell) lives in `apps/web/src/shell/` (owner M5).
8. **Link builders.** Every in-app link that another module or a notification/audit record needs is built by helpers in `packages/contracts/links.ts`, e.g. `links.run(orgSlug, projectId, runNumber)`. Never build these paths by string concatenation in features (notification links FR-M5-078 depend on them).
9. **Live updates: polling.** A live view polls normal `GET` endpoints only while the tab is visible (`document.visibilityState === 'visible'`). The API supports `ETag` / `If-None-Match` → `304` on polled endpoints (ADR-007). Starting intervals: running run page 3 s; lists 15 s; notification bell 30 s. Polling stops when the item reaches a terminal state. Intervals are ASSUMPTIONS, tunable without a contract change.
10. **Not decided here (LATER, frontend foundation backlog):** state/query library, UI kit, design tokens, form library, screen states. Figma is the visual reference.

Accepts: IMP-X-015, IMP-X-016, IMP-X-017, IMP-X-018

## Options considered
- React + Vite SPA (X-015 B): simpler (no server rendering), but needs its own router setup and a separate static server; Next gives file-based routing that matches the sidebar and built-in rewrites.
- Flat project routes with a "current project" cookie (X-016 B): breaks deep links that notifications need. Hash routing (C): poor links and history.
- Separate API origin with CORS (X-017 B): needs CORS and cross-site cookie settings. Next.js as a backend-for-frontend (C): duplicates every endpoint and moves authorization.
- Server-Sent Events or WebSockets (X-018 B/C): need connection handling through the proxy and still need database change detection. SSE is the LATER option; trigger: polling load or latency complaints.

## Consequences
- Positive: every screen has a stable, linkable URL; notification and audit links can be generated server-side.
- Positive: same origin keeps the cookie simple and avoids CORS mistakes.
- Negative: polling makes database queries while someone watches. On the hosted Compose Postgres this costs nothing extra. On Neon dev/demo it keeps compute awake while a user is present (acceptable).
- Negative: the `/deployments` rename differs from the discovery list; downstream docs must use the new path.
- Follow-ups: frontend foundation backlog (LATER); release-report route confirmation (Phase 3, M5); ETag rules (ADR-007).

## Security notes
- Authorization is only in the Nest API. Hiding a sidebar item is UX, not security.
- No secrets in client bundles. Only variables explicitly marked public are exposed to the browser (ADR-009).
- `/setup` must only work with the one-time setup token and be refused after setup (ADR-018).
- Rendering of untrusted text (repository content, Slither output, ABIs) follows ADR-021.

## Verification
- Scaffold PR: every route folder in rule 6 exists with a placeholder page; a test asserts each `links.*` helper produces a path that exists in `src/app`.
- Local dev: a `GET /api/v1/health/live` from the browser on `http://localhost:3000` reaches the API through the rewrite (no CORS error).
- Polling hook test: no requests while the tab is hidden; polling stops on a terminal state.

## Sources
- next 16.4.6 (latest) — https://www.npmjs.com/package/next (checked 2026-12-02)
- Next.js rewrites to external URLs; Next 16 `proxy` file convention — https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites (page lastUpdated 2026-09-28, checked 2026-12-02)
- S-REQ `03-UI-UX/Navigation-Map.md`, `03-UI-UX/UI-Architecture.md`.
- Discovery: `P1-Platform-and-Data.md` IMP-X-015…018.
