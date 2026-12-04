# P1 — Platform conventions (IMP-X) and shared core data (IMP-D)

Phase 1 discovery output · sub-agent "platform and shared data" · 2 Dec 2026
Scope: master prompt §3.1 (IMP-X) and §3.2 (IMP-D). Decision items only. No ADRs, schemas or contracts (we are before Gate 1).

Status legend: **DECIDED** (source cited) · **PROPOSED** (my recommendation, awaiting owner) · **ASSUMPTION** (what changes if wrong) · **OPEN** (linked question).
Terms used throughout:
- **CU-hour**: Neon's compute unit × hours the database compute is awake. The Free plan budget is counted in CU-hours.
- **Scale to zero**: Neon suspends an idle database compute; the next query wakes it (a "cold start").
- **pg-boss**: the Node.js job queue library that stores jobs in PostgreSQL (DECIDED, owned by M1).
- **Outbox**: writing "work to do later" (a job or event) in the same database transaction as the business change, so neither can be lost alone.
- **Monorepo**: one Git repository that holds all apps and shared packages.

---

## Summary

**Already DECIDED (constraints, not items)** — from master prompt §1.3 (summary of S-CTX/S-DEC2) and S-REQ `13-Reconciliation-2026-12/Reconciliation-Log.md`: one codebase, modules are ownership slices (not microservices); Compose services `web, api, worker, postgres, hardhat-node`; Hardhat only; Slither; Docker/Compose; PostgreSQL; queue = pg-boss owned by M1, no Redis/BullMQ (CF-03, DEC-M1-001 partly resolved); Neon Free plan for the team database; free resources only; hosted instance on the owner's Oracle VPS with the database on Neon; no Neon keep-alive job; Compose `postgres` stays for self-hosters; networks Local Hardhat (31337, 1 confirmation) and Sepolia (11155111, 2 confirmations); fixed roles plus the run-approver list; one approval decision per run; archive (BR-023) and organization rules (BR-024); Git workflow (dev default branch, issue branches, squash PR titles, one review, branch protection on dev and main). NestJS and Next.js are working choices to confirm by ADR.

**Key findings (verified on official sources, 2 Dec 2026)**
1. **Neon Free gives 100 CU-hours per project per month and suspends compute for the rest of the month when exhausted.** Compute suspends after 5 minutes without active queries. A single always-awake 0.25 CU compute uses ~182 CU-hours a month. pg-boss with default settings (2-second polling) and FR-M3-012 (watcher polling every 2 s through the shared queue) both keep the database awake 24/7. **The hosted instance cannot run around the clock on Neon Free.** This collides with the DECIDED "database stays on Neon" → top owner item IMP-X-027.
2. pg-boss 12.40.1 needs Node ≥ 22.12 and PostgreSQL ≥ 13, and can enqueue inside the caller's transaction (`db: fromDrizzle(tx, sql)` / `fromPrisma` / `fromKysely`) → no separate outbox table is needed.
3. Current majors: NestJS 12 (ESM packages, Standard-Schema validation, Vitest default for ESM), Next.js 16, TypeScript 7.0 (Go-native, **no programmatic API yet**; Nest 12 schematics need TypeScript 6; typescript-eslint supports TS < 6.1) → pin TypeScript 6.0.x.
4. PostgreSQL 18 has native `uuidv7()`; Neon's default for new projects is PostgreSQL 18.
5. Oracle Always Free: Ampere A1 is now 2 OCPU / 12 GB (arm64); AMD micro is 1/8 OCPU / 1 GB (too small for ChainOps). Idle instances can be reclaimed (7 days with CPU p95 < 20 %, network < 20 %, and for A1 memory < 20 %). A quiet ChainOps host would likely meet all three → real risk.
6. arm64 is covered: Node, Postgres, Caddy images; Slither is pure Python; official solc linux-arm64 builds since 0.8.31; Hardhat 3.24 downloads native arm64 solc (official ≥ 0.8.31, Nomic mirror for 0.5.0–0.8.30); Hardhat 2.30 falls back to solcjs (WASM).
7. Node 20 (the S-REQ default *pipeline* Node version) is End-of-Life → flagged for M1/IMP-S.

**Assumed**: the VPS is Ampere A1 (arm64), because the AMD micro shape cannot hold the stack (ASSUMPTION; images are multi-arch either way). The repository will be public (affects free arm64 CI runners). The team's work window is ~6 h/day.

**Could not do**: read S-CTX and S-DEC2 directly (no Projects tool in this session; I relied on the master prompt's §1.3 summary and the S-REQ Reconciliation Log). G-13 (API versioning gap) is cited from the brief; its text is in S-CTX, which I could not open. Run `uname -m` on the VPS. Verify Oracle's reclaim policy for Pay-As-You-Go accounts (the page is silent). Confirm whether TypeScript 7 emits decorator metadata (the announcement is silent) → treated as unverified.

**Top 5 items needing the owner**
1. IMP-X-027 — Hosted database placement versus the Neon Free compute budget (Neon cannot host a 24/7 instance; recommend Compose Postgres on the VPS for the hosted instance, Neon for team dev/demo).
2. IMP-X-019 — ORM and migration tool (recommend Drizzle ORM, pinned).
3. IMP-X-054 — Oracle idle-reclaim mitigation (recommend Pay-As-You-Go upgrade with a budget alert, or a right-sized A1 instance).
4. IMP-X-057 — Artifact/log storage backend and retention (recommend VPS disk + off-site backup, keep everything for the project year).
5. IMP-X-058 — Licence DEC-SYS-001 (recommend Apache-2.0; AGPL-3.0 if the team wants hosted forks to publish their source).
Also owner-level: IMP-X-009 (confirm NestJS), IMP-X-015 (confirm Next.js), IMP-D-018 (approval state names, DEC-M4-011). IMP-D-010 (where approval status lives) needs M1+M4 owner agreement.

Counts: 58 IMP-X + 25 IMP-D = 83 items. NOW 82, LATER 1 (IMP-D-014); 3 NOW items defer their field details to module backlogs (IMP-D-005, -008, -015). Owner decisions: 8 (IMP-X-009, -015, -019, -027, -054, -057, -058, IMP-D-018). IMP-X is above the 35–50 target because Neon/hosting facts needed separate items.

---

## Items — Platform and conventions (IMP-X)

### IMP-X-001 — Monorepo layout: which apps and packages, and where does each module's code live?
Serves: SYS-003, FR-M1-072, NFR-011, DEC-M1-001
Options: A) One repo: `apps/web` (Next.js), `apps/api` (NestJS; two entry points: HTTP API and worker), `packages/contracts` (cross-module TypeScript interfaces, shared enums, Zod schemas, error codes), `packages/api-client` (generated typed client), `packages/config` (tsconfig/eslint presets), `docker/runner` (run-sandbox image), `infra/compose`, `docs/predev`. B) Same, but a separate `apps/worker` app that imports module code from `apps/api` or from per-module packages (`packages/m1`…). C) Polyrepo (one repo per app).
Trade-offs: A keeps one Nest build for api and worker, so the same DI graph and module code runs in both (fewest moving parts). B makes the worker visible as its own app but forces module code into packages and doubles build configs. C breaks "one codebase" and shared contracts.
Recommendation: **A** (PROPOSED). Module code lives in `apps/api/src/modules/<m1-pipeline|m2-deployment|m3-monitoring|m4-governance|m5-platform>/`; shared platform code in `apps/api/src/platform/` (db, queue, config, logging, errors, auth context). `packages/ui` is LATER. Compose services `api` and `worker` run the same image with different commands (see IMP-X-014).
Cross-module impact: Fixes where every agent puts files; contract changes go through `packages/contracts` (CODEOWNERS = both owners, IMP-A).
Scope: NOW (rules 4, 5, 6)
Needs owner decision: No — proceeding with recommendation unless the owner objects.
Status: Proposed
Labels: Exact scaffold tree is Phase 4 (Repository-Scaffold-Spec).

### IMP-X-002 — Package manager, workspace tool and dependency pinning
Serves: NFR-011, SYS-003
Options: A) pnpm workspaces + Turborepo. B) npm workspaces only. C) pnpm + Nx. D) Yarn (Berry) workspaces.
Trade-offs: pnpm is strict about undeclared dependencies (catches "works on my laptop" imports) and fast with a shared store; Turborepo adds cached `lint/typecheck/test/build` tasks with little config. npm is zero-install but slower and lenient. Nx is powerful but heavy for 5 students.
Recommendation: **A** (PROPOSED): pnpm 12 (pinned via `packageManager` field + Corepack), Turborepo 2.11 for task caching. Exact versions in `package.json` (no `^`), lockfile committed, `pnpm install --frozen-lockfile` in CI. Dependency updates: GitHub Dependabot security updates only during the project; version bumps are deliberate PRs. Must work on Windows/macOS/Linux with Docker Desktop.
Cross-module impact: All five members use the same commands (`pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm db:migrate`).
Scope: NOW (rules 4, 5)
Needs owner decision: No — proceeding unless the owner objects.
Status: Proposed
Labels: pnpm 12.25.1 [https://www.npmjs.com/package/pnpm, 12.25.1, checked 2026-12-02]; turbo 2.11.13 [https://www.npmjs.com/package/turbo, 2.11.13, checked 2026-12-02].

### IMP-X-003 — Node.js version for web, api and worker
Serves: FR-M1-073, DEC-M1-001
Options: A) Node 24 LTS ("Krypton"). B) Node 26 LTS ("Lithium", newest). C) Node 22 LTS.
Trade-offs: pg-boss needs ≥ 22.12. Nest 12 apps run on 20.19+/22.12+, but its CLI schematics need 22.22.3+, 24.15+ or 26+. Node 22 is oldest (shortest remaining support). Node 26 has the longest support but is newest in the ecosystem. Node 24 is widely supported by every tool checked (Vitest, Prisma, TypeORM engines all accept 24).
Recommendation: **A, Node 24 LTS**, pinned exactly (`.nvmrc`, `engines`, Docker base `node:24-<debian>-slim`, multi-arch). Revisit 26 at the start of semester 2. Note for M1/IMP-S: S-REQ's default *pipeline* Node version 20 is now End-of-Life — the runner image default needs a decision (RCR candidate; not this item's scope).
Cross-module impact: One runtime for all apps; runner image Node is separate (M1).
Scope: NOW (rules 4, 6)
Needs owner decision: No — proceeding unless the owner objects.
Status: Proposed
Labels: pg-boss `engines.node >=22.12.0` and README "Node 22.12 or higher… PostgreSQL 13 or higher" [https://www.npmjs.com/package/pg-boss, 12.40.1, checked 2026-12-02]. Node 22/24/26 all listed LTS; latest v24.23.0, v26.14.0; v20 in EOL table [https://nodejs.org/en/about/previous-releases, https://nodejs.org/en/about/eol, checked 2026-12-02]. Nest 12 Node requirements [https://docs.nestjs.com/migration-guide, Nest 12, checked 2026-12-02]. ASSUMPTION: Node 24 support ends ~April 2028 (derived from "30 months" LTS rule on the releases page; exact EOL date not shown there).

### IMP-X-004 — TypeScript version, strictness and module format
Serves: NFR-002 (type safety supports authorization code), DEC-M1-001
Options: A) TypeScript 6.0.x, `strict: true` + `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`; ESM everywhere (`"type": "module"`, `module: NodeNext`). B) TypeScript 7.0 (Go-native) now. C) TypeScript 6 + CommonJS for the backend.
Trade-offs: TS 7 is fast but "does not ship with an API" (tools such as typescript-eslint must keep using 6.0), Nest 12 schematics require TS 6 as a peer, and I could not confirm TS 7 support for `emitDecoratorMetadata`, which NestJS DI relies on. ESM matches Nest 12 (packages ship as ESM) and makes Vitest the default; CommonJS works via `require(esm)` but needs Jest ≥ Node 24.9 tricks.
Recommendation: **A** (PROPOSED). Pin `typescript@6.0.3`. Allow `tsgo` (TS 7) as an optional fast type-check later, after a spike confirms decorator metadata. No `any` without an `// eslint-disable` reason. Shared `tsconfig.base.json` in `packages/config`.
Cross-module impact: Every module compiles under the same rules; contract types in `packages/contracts` stay strict.
Scope: NOW (rules 4, 6)
Needs owner decision: No
Status: Proposed
Labels: typescript latest 7.0.2, 6.0.3 available [https://www.npmjs.com/package/typescript, checked 2026-12-02]; TS 7 "does not ship with an API", "`strict` is `true` by default" [https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/, checked 2026-12-02]; Nest 12 "`@nestjs/schematics` v12 requires TypeScript 6", ESM, Vitest default for ESM [https://docs.nestjs.com/migration-guide, checked 2026-12-02]; typescript-eslint 8.74.0 peer `typescript >=4.8.4 <6.1.0` [npm, checked 2026-12-02]. ASSUMPTION: TS 7 decorator-metadata support unverified → spike before adopting.

### IMP-X-005 — Lint, format and module-boundary enforcement
Serves: FR-M5-080 (no module-local audit tables), FR-M1-070 (signer caller restriction), NFR-018
Options: A) ESLint 10 + typescript-eslint (type-aware) + Prettier 3, plus `eslint-plugin-boundaries` (or dependency-cruiser in CI) to forbid cross-module imports. B) Biome 2 (lint + format in one tool). C) ESLint only, boundaries by code review.
Trade-offs: Biome is fast and simple but has fewer type-aware rules (e.g., floating promises in job handlers) and no mature boundary plugin. ESLint is slower but gives `no-floating-promises`, `no-misused-promises`, and a machine-checked "module A may import only module B's `public/` folder" rule — the most important cross-module convention for AI agents.
Recommendation: **A** (PROPOSED). Boundary rule: code in `modules/mX/**` may import only `packages/contracts`, `platform/**`, and other modules' `modules/mY/public/**` (the exported facade). Imports of another module's `infra/` or table schema files fail CI. Prettier defaults, 100-column width.
Cross-module impact: Enforces IMP-X-011 mechanically.
Scope: NOW (rule 4)
Needs owner decision: No
Status: Proposed
Labels: eslint 10.16.0, prettier 3.10.1, @biomejs/biome 2.6.9, eslint-plugin-boundaries 7.4.5, dependency-cruiser 18.9.0 [npm registry, checked 2026-12-02].

### IMP-X-006 — Commit hooks and PR-title check
Serves: Git workflow (DECIDED, master prompt §1.3)
Options: A) husky + lint-staged (format/lint staged files only) and a CI job that checks the PR title against `<type>(<scope>): <description>`. B) lefthook. C) No local hooks; CI only.
Trade-offs: Hooks give fast feedback but can be skipped (`--no-verify`) and sometimes break on Windows; CI is authoritative. Commit messages inside branches are free-form (DECIDED), so commitlint on commits would contradict the workflow — only the PR title matters (squash merge).
Recommendation: **A** (PROPOSED), light: pre-commit = Prettier + ESLint on staged files; no commit-message lint; CI check `pr-title` (allowed scopes: `m1`–`m5`, `platform`, `contracts`, `web`, `infra`, `docs`) and a check that the PR body contains `Closes #<n>`.
Cross-module impact: Same PR hygiene for all five members.
Scope: NOW (rule 4)
Needs owner decision: No
Status: Proposed
Labels: husky 9.1.7, lint-staged 17.6.3, lefthook 2.2.4 [npm, checked 2026-12-02].

### IMP-X-007 — Shared-contract change rule and CODEOWNERS
Serves: DEC-M5-009, Module-Boundaries "Cross-module change review" (PROPOSED in S-REQ)
Options: A) CODEOWNERS: `packages/contracts/**` → all module owners named per file section; `apps/api/db/migrations/**` → lead + touching module owner; `platform/**` → M1 (lead). B) Review by convention only.
Trade-offs: A makes "both owners approve" enforceable by branch protection ("Require review from Code Owners"); slightly slower merges.
Recommendation: **A** (PROPOSED). Contract files are split per provider module (`contracts/m1/*.ts`…) so CODEOWNERS can name the provider; consumers are added as reviewers by the PR template rule.
Cross-module impact: Every cross-module change.
Scope: NOW (rules 1, 4)
Needs owner decision: No
Status: Proposed
Labels: Detailed in IMP-A (AI kit); listed here because it shapes the repo layout.

### IMP-X-008 — Configuration of the run-sandbox image inside the repo (location only)
Serves: FR-M1-032, NFR-004
Options: A) `docker/runner/Dockerfile` in the monorepo, built and published by the same CI. B) Separate repository.
Trade-offs: A keeps versions in step with the worker that launches it; B decouples release cadence.
Recommendation: **A** (PROPOSED). Content (pinned Node/Hardhat/Python/Slither, solc cache) is IMP-S.
Cross-module impact: M1 owns; M4 (Slither) reviews.
Scope: NOW (rule 5)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-X-009 — Backend framework ADR: confirm NestJS?
Serves: DEC-M1-001, SYS-006, C-08 (working choice)
Options: A) NestJS 12 (Express adapter). B) Plain Fastify + hand-rolled DI. C) Plain Express.
Trade-offs: Nest gives modules, dependency injection, guards and pipes that map directly to M1–M5 and to one shared permission guard; it is heavier and decorator-based. Fastify/Express are lighter but each member would invent structure — the main risk with five AI agents. Express adapter is Nest's default and the best-documented path for raw-body webhook verification; Fastify is faster but performance is not a stated requirement.
Recommendation: **A, NestJS 12 with the Express adapter** (PROPOSED), `rawBody: true` for the GitHub webhook route (verification design is IMP-S). Worker uses `NestFactory.createApplicationContext` (no HTTP server).
Cross-module impact: All backend code.
Scope: NOW (rules 4, 6)
Needs owner decision: Yes — S-CTX says "confirm or replace through an ADR at Gate 1".
Status: Proposed
Labels: @nestjs/core 12.6.3 [https://www.npmjs.com/package/@nestjs/core, checked 2026-12-02]; Nest 12 changes (ESM, Standard Schema, Vitest, Express adapter drains in-flight requests on shutdown) [https://docs.nestjs.com/migration-guide, checked 2026-12-02].

### IMP-X-010 — How M1–M5 map to Nest modules, and the folder convention inside a module
Serves: FR-M5-012, FR-M1-070, Module-Boundaries table
Options: A) One Nest module per S-REQ module (`PipelineModule`=M1, `DeploymentModule`=M2, `MonitoringModule`=M3, `GovernanceModule`=M4, `PlatformAccessModule`=M5), each with optional sub-modules per S-REQ submodule; fixed inner folders: `public/` (exported facade interface + DI token re-export), `http/` (controllers), `jobs/` (pg-boss handlers), `domain/` (pure rules), `infra/` (Drizzle tables, repositories). Plus a non-module `PlatformModule` (db, queue, config, logger, errors). B) One Nest module per feature (Mx.y.Fzz). C) Layered (all controllers together, all services together).
Trade-offs: A matches ownership and CODEOWNERS; B creates ~78 modules; C mixes owners in every folder.
Recommendation: **A** (PROPOSED). `AppModule` (HTTP) and `WorkerModule` (jobs) both import the five modules; controllers register only in `AppModule`, job handlers only in `WorkerModule` (IMP-X-014).
Cross-module impact: Defines where every file goes.
Scope: NOW (rules 1, 4)
Needs owner decision: No
Status: Proposed
Labels: Example correct: `modules/m2-deployment/jobs/submit-deployment.handler.ts`. Incorrect: `src/services/deployment.service.ts`.

### IMP-X-011 — Cross-module calls: exported service interfaces only
Serves: FR-M1-070, FR-M5-079, BR-010, BR-017, DEC-M5-009
Options: A) Each module exports one or a few facade interfaces declared in `packages/contracts/<provider>/` (e.g., `PermissionService`, `AuditService`, `RunEvidenceReader`, `ApprovalGate`), bound to DI tokens; consumers inject the token. No access to another module's tables, repositories or Drizzle table objects. B) Allow read-only SQL joins across modules; writes through services. C) Shared "repository" layer used by all.
Trade-offs: A is strict and testable (stand-ins implement the same interface on day one); some screens need batch read methods (e.g., `getRunSummaries(runIds)`) to avoid N+1 calls. B is faster to code but couples schemas and defeats ownership. C erases ownership.
Recommendation: **A** (PROPOSED). Allowed exception: cross-module **foreign keys** to a provider's primary key (IMP-X-021). Reads that power dashboards (M5) go through provider batch-read methods. Sensitive providers restrict callers: `signTransaction` is bound only inside the worker and only for M2's deployment handler (enforced by DI + lint + IMP-S).
Cross-module impact: All contracts (IMP-C).
Scope: NOW (rule 1)
Needs owner decision: No
Status: Proposed
Labels: Correct: `constructor(@Inject(AUDIT_SERVICE) private audit: AuditService)`. Incorrect: `import { auditEvents } from '../m5-platform/infra/tables'`.

### IMP-X-012 — Standard request pipeline: guards, pipes, filters, interceptors; default deny
Serves: NFR-001, NFR-002, FR-M5-012, FR-M5-090 (archived → read-only), BR-001
Options: A) Global chain: `CorrelationInterceptor` → `SessionAuthGuard` (M5) → `PermissionGuard` reading a required `@Requires('<action>')` or `@Public()` decorator on every handler (missing = boot-time/test failure) → validation pipe (IMP-X-013) → `ProblemDetailsFilter` (IMP-X-032). Resource scoping (org/project from path) resolved once into a request context. B) Each controller checks permissions manually.
Trade-offs: A gives one enforcement point and lets a test assert "every route declares an action"; B will drift across five agents.
Recommendation: **A** (PROPOSED). The archived-project check lives inside M5's permission service (write actions on archived projects denied), so modules don't re-implement BR-023. Exact permission catalogue is IMP-C/IMP-S.
Cross-module impact: Every HTTP route; workers call the same permission service (IMP-X-041).
Scope: NOW (rules 1, 3, 4)
Needs owner decision: No
Status: Proposed
Labels: Correct: `@Requires('run.cancel') @Post(':runId/cancel')`. Incorrect: `if (user.role === 'pm')` inside a controller.

### IMP-X-013 — DTO validation library
Serves: BR-015 (rule/ABI input validation), DEC-M3-007, untrusted-input handling (IMP-S)
Options: A) Zod 4 schemas in `packages/contracts`, validated by Nest 12's Standard-Schema route option (`@Body({ schema })`), reflected into OpenAPI via `@nestjs/swagger` 12's `standardSchemaConverter` (zod-openapi). B) class-validator + class-transformer DTO classes. C) nestjs-zod.
Trade-offs: Zod schemas can be shared with the frontend (forms) and with job payloads; Nest 12 recommends "a modern Standard Schema library such as Zod" for new projects. class-validator still works, but classes can't be reused in the browser and its release cadence is slower. nestjs-zod adds a dependency Nest 12 no longer needs.
Recommendation: **A** (PROPOSED). Same Zod schemas validate pg-boss job payloads at the handler boundary. Wei/block numbers validated as decimal strings (IMP-X-026).
Cross-module impact: Shared request/response/job schemas live in `packages/contracts`.
Scope: NOW (rules 3, 4)
Needs owner decision: No
Status: Proposed
Labels: zod 4.6.7, zod-openapi 6.0.3, class-validator 0.15.1 [npm, checked 2026-12-02]; Nest 12 Standard Schema [https://docs.nestjs.com/migration-guide]; swagger 12 `standardSchemaConverter` ("Supply an adapter via the new `standardSchemaConverter` document option") [https://github.com/nestjs/swagger/releases/tag/12.0.0 via newreleases.io, checked 2026-12-02].

### IMP-X-014 — The worker process: same codebase, separate entry point
Serves: SYS-003, FR-M1-032, FR-M1-070, FR-M1-074, BR-010
Options: A) Same image; `api` runs `node dist/main.js` (HTTP), `worker` runs `node dist/worker.js` (`createApplicationContext(WorkerModule)`). Only the worker registers pg-boss handlers, has Docker access and can resolve the signer. B) Separate worker app/package. C) API also processes jobs.
Trade-offs: A shares all module code and the DI graph, and keeps the Docker socket and signing key off the internet-facing API. C would put Docker access on the API — a security regression.
Recommendation: **A** (PROPOSED). The API may *send* jobs (pg-boss in "producer" mode, IMP-X-037) but never *works* them. One worker container in MVP; concurrency per queue set in code.
Cross-module impact: Every job handler; IMP-S (Docker control, signer boundary).
Scope: NOW (rules 3, 4)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-X-015 — Frontend framework ADR: confirm Next.js?
Serves: C-08 (working choice), FR-M5-017, NFR-019
Options: A) Next.js 16 App Router, mostly client components for authenticated screens, server components for public pages. B) React + Vite SPA (named in historical CONTRIBUTING.md). C) Other.
Trade-offs: Next gives file-based routing matching the sidebar, built-in rewrites for a same-origin API in dev, and one container (`web`). A Vite SPA is simpler to reason about (no server rendering) but needs a static server and its own router setup.
Recommendation: **A, Next.js 16** (PROPOSED). Server actions are not used for business writes (all writes go through the Nest API so authorization stays in one place).
Cross-module impact: All UI work.
Scope: NOW (rules 5, 6)
Needs owner decision: Yes — ADR at Gate 1 per S-CTX.
Status: Proposed
Labels: next 16.4.6 latest [https://www.npmjs.com/package/next, checked 2026-12-02]; Next 16 request pipeline uses a `proxy` file convention [https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites, lastUpdated 2026-09-28, checked 2026-12-02].

### IMP-X-016 — App Router route layout (from the Finalized sidebar)
Serves: FR-M5-007, FR-M5-017, Navigation-Map.md, UI-Architecture.md, DS-01…DS-13 (design sync)
Options: A) Context-nested routes: `/(public)`, `/(auth)`, `/orgs/[orgSlug]/…`, `/orgs/[orgSlug]/projects/[projectId]/…` with sidebar groups as URL segments. B) Flat project routes using a "current project" cookie. C) Hash routing.
Trade-offs: A makes every page linkable (notifications need links, FR-M5-078) and makes the active org/project explicit; B breaks deep links.
Recommendation: **A** (PROPOSED):
- Public: `/`, `/workflow`, `/security`, `/docs`. Auth: `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/invitations/accept`.
- Org: `/orgs/new`, `/orgs/[orgSlug]` (projects list), `/orgs/[orgSlug]/people`, `/orgs/[orgSlug]/settings`, `/orgs/[orgSlug]/integrations`, `/orgs/[orgSlug]/projects/new` (wizard). User: `/notifications`, `/account`.
- Project (`/orgs/[orgSlug]/projects/[projectId]/…`): `overview`; BUILD `build` (runs; `build/runs/[runNumber]`), `artifacts` (`artifacts/[artifactId]`); SECURITY `security/scans` (`/[scanId]`), `approvals` (`/[runNumber]`); DEPLOY `releases` (Release (CD) Pipelines; `/[deploymentId]`), `registry` (`/[entryId]`); OPERATE `monitoring` (`/watchers/[watcherId]`, `/events`), `alerts` (`/[alertId]`); MANAGE `environments` (`/[environmentId]`), `variables`, `audit`, `team`, `settings` (tabs General/Integrations/Governance/Danger zone as sub-routes).
- Folder ownership: each route folder is owned by the feature's module (e.g., `approvals/` = M4, `environments/` = M1), not by sidebar group. Release report route is LATER (DEC-M5-010).
Cross-module impact: Notification links and audit "follow evidence" links (M5) depend on these paths → path builder helpers in `packages/contracts` (`links.run(orgSlug, projectId, runNumber)`).
Scope: NOW (rules 1, 5)
Needs owner decision: No
Status: Proposed
Labels: ASSUMPTION: segment names follow sidebar labels; final labels may change with Figma DS items — paths are code, not UI text. Projects have no slug in the S-REQ model (ENT-005), so the URL uses the project ID.

### IMP-X-017 — How the browser calls the API (same origin vs CORS) and cookie implications
Serves: DEC-M5-004, NFR-001, FR-M5-026
Options: A) Same origin: browser calls `/api/v1/...` on the web origin; hosted Caddy routes `/api/*` to `api` and everything else to `web`; in local dev Next.js `rewrites` forward `/api/:path*` to `http://api:3001/api/:path*`. B) Separate API origin (`api.example.org`) with CORS + credentials. C) Next.js server as BFF (backend-for-frontend) calling Nest server-to-server.
Trade-offs: A lets the session cookie be `HttpOnly; Secure; SameSite=Lax` on one origin, with no CORS configuration and no third-party-cookie issues; Next rewrites add a hop in dev only. B needs CORS and cross-site cookie settings. C duplicates every endpoint.
Recommendation: **A** (PROPOSED). Cookie flags, CSRF token/header design and session store are IMP-S (DEC-M5-004). Server components that need data call the API with the forwarded cookie (rare; most authenticated screens are client-rendered).
Cross-module impact: All frontend data access; IMP-X-055 (Caddy routes).
Scope: NOW (rules 3, 4, 6)
Needs owner decision: No
Status: Proposed
Labels: Next.js rewrites to absolute URLs ("Rewrites allow you to rewrite to an external URL") [https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites, checked 2026-12-02].

### IMP-X-018 — Live-update transport convention (polling first) and its database cost
Serves: NFR-019, FR-M3-013 area (Live toggle), DEC-M3-013, BR-014
Options: A) Browser polling of normal GET endpoints only while a live view is visible (`document.visibilityState`), with conditional requests (`ETag`/`If-None-Match` → 304). Suggested defaults: running run page 3 s; lists 15 s; stop polling at terminal states. B) Server-Sent Events from the API. C) WebSockets.
Trade-offs: Polling is simplest and DECIDED as the first approach; each poll may hit the database, which keeps Neon awake while someone is watching (acceptable: a user is present). SSE/WebSockets need connection handling through Caddy and still need DB change detection.
Recommendation: **A** (PROPOSED); SSE later if needed (trigger: polling load or latency complaints).
Cross-module impact: All "live" screens (runs, deployments, watchers, alerts, notifications bell).
Scope: NOW (rules 4, 6 — affects the Neon budget)
Needs owner decision: No
Status: Proposed
Labels: Interval values are ASSUMPTION, tunable without contract change.

### IMP-X-019 — ORM and migration tool
Serves: FR-M1-075, FR-M4-029, BR-011, NFR-008, DEC-M2-003, DEC-M3-003, Database-Design "Decisions needed before migrations"
Options:
A) **Drizzle ORM** (TypeScript table definitions, SQL-like query builder, `drizzle-kit` generates SQL migrations).
B) **Prisma ORM** (schema file, generated client, Prisma Migrate).
C) **TypeORM** (decorator entities, Nest-integrated).
D) **Kysely** (typed SQL builder) + hand-written SQL migrations.
E) Plain SQL (node-postgres) + node-pg-migrate.

| Criterion | Drizzle 0.45.4 / 1.0 RC | Prisma 7.10 / 8.0 RC | TypeORM 1.1 | Kysely 0.29 |
|---|---|---|---|---|
| Transactions | `db.transaction(tx => …)` | Interactive tx (v8 page: "no `$transaction`", new API) | yes | yes |
| `SELECT … FOR UPDATE SKIP LOCKED` | Built in: `.for('update', { skipLocked: true })` | No row-lock API in docs → raw SQL | yes (`setLock`) | yes |
| Raw SQL escape hatch | `sql\`\`` tagged template, typed | `$queryRaw` / TypedSQL | `query()` | native |
| pg-boss in same transaction | `fromDrizzle(tx, sql)` | `fromPrisma(tx)` | none (custom adapter) | `fromKysely(trx)` |
| Migrations with 5 parallel contributors | 0.x: shared `meta/_journal.json` → merge conflicts; 1.0: one folder per migration, journal removed, `drizzle-kit check` detects non-commutative migrations | Timestamped folders; conflicts surface as drift; reset prompts | Generated classes, ordering by timestamp | You write SQL; no schema diff |
| Stability now | 0.45 stable; 1.0 at RC | Major 8 at RC with API changes; risk of AI agents mixing v7/v8 APIs | 1.x stable | stable |
| Neon | node-postgres driver; fine | driver adapter; fine | fine | fine |

Trade-offs: Drizzle is closest to SQL (good for row locks, `uuidv7()` defaults, CHECK constraints) and works with pg-boss transactions; its 1.0 release (team-friendly migration folders) is not GA. Prisma has the best DX but is mid-major-transition and lacks row-lock APIs. TypeORM's decorator entities and lazy relations encourage hidden queries. Kysely is excellent but gives no schema-diff migrations (more manual SQL for students).
Recommendation: **A, Drizzle** (PROPOSED). Start on `drizzle-orm`/`drizzle-kit` **1.0.0-rc.x pinned exactly** (per-migration folders + `drizzle-kit check` in CI), move to 1.0 GA when released; fallback if the week-1 spike fails: 0.45.4 with "one migration PR at a time" rule. Driver: `pg` (node-postgres).
Cross-module impact: Every module's persistence; outbox (IMP-X-042); locking for approvals/deployments/cursors.
Scope: NOW (rule 6)
Needs owner decision: Yes — expensive to change; listed OPEN in S-CTX.
Status: Proposed
Labels: drizzle-orm latest 0.45.4, rc 1.0.0-rc.6; drizzle-kit latest 0.31.11, rc 1.0.0-rc.6 [npm, checked 2026-12-02]; `LockConfig { skipLocked: true }` in drizzle-orm 0.45.4 `pg-core/query-builders/select.types.d.ts` [package source, checked 2026-12-02]; v1 folder structure, "`meta/_journal.json` is removed", "`drizzle-kit check` detects non-commutative migrations across branches" [https://orm.drizzle.team/docs/upgrade-v1, checked 2026-12-02]. Prisma: `prisma` latest tag 8.0.0-rc.36, `@prisma/client` 7.10.1 [npm]; transactions page describes "Prisma ORM 8 has no `$transaction`" and does not mention FOR UPDATE [https://prisma.io/docs/orm/prisma-client/queries/transactions, checked 2026-12-02]. pg-boss adapters `fromDrizzle`, `fromPrisma`, `fromKysely` [pg-boss 12.40.1 `dist/adapters/*.d.ts`]. typeorm 1.1.3, kysely 0.29.9 [npm]. Spike: Drizzle RC + pg-boss `fromDrizzle` + `FOR UPDATE SKIP LOCKED` on Neon and Postgres 18 (week 1).

### IMP-X-020 — Migration ownership, ordering and naming across modules
Serves: Database-Design "Evidence-preserving migration criteria", NFR-012
Options: A) One migrations folder (`apps/api/db/migrations/`), generated from all modules' table files; one migration per PR; folder names `<UTC timestamp>_<module>_<slug>` (e.g., `20270115T0930_m4_add_run_approvals`); forward-only (no down migrations; fixes are new migrations); CI applies all migrations to an empty Postgres 18 and runs `drizzle-kit check`. B) Per-module migration folders with separate histories. C) Lead writes all migrations.
Trade-offs: A has one ordered history that every environment applies the same way; per-module histories (B) cannot express cross-module foreign keys safely; C bottlenecks the lead.
Recommendation: **A** (PROPOSED). Rules: a migration touching another module's table needs that owner's approval (CODEOWNERS); no destructive change to evidence tables (runs, artifacts, approvals, deployments, Registry, audit) without an ADR; migrations run as a separate one-shot step (`pnpm db:migrate`, Compose service `migrate` or `api` pre-start), never concurrently from api and worker; on Neon, migrations use the direct endpoint (IMP-X-028).
Cross-module impact: Every schema change.
Scope: NOW (rules 2, 6)
Needs owner decision: No
Status: Proposed
Labels: Neon recommends direct connections "for schema migrations" [https://neon.com/docs/connect/connection-pooling, checked 2026-12-02].

### IMP-X-021 — PostgreSQL schemas per module, and database naming conventions
Serves: FR-M5-080, Data-Ownership authority rules, ENT-001…035
Options: A) One database; one PostgreSQL schema per module (`platform` = M5, `pipeline` = M1, `deploy` = M2, `monitor` = M3, `governance` = M4) plus `pgboss`; cross-schema foreign keys allowed only to the provider's primary key. B) Everything in `public` with table-name prefixes. C) Everything in `public`, no prefixes.
Trade-offs: A makes ownership visible in SQL, allows later `GRANT`-based defence in depth, and avoids name clashes; slightly longer qualified names. B is similar but cannot be permission-scoped. C hides ownership.
Recommendation: **A** (PROPOSED). Conventions: tables plural snake_case (`pipeline_runs`); columns snake_case; FK columns `<entity>_id`; booleans `is_/has_/allow_`; timestamps `<event>_at`; status-like columns stored as `text` with a `CHECK` constraint listing allowed codes (not PostgreSQL `ENUM` types — easier migrations); JSON as `jsonb` only for opaque evidence (receipts, raw logs, policy rules), never for fields others filter on.
Cross-module impact: All tables; IMP-D items name their schema owner.
Scope: NOW (rules 2, 4, 6)
Needs owner decision: No
Status: Proposed
Labels: Correct: `governance.run_approvals.decision text check (decision in ('approved','rejected'))`. Incorrect: `CREATE TYPE approval_status AS ENUM (...)` shared by modules.

### IMP-X-022 — ID format
Serves: Relational-Integrity-Review "Primary keys", FR-M1-047 (run number), FR-M5-033 (unique slug)
Options: A) UUID v7 primary keys (time-ordered), default `uuidv7()` in PostgreSQL 18; plus human numbers where the UI shows them (`run_number` per project, `version` per config/policy). B) `bigint` identity keys. C) Prefixed public string IDs (`run_01H…`) over internal bigint keys. D) UUID v4.
Trade-offs: UUIDv7 is globally unique (safe across tenants and in URLs, no enumeration), index-friendly because time-ordered, and sortable for cursor pagination. bigint is compact but leaks counts and needs a separate public ID. Prefixed IDs aid debugging but add a mapping layer. v4 fragments indexes.
Recommendation: **A** (PROPOSED). Requires PostgreSQL ≥ 18 everywhere (Neon default is 18; Compose uses `postgres:18`); application code may also generate v7 (same format) when it needs the ID before insert. API and URLs expose the UUID (or `runNumber` for runs). Composite natural keys (e.g., membership `(organization_id, user_id)`) may be primary keys where no separate ID is needed.
Cross-module impact: Every FK, URL and job payload.
Scope: NOW (rules 2, 6)
Needs owner decision: No
Status: Proposed
Labels: PostgreSQL 18 release notes: "Add `UUID` version 7 generation function `uuidv7()`" [https://www.postgresql.org/docs/release/18.0/, checked 2026-12-02]; Neon: "Postgres 18 is the default version for new projects" [https://neon.com/docs/postgresql/postgres-version-policy, checked 2026-12-02]. ASSUMPTION: Neon project is created on PG 18 (an existing project on an older major would need upgrading).

### IMP-X-023 — Timestamps and time handling
Serves: FR-M3-044 (UTC last seen), DEC-M3-002, FR-M1-047
Options: A) All timestamps `timestamptz`, stored UTC, set by the database (`now()`) for record times; JSON as ISO 8601 UTC with `Z` and milliseconds; UI shows UTC where S-REQ says UTC, otherwise the browser's local time with UTC in a tooltip. B) `timestamp` without time zone. C) Epoch numbers.
Trade-offs: A avoids time-zone bugs across five agents and laptops; DB-assigned times avoid clock skew between api and worker.
Recommendation: **A** (PROPOSED). Chain time (`block_time`) is stored separately from `indexed_at`. Durations in milliseconds (integer). No `updated_at` on immutable evidence tables.
Cross-module impact: All tables and APIs.
Scope: NOW (rules 2, 6)
Needs owner decision: No
Status: Proposed
Labels: Correct: `"createdAt": "2027-01-15T09:30:12.345Z"`. Incorrect: `"createdAt": "15/01/2027 15:00"`.

### IMP-X-024 — Archive flag versus soft delete
Serves: BR-023, FR-M5-090, FR-M5-091, DEC-M5-003, DEC-M5-013, NFR-012
Options: A) No generic soft-delete column anywhere. Projects get an archive state (`archived_at`, `archived_by`, cleared on restore); evidence tables are never deleted; membership removal deletes the membership row and writes audit (history stays in audit and in actor columns). B) `deleted_at` on every table. C) Archive flag on many tables (runs, watchers…).
Trade-offs: B makes every query filter `deleted_at is null` (easy to forget → data leaks) and conflicts with "runs never deleted". C duplicates state that BR-023 defines at project level (watchers record "Paused" with reason "Project archived" instead).
Recommendation: **A** (PROPOSED). Project deletion semantics stay OPEN (DEC-M5-003); organization deletion "removes its projects, members and GitHub connection" (FR-M5-092) conflicts with retained evidence → OPEN (DEC-M5-014), see IMP-D-004.
Cross-module impact: M1/M3/M2 read "is project archived?" via M5's permission/context service, not a column join.
Scope: NOW (rules 1, 2, 6)
Needs owner decision: No (archive is DECIDED; deletion stays OPEN with its own DEC)
Status: Proposed
Labels: —

### IMP-X-025 — Chain numbers: wei, gas, fees, block numbers in DB, code and JSON
Serves: BR-009, DEC-M2-007, FR-M2-035, FR-M3-012, Relational-Integrity-Review "Data types"
Options: A) DB: wei amounts and fees as `numeric(78,0)`; gas, block numbers, nonces, log/tx indexes as `bigint`; TypeScript: native `bigint`; JSON: **decimal strings** for every value that may exceed 2^53 − 1 (wei, gas, fees, block numbers, nonces) — e.g., `"value": "20000000000000000"`; ETH display formatting only in the UI. B) Floats/JS numbers. C) Hex strings in JSON.
Trade-offs: A is exact and human-readable; JS `number` silently loses precision for wei. Hex is what RPC returns but is harder to read and compare in tests.
Recommendation: **A** (PROPOSED). Zod helpers in `packages/contracts`: `weiString`, `uint64String`. Block numbers as strings in JSON for consistency even though current values fit in a JS number. The 0.02 ETH warning threshold is stored/compared in wei.
Cross-module impact: M1 (balances, wallet), M2 (cost, fees), M3 (blocks, events), M5 (reports).
Scope: NOW (rules 2, 6)
Needs owner decision: No
Status: Proposed
Labels: Correct: `{ "balanceWei": "15000000000000000" }`. Incorrect: `{ "balance": 0.015 }`.

### IMP-X-026 — Chain identifiers: chain IDs, addresses, hashes, bytes
Serves: SYS-001, BR-008, FR-M2-035, BR-013, Data-Dictionary (block hash, tx index)
Options: A) `chain_id` as `bigint` (JSON number — small values 31337, 11155111); addresses stored lowercase `0x`-hex `text` (CHECK length 42), returned to clients in EIP-55 checksum casing; tx/block hashes lowercase `0x`-hex `text` (length 66); bytecode/ABI kept in artifact files, not DB columns. B) Store checksum-cased addresses. C) `bytea` for addresses/hashes.
Trade-offs: Lowercase storage makes equality/unique checks trivial; checksum casing is for display. `bytea` is compact but awkward in SQL debugging and JSON.
Recommendation: **A** (PROPOSED). Network identity in data is `(network, chain_id)` where `network ∈ {local_hardhat, sepolia}`; Local chain resets (DEC-M2-006) mean `(chain_id, tx_hash)` is **not** globally unique — uniqueness keys must include the environment or an attempt ID (Relational-Integrity-Review hazard).
Cross-module impact: M1 environments/wallets, M2 transactions/Registry, M3 events.
Scope: NOW (rules 2, 6)
Needs owner decision: No
Status: Proposed
Labels: Blockchain client library (viem vs ethers) is OPEN in S-CTX and not decided here; checksum helper comes from whichever is chosen.

### IMP-X-027 — Hosted database placement versus the Neon Free compute budget
Serves: DECIDED Neon Free + free resources only; FR-M1-074, FR-M1-075, FR-M3-012 (watcher polling every 2 s through the shared queue), NFR-015, BR-013, Q-09
Facts (verified):
- Neon Free: **100 CU-hours per project per month**; compute "Up to 2 CU"; storage 1 GB per project; scale to zero "Always enabled on Free (suspends after 5 min, cannot be turned off)"; when the 100 CU-hours are used, "Compute is suspended for the rest of the billing period"; 6-hour restore window; up to 100 projects per account.
- Neon idles a compute only "If there are no active queries for 5 minutes"; open idle connections do not keep it awake; suspension drops session state (LISTEN subscriptions, advisory locks).
- pg-boss defaults: worker polling every 2 s per queue; supervise/monitor/queue-cache every 60 s; cron monitor every 30 s (max 45 s); instance heartbeat every 30 s; flow resolution every 5 s.

Estimate (ASSUMPTION-labelled; month = 730 h; compute fixed at 0.25 CU; "awake" = any query in the last 5 min):

| # | Scenario | Awake h/month | CU-h/month | vs 100 CU-h |
|---|---|---|---|---|
| S1 | pg-boss defaults, worker always on (any setup) | 730 | 182.5 | **Exceeded on ~day 17**, DB suspended rest of month |
| S2 | S1 with autoscaling allowed up to 1 CU (avg 0.4 CU, ASSUMPTION) | 730 | 292 | Exceeded on ~day 10 |
| S3 | Tuned "Neon profile" (IMP-X-038: all background timers ≥ 3600 s, no pg-boss cron, API nudges worker), **no active watchers**, team active ~6 h/day | ~180 active + ~45 hourly wake-ups ≈ 225 | ~56 | Fits (≈ 56 %) |
| S4 | S3 + one active Sepolia watcher polling every 2 s via DB (FR-M3-012 as written) | 730 | 182.5 | **Exceeded** |
| S5 | S3 + watcher polls RPC in memory, writes to DB only on new events or a checkpoint every 30 min (needs an RCR on FR-M3-012 wording) | ~180 + ~90 | ~68 | Fits, tight; any busier usage breaks it |
| S6 | Each member's local dev and CI on Compose/Testcontainers Postgres | 0 on Neon | 0 | — |

Options: A) Hosted instance uses the Compose `postgres` (PostgreSQL 18) on the Oracle VPS with nightly off-site backups; Neon Free stays the team's shared development/demo database (one Neon project per purpose, each with its own 100 CU-h). B) Keep the hosted DB on Neon, use the S3 "Neon profile", and accept that monitoring cannot run 24/7 (watchers effectively stop when compute is suspended or budget is gone) — contradicts FR-M3-012/NFR-015 → RCR. C) Keep Neon and restructure M3 polling (S5) via RCR — complex, fragile, still near the limit. D) Neon paid plan — excluded by "free resources only".
Trade-offs: A meets every requirement at zero cost, uses VPS disk (200 GB Always Free block storage) and needs our own backups (IMP-X-056); it reverses the DECIDED "database stays on Neon" for the hosted instance only. B/C keep the decision but break 24/7 monitoring or add risky complexity.
Recommendation: **A** (PROPOSED), raised as an owner decision, not applied silently. Until decided, every component must support both (one `DATABASE_URL`, a `DB_PROFILE=neon|standard` switch for pg-boss intervals). Also: set Neon autoscaling max to 0.25 CU for dev/demo projects; never run a watcher against the shared Neon database for long.
Cross-module impact: M1 (queue), M3 (watcher polling design), hosting (IMP-X-055/056), cost.
Scope: NOW (rules 5, 6)
Needs owner decision: **Yes** — conflicts with a DECIDED constraint and with FR-M3-012; cost/scope.
Status: Open
Labels: [https://neon.com/pricing, checked 2026-12-02]; [https://neon.com/docs/introduction/compute-lifecycle, checked 2026-12-02]; pg-boss 12.40.1 defaults from `dist/attorney.js` (`pollingInterval` 2000 ms; supervise/monitor/queueCache 60 s; cronMonitor 30 s, max 45; flow 5 s), `dist/attorney.js` instanceHeartbeat 30 s [package source, checked 2026-12-02]. Oracle 200 GB block storage [Oracle Always Free page, checked 2026-12-02]. Wake-up overhead and usage hours are ASSUMPTIONS; real usage should be read from the Neon console after week 2.

### IMP-X-028 — Neon connection endpoints, pool sizes and cold-start tolerance
Serves: NFR-008, FR-M1-075, DEC-M1-014
Options: A) Use Neon's **direct** endpoint for everything (api pool max 10, worker pool max 10, pg-boss pool max 5 per process, migrations direct) — total ≤ 40 of 105 available at 0.25 CU. B) Pooled (`-pooler`, PgBouncer transaction mode) for app queries, direct for pg-boss and migrations. C) Pooled for everything.
Trade-offs: The pooler forbids `SET`, `LISTEN/NOTIFY`, SQL-level `PREPARE`, session advisory locks; pg-boss and migrations need session features or long sessions. With only three long-lived processes, direct connections stay far below `max_connections`, so the pooler adds limits without benefit.
Recommendation: **A** (PROPOSED), with env vars `DATABASE_URL` (app) and `DATABASE_URL_DIRECT` (pg-boss/migrations) kept separate so the app can move to the pooler later. Cold-start tolerance: `connectionTimeoutMillis` 10 000; retry connect up to 5 times with exponential backoff (0.5 s → 8 s) at startup and per acquire; `statement_timeout` 30 s for API connections, 5 min for worker; `idle_in_transaction_session_timeout` 60 s (an idle-in-transaction session counts as active and blocks scale to zero); HTTP request timeout 30 s; the API returns `503` problem+json with `Retry-After` if the DB is unreachable after retries.
Cross-module impact: All DB access; health checks (IMP-X-046).
Scope: NOW (rules 4, 6)
Needs owner decision: No
Status: Proposed
Labels: Neon PgBouncer transaction mode, `max_connections` 112 at 0.25 CU (105 usable), unsupported features list, direct for migrations/LISTEN [https://neon.com/docs/connect/connection-pooling, checked 2026-12-02]; "Activation generally takes a few hundred milliseconds"; idle-in-transaction counts as active [https://neon.com/docs/introduction/compute-lifecycle, checked 2026-12-02]. pg-boss `useListenNotify` "will not work through PgBouncer in transaction pooling mode" [pg-boss 12.40.1 `types.d.ts`]. Timeout values are ASSUMPTIONS, tunable.

### IMP-X-029 — Local development, CI and self-host database
Serves: NFR-011, SYS-003, DECIDED "Compose postgres stays for self-hosters"
Options: A) Compose `postgres` service = `postgres:18-alpine` (multi-arch), enabled by default for local dev and self-hosting; tests use Testcontainers with the same image; Neon is used by setting `DATABASE_URL` (team shared/demo). B) Every member develops directly against Neon (branches). C) Mixed per member.
Trade-offs: A costs zero CU-hours, works offline, and gives each member an isolated DB; B shares one 100 CU-h budget across five laptops and makes tests interfere.
Recommendation: **A** (PROPOSED). Seed + migrate commands identical for both. If members want Neon, each uses a separate Neon project (each has its own 100 CU-h; Free allows 100 projects).
Cross-module impact: Setup docs (Phase 4), CI.
Scope: NOW (rules 4, 5)
Needs owner decision: No (consistent with the DECIDED compose service); owner may veto via IMP-X-027.
Status: Proposed
Labels: `postgres:18-alpine` has amd64 and arm64/v8 builds [https://hub.docker.com/_/postgres, tags checked 2026-12-02].

### IMP-X-030 — API URL prefix and versioning (gap G-13)
Serves: G-13 (S-CTX gap, per brief), DEC-M1-016
Options: A) `/api/v1/...` prefix in the path; breaking changes → `/api/v2` for affected routes only; additive changes stay in v1. B) Header/media-type versioning. C) No versioning.
Trade-offs: Path versioning is visible in logs, proxies and the OpenAPI file; header versioning is invisible and easy to forget in AI-generated clients.
Recommendation: **A** (PROPOSED). GitHub webhooks: `POST /api/v1/webhooks/github` (unscoped, signature-authenticated — IMP-S). Health: `/api/v1/health/*`.
Cross-module impact: Every route; Caddy routing.
Scope: NOW (rule 4)
Needs owner decision: No
Status: Proposed
Labels: Correct: `GET /api/v1/projects/{projectId}/runs`. Incorrect: `GET /runs?project=…` without prefix.

### IMP-X-031 — Resource naming, org/project scoping in paths, JSON casing
Serves: NFR-001, FR-M5-037, Security-Architecture "Cross-tenant ID traversal"
Options: A) Plural kebab-case nouns; IDs (not slugs) in API paths; project-scoped resources nested once under `/projects/{projectId}/…`; org-scoped under `/orgs/{orgId}/…`; deeper resources addressed by their own ID under the project (`/projects/{p}/runs/{runId}/stages`), never more than two levels; state-changing actions as sub-resources (`POST …/runs/{runId}/cancel`, `POST …/runs/{runId}/approvals`); JSON fields camelCase; DB snake_case. B) Flat routes (`/runs/{id}`) with scope resolved from the record. C) Slugs in API paths.
Trade-offs: A puts scope in the path so the permission guard can check project membership before loading data, and makes every lookup also verify `record.project_id = path projectId` (blocks ID traversal). B needs a lookup before authorization. Slugs can change.
Recommendation: **A** (PROPOSED). Rule: every repository read in a module takes `projectId` (or `orgId`) as a required argument.
Cross-module impact: All endpoints; IMP-S authorization.
Scope: NOW (rules 3, 4)
Needs owner decision: No
Status: Proposed
Labels: Correct: `POST /api/v1/projects/{projectId}/deployments`. Incorrect: `POST /api/v1/createDeployment`.

### IMP-X-032 — Error format and shared error-code catalogue
Serves: NFR-002, DEC-M1-016, DEC-M5-012, AC-M4.4.F02-02 (rejection without reason fails validation)
Options: A) RFC 9457 Problem Details (`application/problem+json`) with members `type` (URI, e.g., `https://chainops.dev/problems/run-not-approved` — ASSUMPTION domain placeholder), `title`, `status`, `detail`, `instance` (request path), plus extensions `code` (stable machine code), `requestId`, and for validation `errors: [{ path, code, message }]`. Codes are `UPPER_SNAKE` prefixed by owner: `M2_RUN_NOT_APPROVED`, `M5_FORBIDDEN`, `PLATFORM_VALIDATION_FAILED`. Catalogue in `packages/contracts/errors.ts`. B) Custom `{ error: { code, message } }`. C) Nest default.
Trade-offs: RFC 9457 is an IETF standard that obsoletes RFC 7807; clients must ignore unknown extensions, so modules can add fields safely. Custom formats differ per agent.
Recommendation: **A** (PROPOSED). Never put secrets, stack traces or SQL in `detail`. 401 vs 403 vs 404: cross-tenant resources return 404 (do not reveal existence) — final rule in IMP-S.
Cross-module impact: All APIs and the frontend error display contract (IMP-C).
Scope: NOW (rule 4)
Needs owner decision: No
Status: Proposed
Labels: RFC 9457 "Problem Details for HTTP APIs", July 2023, Standards Track, "obsoletes RFC 7807", media type `application/problem+json`, extension members allowed and must be ignored if unknown [https://www.rfc-editor.org/rfc/rfc9457.html, checked 2026-12-02].

### IMP-X-033 — Pagination, filtering and sorting
Serves: FR-M5-082 (audit filters), FR-M3-038 (event export scope), FR-M4-023 (approvals filters)
Options: A) Cursor pagination everywhere: `?limit=` (default 25, max 100) and `?cursor=` (opaque base64 of the last row's sort key + id); response `{ items, nextCursor }`; filters as plain query params (`status=pending_approval&from=…&to=…`); sorting `?sort=-createdAt` (allow-listed fields per endpoint). B) Offset/page numbers. C) Mixed.
Trade-offs: Cursor is stable while new rows arrive (runs, events, audit) and cheap with UUIDv7/time indexes; it cannot jump to "page 7" (acceptable for these screens). Offset is familiar but skips/duplicates rows on live lists.
Recommendation: **A** (PROPOSED). Total counts only where the UI shows them, via a separate count field computed cheaply or omitted.
Cross-module impact: Every list endpoint; shared helper in platform.
Scope: NOW (rule 4)
Needs owner decision: No
Status: Proposed
Labels: Correct: `GET …/runs?limit=25&cursor=eyJ…`. Incorrect: `GET …/runs?page=3&pageSize=1000`.

### IMP-X-034 — Idempotency-Key header semantics
Serves: NFR-008, BR-011, BR-019, FR-M4-029, FR-M2-039, DEC-M2-003, DEC-M2-009
Options: A) Clients send `Idempotency-Key: <uuid>` on POSTs that create work or external effects (manual run, rerun, cancel, approve/reject, deployment request, archive/restore, invitations). Server stores `(actor_id, key)` → request fingerprint (method + path + body hash), status and response for 24 h. Same key + same fingerprint → replay stored response; same key + different body → `422` problem `PLATFORM_IDEMPOTENCY_KEY_REUSED`; in-flight duplicate → `409`. Business uniqueness (one approval per run, one Registry entry per deployment) is still enforced by DB constraints. B) Rely on business constraints only. C) Make the header mandatory on all POSTs.
Trade-offs: A protects against double clicks and retries on flaky networks; it does not replace domain-level dedup (S-REQ: "A unique job key or lease does not atomically cover a blockchain broadcast"). C adds friction where duplicates are harmless.
Recommendation: **A** (PROPOSED); the header is optional for clients but the typed client always sends it on the listed operations. Storage: IMP-D-024.
Cross-module impact: M1, M2, M4, M5 command endpoints.
Scope: NOW (rules 1, 4)
Needs owner decision: No
Status: Proposed
Labels: IETF `draft-ietf-httpapi-idempotency-key-header-09`, WG document, not an RFC, updated 2026-11-21 [https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/, checked 2026-12-02] — we follow its header name and semantics loosely; 24 h retention is ASSUMPTION.

### IMP-X-035 — Rate limiting
Serves: DEC-M5-004 (login brute-force limits), FR-M1-023 (webhook ingress), NFR-001
Options: A) `@nestjs/throttler` with in-memory storage (one api instance): global per-user/IP default limit plus stricter named limits on auth endpoints (values in IMP-S); webhook route exempt from user limits but body-size limited; 429 as problem+json with `Retry-After`. B) Limits in Caddy only. C) None in MVP.
Trade-offs: In-memory counters reset on restart and don't work with several api instances — acceptable for one instance; Redis storage only "later, if needed" (trigger: more than one api replica).
Recommendation: **A** (PROPOSED).
Cross-module impact: All routes; M5 auth.
Scope: NOW (rules 3, 4)
Needs owner decision: No
Status: Proposed
Labels: @nestjs/throttler 6.8.0 [npm, checked 2026-12-02].

### IMP-X-036 — OpenAPI generation and a typed client shared with the frontend
Serves: Integration-Plan (define payloads once), DEC-M5-009
Options: A) Nest controllers + Zod schemas → `@nestjs/swagger` 12 with the zod-openapi converter → `openapi.json` written at build time and committed; `openapi-typescript` generates types and `openapi-fetch` provides the client in `packages/api-client`; CI fails if the committed spec/client is stale. B) ts-rest contracts shared by server and client. C) Hand-written fetch wrappers.
Trade-offs: A works with plain Nest controllers and gives a standard spec for docs/tests. ts-rest couples routing to its own contract style and its core package has not been published since June 2025 (maintenance risk). C drifts.
Recommendation: **A** (PROPOSED). Per-feature endpoint design remains LATER; this item fixes only the toolchain.
Cross-module impact: All UI ↔ API work.
Scope: NOW (rules 4, 5)
Needs owner decision: No
Status: Proposed
Labels: @nestjs/swagger 12.1.3, openapi-typescript 7.13.0, openapi-fetch 0.17.0, zod-openapi 6.0.3, @ts-rest/core 3.52.1 (time.modified 2025-06-02) [npm, checked 2026-12-02].

### IMP-X-037 — pg-boss setup: schema, instances per process, startup and graceful shutdown
Serves: FR-M1-072, FR-M1-073, FR-M1-074, FR-M1-075, FR-M1-076, DEC-M1-001, DEC-M1-014
Options: A) pg-boss 12.40.1 pinned; schema `pgboss`; **one `PgBoss` instance per process** wrapped in M1's `QueueService` (the only class that imports pg-boss). Worker instance: `supervise: true`, `migrate: true`, handlers registered by each module through `QueueService.register(queue, handler, options)`. API instance: producer only (`supervise: false`, `migrate: false`, `schedule: false`, no `work()`). Queues created explicitly at worker startup from a registry in `packages/contracts`. Shutdown: on SIGTERM call `boss.stop({ graceful: true, timeout: 30000 })` after stopping HTTP intake; Compose `stop_grace_period: 45s`; long jobs (runs) use heartbeats so an interrupted job is retried/reconciled. B) Each module creates its own pg-boss instance. C) Custom jobs table (ENT-020) — excluded by DECIDED pg-boss.
Trade-offs: One wrapper keeps polling budget, naming and retries consistent and lets M1 own the queue (DECIDED). Multiple instances multiply polling and connections.
Recommendation: **A** (PROPOSED). pg-boss schema migration runs only in the worker (or the `migrate` step), never in the API.
Cross-module impact: M2/M3/M5 handlers register through M1's service (IMP-C contract).
Scope: NOW (rules 1, 4)
Needs owner decision: No
Status: Proposed
Labels: `DEFAULT_SCHEMA = 'pgboss'`; `StopOptions { close, graceful, timeout }`; `supervise`, `migrate`, `schedule` options [pg-boss 12.40.1 `dist/plans.js`, `dist/types.d.ts`, checked 2026-12-02]. Spike: pg-boss on Neon (cold start during `start()`, `start_retry` warning) and on Postgres 18 — week 1.

### IMP-X-038 — pg-boss polling and maintenance values (deliberate, per DB profile)
Serves: IMP-X-027 budget, FR-M3-012, FR-M1-075
Options: A) Two profiles selected by `DB_PROFILE`:

| Setting (pg-boss 12.40) | Default | `standard` (Compose/self-host) | `neon` (Neon Free) |
|---|---|---|---|
| `pollingIntervalSeconds` (per worker/queue) | 2 | 2 (watcher/deploy queues), 5 (others) | 3600 (backstop) + API→worker "nudge" |
| `useListenNotify` | off | on (direct connection) | off (its 10 s heartbeat keeps compute awake) |
| `superviseIntervalSeconds` | 60 | 60 | 3600 |
| `monitorIntervalSeconds` | 60 | 60 | 3600 |
| `queueCacheIntervalSeconds` | 60 | 60 | 3600 |
| `maintenanceIntervalSeconds` | 86 400 | 86 400 | 86 400 |
| `instanceHeartbeatSeconds` | 30 | 30 | 3600 (max) |
| `flowIntervalSeconds` | 5 | 5 | 3600 (we don't use flows in MVP) |
| `schedule` (cron; monitor ≤ 45 s) | true | true | **false** — periodic work driven by an in-process hourly tick in the worker |
| `bamIntervalSeconds` | 60 | 60 | 3600 |

"Nudge": after the API commits a job it calls the worker's internal-only endpoint `POST http://worker:3002/internal/nudge {queue}`, which calls `boss.notifyWorker(workerId)` so the job runs at once; if the nudge is lost the backstop poll picks it up. B) Defaults everywhere. C) Neon profile everywhere (slow self-hosting).
Trade-offs: The Neon profile makes Neon sleep but adds latency if a nudge is lost (≤ 1 h) and cannot support 2-second watcher polling (see IMP-X-027). Standard profile is responsive and free on local Postgres.
Recommendation: **A** (PROPOSED). Values are ASSUMPTIONS to verify in the week-1 spike (measure Neon "active time" for 24 h with the worker idle).
Cross-module impact: M1 owns; M2/M3/M5 handler latency expectations.
Scope: NOW (rules 5, 6)
Needs owner decision: No (depends on IMP-X-027)
Status: Proposed
Labels: Defaults and min/max from pg-boss 12.40.1 `dist/attorney.js` (polling ≥ 0.5 s, notify polling default 30 s, cronMonitor 1–45 s, instanceHeartbeat 1–3600 s, supervise/monitor/queueCache ≤ 24 h) and `notifyWorker(workerId)` in `dist/index.d.ts`; listener heartbeat `notifyHeartbeatIntervalMs` default 10000 [package source, checked 2026-12-02]. Internal nudge endpoint must not be published by Compose/Caddy (IMP-S).

### IMP-X-039 — Queue naming and job payload convention
Serves: FR-M1-074, Events-and-Jobs.md job table, DEC-M5-009
Options: A) Queue name `<module>.<aggregate>.<action>` in lowercase with dots, e.g. `m1.run.execute`, `m1.container.sweep-orphans`, `m2.deployment.submit`, `m2.deployment.confirm`, `m2.registry.sync`, `m3.watcher.start`, `m3.watcher.poll`, `m3.rules.evaluate`, `m5.notification.deliver`. Payload: IDs only + envelope `{ v: 1, correlationId, actor: { type: 'user'|'system', userId? }, orgId, projectId, ...ids }` — never secrets, never denormalised state; validated by a Zod schema in `packages/contracts/jobs`. Breaking payload change → new version field handled by the consumer, or a new queue. B) Free-form names and payloads per module.
Trade-offs: A lets the job list (IMP-C) and logs be read at a glance and keeps payloads safe to log. Exact queue list is IMP-C.
Recommendation: **A** (PROPOSED).
Cross-module impact: Every producer/consumer pair.
Scope: NOW (rules 1, 4)
Needs owner decision: No
Status: Proposed
Labels: pg-boss validates queue names (`assertQueueName` in 12.40.1) — the spike must confirm dots and hyphens are accepted; fallback separator `_` (ASSUMPTION).

### IMP-X-040 — Retry, backoff, expiry, retention and dead-letter defaults
Serves: FR-M1-075, FR-M2-031, FR-M2-039, BR-019, DEC-M1-002, DEC-M3-005
Options: A) Platform defaults per queue (override per queue with a written reason): `retryLimit` 3, `retryBackoff` true, `retryDelay` 5 s, `retryDelayMax` 300 s; `expireInSeconds` 900 (runs: from DEC-M1-002 limits + margin; long jobs send heartbeats); `deleteAfterSeconds` 7 days (high-frequency queues such as `m3.watcher.poll`: 1 h, to protect Neon's 1 GB storage); every queue has a dead-letter queue `<name>.dead` (no handler; inspected by an admin script and surfaced in logs). Non-retryable errors (validation, permission denied, archived project) fail immediately without retry. Chain-effect jobs (`m2.deployment.submit`) use `retryLimit` 0 at the queue level and do their own reconciliation (BR-019 "never blind-retry"). B) pg-boss defaults (2 retries, no backoff, 15 min expiry, 14-day retention). C) No retries.
Trade-offs: Backoff avoids hammering RPCs; shorter retention keeps the 1 GB Neon storage safe (a 2 s poll queue creates ~43 000 jobs/day per watcher). DLQs make failures visible without a dashboard.
Recommendation: **A** (PROPOSED). The pg-boss dashboard package is not exposed publicly (if used at all, only via SSH tunnel).
Cross-module impact: All handlers; M2 recovery protocol (DEC-M2-003).
Scope: NOW (rules 1, 4, 6)
Needs owner decision: No
Status: Proposed
Labels: pg-boss 12.40.1 queue defaults `expire_seconds` 15 min, `retention_seconds` 14 days, `deletion_seconds` 7 days, `retry_limit` 2, `retry_delay` 0, `retry_backoff` false; `deadLetter`, `retryDelayMax`, `heartbeatSeconds` (≥ 10) options [`dist/plans.js`, `dist/types.d.ts`, checked 2026-12-02]. Numeric values are ASSUMPTIONS pending DEC-M1-002.

### IMP-X-041 — Job-level authorization re-checks
Serves: NFR-002, BR-020, FR-M5-090, Shared-Services ("A background job must not bypass current deployment permission…"), Confirmed-Cross-Module-Invariants (signer trusts persisted approval only)
Options: A) Every handler starts with `ctx = await permissions.forJob(payload)`: reloads the actor's current memberships, checks the action again (unless the actor is `system` with a documented system action), checks the project is not archived (except jobs that implement archive itself), and verifies all payload IDs belong to `payload.projectId`. Payload flags such as `approved: true` are never trusted. B) Trust the API's check at enqueue time. C) Re-check only for M2.
Trade-offs: A costs one or two queries per job but prevents stale permissions (e.g., a removed member's queued deployment). B violates S-REQ.
Recommendation: **A** (PROPOSED). System actor rules (who may act as `system`, e.g. automatic Local approval FR-M4-048) are IMP-S.
Cross-module impact: All job handlers; M5 permission service needs a job-context method.
Scope: NOW (rules 1, 3)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-X-042 — Transactional outbox for audit, notifications and cross-module events
Serves: DEC-M5-009, DEC-M5-011, BR-011, FR-M2-040, FR-M5-016, FR-M5-069, Integration-Architecture "Event flow and atomicity", Database-Design transaction boundaries
Options: A) **pg-boss as the outbox**: the business change and `boss.send(queue, payload, { db: fromDrizzle(tx, sql) })` (or `boss.publish(event, …, { db })` for fan-out) run in the same database transaction; audit rows are inserted by `AuditService.record(tx, event)` inside the same transaction (no queue). Consumers deduplicate by business keys or `singletonKey` (e.g., `registry:<deploymentId>`). B) Separate `outbox` table + relay job that copies rows into pg-boss. C) Send after commit (best effort).
Trade-offs: A needs no extra table or relay and is atomic because pg-boss jobs are rows in the same database; it ties producers to M1's queue wrapper (already decided). B is the textbook pattern but duplicates what pg-boss already gives. C loses notifications on crashes (contradicts S-REQ's durability proposal).
Recommendation: **A** (PROPOSED). Rule: a module that changes state and must notify/audit does it in **one** transaction: domain rows + `AuditService.record(tx, …)` + `QueueService.send(tx, …)`. If audit insert fails, the business change fails (audit is mandatory evidence; final coupling rule is DEC-M5-011 → IMP-S/IMP-C).
Cross-module impact: All producers of audit/notification/domain events (IMP-C catalogue).
Scope: NOW (rules 1, 2)
Needs owner decision: No
Status: Proposed
Labels: README "Create jobs in an existing db transaction, including adapters for popular ORMs such as Drizzle, Knex, Kysely, Prisma"; `send(name, data, options: SendOptions)` and `publish(event, data, options: SendOptions)` where `SendOptions` includes `ConnectionOptions { db }`; `fromDrizzle(tx, sql)` example `boss.send('my-queue', data, { db: fromDrizzle(tx, sql) })` [pg-boss 12.40.1 README, `dist/index.d.ts`, `dist/adapters/drizzle.d.ts`, checked 2026-12-02]. Spike: verify rollback removes the job.

### IMP-X-043 — Correlation IDs end to end
Serves: NFR-018, Integration-Architecture "Context that must survive every handoff"
Options: A) Accept `X-Request-Id` from Caddy or generate a UUIDv7; keep it in request context (Nest 12 / AsyncLocalStorage via `nestjs-cls`); write it in every log line, in problem+json `requestId`, in every job envelope `correlationId`, in audit `details.correlationId`, and as a label on run containers; job handlers restore it into their context; child jobs inherit it. B) Logs only.
Trade-offs: A lets one ID follow push → run → scan → approval → deploy → Registry → watcher → alert → notification; small cost.
Recommendation: **A** (PROPOSED).
Cross-module impact: Logging, jobs, audit, runner.
Scope: NOW (rule 4)
Needs owner decision: No
Status: Proposed
Labels: nestjs-cls 7.1.0 [npm, checked 2026-12-02].

### IMP-X-044 — Configuration: env var naming, validation, local vs hosted differences
Serves: NFR-011, Deployment-Models "`.env` holds the database password, wallet-key encryption key and GitHub App details", FR-M1-005
Options: A) Env var names `UPPER_SNAKE` grouped by prefix: `APP_` (public URL, mode), `DATABASE_`, `QUEUE_`/`DB_PROFILE`, `GITHUB_APP_`, `CRYPTO_` (master secret), `CHAIN_` (Local RPC `http://hardhat-node:8545`, Sepolia RPC reference), `RUNNER_` (image, limits), `SMTP_`/`MAIL_` (reset email), `LOG_`, `STORAGE_` (artifact paths). One Zod schema per app validated at startup (`@nestjs/config` accepts Standard Schema); invalid/missing → process exits with a list of bad keys (values never printed). `.env.example` with placeholders like `<GITHUB_APP_PRIVATE_KEY>`; `.env` git-ignored. B) Free-form per module.
Trade-offs: A fails fast and documents everything in one place; the full list is Phase 4.
Recommendation: **A** (PROPOSED). Local vs hosted differences (categories only): public base URL and TLS; webhook delivery (smee/ngrok locally vs domain); database URL/profile; GitHub App (per install via manifest flow); master encryption secret (per install); runner hardening level (IMP-S); log level; email transport; artifact storage path/backup.
Cross-module impact: Every module reads config only through typed config services (no `process.env` outside `platform/config`).
Scope: NOW (rules 3, 4)
Needs owner decision: No
Status: Proposed
Labels: @nestjs/config 12.1.1 Standard Schema support [https://docs.nestjs.com/migration-guide, checked 2026-12-02]. Correct: `config.get('DATABASE_URL')` via typed service. Incorrect: `process.env.DB_URL` inside a module.

### IMP-X-045 — Structured logging and secret masking
Serves: NFR-006, NFR-010, DEC-M5-011, Security-Architecture "XSS or secret leakage in source/logs"
Options: A) pino via `nestjs-pino`; JSON lines to stdout; fields `time, level, msg, service (api|worker|web), module (m1…m5|platform), requestId/correlationId, jobId, queue, orgId, projectId, actorId, durationMs, err{type,message,stack}`; `redact` paths for `authorization`, `cookie`, `set-cookie`, `*.password`, `*.privateKey`, `*.rpcUrl`, `*.secret`, `*.token`; no request/response bodies at info level; a shared `maskSecrets()` used by pino and by run-log capture. B) Nest default logger. C) Winston.
Trade-offs: pino is fast and has built-in redaction; Docker collects stdout; no log server needed. Run logs (untrusted container output) are separate files with their own masking (IMP-S).
Recommendation: **A** (PROPOSED). Levels: `info` default hosted, `debug` local.
Cross-module impact: All modules log through the injected logger only.
Scope: NOW (rules 3, 4)
Needs owner decision: No
Status: Proposed
Labels: nestjs-pino 5.3.2 (peer `@nestjs/common ^11.0.8 || ^12.0.2`), pino 10.4.0 [npm, checked 2026-12-02].

### IMP-X-046 — Health, readiness and basic metrics without keeping Neon awake
Serves: Deployment-Models "health-check worker, queue, DB and RPC", IMP-X-027
Options: A) `GET /api/v1/health/live` — process only, never touches the DB (used by Docker healthchecks and any external uptime monitor). `GET /api/v1/health/ready` — returns cached DB/queue status; performs a real DB ping at most once per 10 minutes and only when called (so periodic callers can't keep Neon awake). Worker: liveness via a heartbeat file checked by the Docker healthcheck (no DB). Metrics: no Prometheus endpoint in MVP; structured logs carry counters (`job.completed`, `job.failed`, durations); pg-boss `getQueueStats` is not persisted (`persistQueueStats: false`). B) Terminus health checks hitting DB every call. C) Full Prometheus + Grafana.
Trade-offs: A keeps the Neon budget safe; readiness is slightly stale. C is "later, if needed" (trigger: more than one host or real users with SLAs).
Recommendation: **A** (PROPOSED).
Cross-module impact: Compose healthchecks, Caddy, ops.
Scope: NOW (rules 4, 6)
Needs owner decision: No
Status: Proposed
Labels: pg-boss `persistQueueStats` default false [12.40.1 `types.d.ts`]; @nestjs/terminus 12.2.0, prom-client 15.1.3 available if needed [npm, checked 2026-12-02].

### IMP-X-047 — Test tools (unit, integration, E2E, chain)
Serves: Test-Strategy.md, Integration-Plan checkpoints 1–6, NFR-008, NFR-014, NFR-015
Options: A) Vitest 5 for unit and integration (Nest 12's default for ESM; SWC/esbuild transform with decorator metadata); Testcontainers 12 (`postgres:18-alpine`) for integration tests that need real SQL, locks and pg-boss; `supertest` for HTTP; Playwright for E2E against the Compose stack; Hardhat node container (`hardhat-node`) for chain tests (deploy, receipts, confirmations, reset); contract tests per IMP-C interface with stand-ins. B) Jest 30 instead of Vitest. C) Mocks instead of real Postgres.
Trade-offs: Vitest is faster and ESM-native; Jest needs extra ESM setup with Nest 12. Real Postgres is required to test `SKIP LOCKED`, constraints and transactional enqueue — mocks would hide exactly the risky parts.
Recommendation: **A** (PROPOSED). Spike: Vitest + Nest 12 decorators (SWC plugin) in week 1.
Cross-module impact: All modules' tests; CI.
Scope: NOW (rules 4, 5)
Needs owner decision: No
Status: Proposed
Labels: vitest 5.1.2, jest 30.5.2, @playwright/test 1.65.2, testcontainers / @testcontainers/postgresql 12.2.2, hardhat 3.24.0 [npm, checked 2026-12-02]; "Vitest is now the primary default for ESM workflows" [https://docs.nestjs.com/migration-guide].

### IMP-X-048 — Seed data and test fixtures
Serves: Integration-Plan (shared correlation fixture), M2 traceability example (ChainVault run #128, Escrow v1.4)
Options: A) One canonical fixture set in `packages/contracts/fixtures` (IDs as fixed UUIDv7 constants): org "ChainOps Team" (Owner, Admin, Member users), project "ChainVault" (PM + two Developers, one on the run-approver list), repository, config v1, run #128 on commit `a3f9c2e…` (placeholder SHA), Escrow artifact (Deployable) + a mock (Test only), Local Hardhat and Sepolia environments, policy v1, approval, deployment, Registry "Escrow v1.4", watcher, event, rule, alert, notification. Each module contributes a seeder for its own tables, run in dependency order (M5 → M1 → M4 → M2 → M3). Dev seed command `pnpm db:seed`. B) Each module invents its own data.
Trade-offs: A gives all five agents the same IDs and names for cross-module tests and demos.
Recommendation: **A** (PROPOSED). No real keys/RPC URLs: Sepolia uses placeholders; Local uses Hardhat's well-known account #0 (public test account, never a real key — handled by M1 config, not written in fixtures).
Cross-module impact: All integration tests and demo.
Scope: NOW (rules 1, 5)
Needs owner decision: No
Status: Proposed
Labels: Example values are S-REQ illustrative values (§1 p1), not real records.

### IMP-X-049 — Acceptance criteria → tests, and coverage expectations
Serves: Coverage-Matrix.csv (380 test records), Test-Strategy "Tests added in the December 2026 reconciliation"
Options: A) Test names start with the requirement/AC ID (`it('[AC-M4.4.F02-02] reject without reason fails validation', …)`); a script extracts IDs from test files to update Coverage.md; each PR touching a feature adds or updates tests for its ACs; coverage: report-only in sprint 1–2, then gate at 70 % lines for `domain/` folders (pure rules), no gate for UI. B) Separate traceability spreadsheet. C) Global 80 % gate from day one.
Trade-offs: A keeps traceability in code where AI agents see it; a global gate early encourages useless tests.
Recommendation: **A** (PROPOSED). Coverage percentage is ASSUMPTION for owner review at the sprint-2 retro.
Cross-module impact: All modules; Phase 5 Coverage.md.
Scope: NOW (rule 4)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-X-050 — CI on GitHub Actions and required checks
Serves: Git workflow (DECIDED: required checks on dev and main), NFR-011
Options: A) Workflow on every PR to `dev`/`main`: `install` (frozen lockfile) → parallel `lint`, `typecheck`, `test-unit`, `test-integration` (Testcontainers), `migrations-check` (apply to empty PG 18 + `drizzle-kit check`), `openapi-drift`, `pr-title`, `build`; on merge to `dev`/`main`: build and push multi-arch images (IMP-X-052). Required checks for branch protection: `lint`, `typecheck`, `test-unit`, `test-integration`, `migrations-check`, `pr-title`, `build`. E2E (Playwright on Compose) nightly and before `dev → main`. B) Minimal lint+test only. C) Self-hosted runner on the VPS.
Trade-offs: A gives agents fast, specific feedback; integration tests take minutes. C exposes the VPS to PR code.
Recommendation: **A** (PROPOSED).
Cross-module impact: Every PR.
Scope: NOW (rules 4, 5)
Needs owner decision: No
Status: Proposed
Labels: ASSUMPTION: repository is public (free Actions minutes and free arm64 runners); if private, minutes are limited — Gate 1 question.

### IMP-X-051 — Branch protection settings (detail of the DECIDED workflow)
Serves: Git workflow (DECIDED), IMP-X-007
Options: A) `dev` and `main`: require PR, 1 approval, require review from Code Owners, dismiss stale approvals on new commits, required checks (IMP-X-050), require branch up to date, squash merge only, no force push, no deletion; `main` additionally restricts who can merge (lead/owner). B) DECIDED minimum only.
Trade-offs: Code-owner review enforces "both owners review cross-module changes" mechanically.
Recommendation: **A** (PROPOSED).
Cross-module impact: All merges.
Scope: NOW (rule 4)
Needs owner decision: No
Status: Proposed
Labels: GitHub setup checklist is IMP-A.

### IMP-X-052 — Image registry, multi-arch builds and the unknown VPS CPU architecture
Serves: SYS-003, NFR-011, FR-M1-032 (runner preinstalled Node/Hardhat/Slither)
Facts (verified): Oracle Always Free offers AMD `VM.Standard.E2.1.Micro` (1/8 OCPU, 1 GB) and Ampere A1 Arm (2 OCPU, 12 GB equivalent). arm64 availability: `node` official images (arm64 v8), `postgres:18-alpine` (arm64/v8), `caddy:2-alpine` (arm64 v8); Slither `slither-analyzer` 0.11.6 is a pure-Python wheel (`py3-none-any`, Python ≥ 3.10); `trailofbits/eth-security-toolbox` nightly images are amd64+arm64; Solidity 0.8.31+ ships "official Linux binaries for the ARM architecture"; Hardhat 3.24 detects linux-arm64 and downloads native solc (official ≥ 0.8.31, Nomic Foundation mirror for 0.5.0–0.8.30); Hardhat 2.30 picks the linux-amd64 build, detects it does not run, and falls back to solcjs (WASM, slower); Hardhat's native EDR package has `linux-arm64-gnu`/`musl` builds.
Options: A) Build every image (web, api/worker, runner) for `linux/amd64` and `linux/arm64` with Docker Buildx; publish to GitHub Container Registry (GHCR); build arm64 natively on GitHub's arm64 runners (no QEMU emulation). Runner image pre-caches common solc versions per arch to avoid run-time downloads (detail IMP-S). B) Wait for `uname -m`, build one arch. C) amd64 only.
Trade-offs: A costs roughly double CI build time but removes the unknown; B blocks; C fails on Ampere.
Recommendation: **A** (PROPOSED). The AMD micro shape (1 GB RAM) cannot run web+api+worker+hardhat-node+run containers → if the VPS is AMD micro, hosting must be re-planned (Gate 1 question). Spike: build and run the runner image on arm64 compiling a Hardhat 2 and a Hardhat 3 sample (week 1).
Cross-module impact: M1 runner, all services.
Scope: NOW (rules 3, 5)
Needs owner decision: No (owner should still run `uname -m` and report)
Status: Proposed
Labels: [Oracle Always Free page https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm, checked 2026-12-02]; [https://hub.docker.com/_/node, `24-bookworm-slim` amd64+arm64 v8; https://hub.docker.com/_/postgres; https://hub.docker.com/_/caddy; https://hub.docker.com/r/trailofbits/eth-security-toolbox — tags checked 2026-12-02]; [https://pypi.org/project/slither-analyzer/, 0.11.6, released 2026-07-28, AGPL-3.0]; [https://www.soliditylang.org/blog/2025/12/03/solidity-0.8.31-release-announcement/]; Hardhat 3.24.0 `src/internal/builtin-plugins/solidity/build-system/compiler/downloader.ts` and `solc-info.ts` (`FIRST_OFFICIAL_ARM64_SOLC_VERSION = 0.8.31`, mirror from 0.5.0), Hardhat 2.30.0 `builtin-tasks/compile.js` ("Native solc binary doesn't work, using solcjs instead"); `@nomicfoundation/edr` 0.27.0 optional deps include `edr-linux-arm64-gnu` [npm package sources, checked 2026-12-02]. GitHub arm64 hosted runners GA for public repos (changelog 2025-08-07) and standard arm64 runners in private repos (changelog 2026-01-29) [https://github.blog/changelog/2025-08-07-arm64-hosted-runners-for-public-repositories-are-now-generally-available/, title seen in search, not fully read].

### IMP-X-053 — Compose files for development and hosting
Serves: SYS-003, NFR-011, FR-M1-005 (smee/ngrok locally)
Options: A) `compose.yaml` (base: web, api, worker, postgres, hardhat-node, one-shot `migrate`), `compose.dev.yaml` (bind mounts + hot reload, smee client, exposed ports on 127.0.0.1 only), `compose.hosted.yaml` (published images by digest, Caddy, restart policies, no source mounts, Docker-socket proxy from IMP-S, `postgres` only if IMP-X-027 chooses VPS DB). Profiles: `localdb` (postgres), `tunnel` (smee). B) One compose file with env switches. C) Separate stacks per member.
Trade-offs: A keeps dev ergonomics without leaking dev settings into hosting.
Recommendation: **A** (PROPOSED). `hardhat-node` reachable only inside the Compose network at `http://hardhat-node:8545` (Confirmed invariant); not published publicly.
Cross-module impact: All members' local setup.
Scope: NOW (rules 4, 5)
Needs owner decision: No
Status: Proposed
Labels: Exact files are Phase 4.

### IMP-X-054 — Oracle Always Free idle-instance reclaim: does it affect ChainOps?
Serves: DECIDED hosting on Oracle VPS; NFR-015 (continuous monitoring)
Facts (verified): Oracle "will deem virtual machine and bare metal compute instances as idle if, during a 7-day period": CPU p95 < 20 %, network < 20 %, and memory < 20 % (A1 only).
Assessment: A quiet ChainOps host (web+api+worker+hardhat-node ≈ 1–2 GB of 12 GB, mostly idle CPU between runs) would likely meet all three for a week → **reclaim risk is real**, especially during exam weeks/holidays.
Options: A) Upgrade the tenancy to Pay-As-You-Go (Always Free resources stay free; set a $1 budget alert) — the page does not say whether reclaim applies to paid tenancies (ASSUMPTION: it targets Always Free tenancies). B) Right-size the A1 instance so normal memory use exceeds 20 % (e.g., 1 OCPU / 6 GB) and keep regular CI/demo activity. C) Artificial load to defeat the check (rejected: wastes resources, against the spirit of the free tier). D) Accept the risk; keep infrastructure-as-code + backups to recreate quickly.
Trade-offs: A needs a payment card and cost discipline; B reduces headroom for run containers; D risks demo-day outages.
Recommendation: **A + D** if the owner accepts a card on file; otherwise **B + D** (PROPOSED).
Cross-module impact: Hosting availability for demos.
Scope: NOW (rule 6)
Needs owner decision: **Yes** (cost/account)
Status: Open
Labels: [https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm, checked 2026-12-02]. Memory estimate is ASSUMPTION.

### IMP-X-055 — Reverse proxy, TLS and domain on the VPS
Serves: Deployment-Models (TLS termination undecided), IMP-X-017, FR-M1-005 (webhook URL per install)
Options: A) Caddy 2: automatic HTTPS (Let's Encrypt/ZeroSSL issuance and renewal, HTTP→HTTPS redirect); routes `/api/*` → `api:3001`, everything else → `web:3000`; HSTS and security headers; request-body limit on `/api/v1/webhooks/github`; access logs JSON. B) nginx + certbot. C) Cloudflare Tunnel.
Trade-offs: Caddy needs almost no config and renews automatically; nginx+certbot needs cron and more config; tunnels add a third party.
Recommendation: **A** (PROPOSED). Requirements: a domain (or free subdomain) with an A/AAAA record to the VPS; ports 80/443 open in the OCI security list; Caddy data volume persisted. Only Caddy publishes ports; Postgres, worker and hardhat-node are never published.
Cross-module impact: GitHub App manifest callback/webhook URLs (M1), cookie Secure flag (IMP-S).
Scope: NOW (rules 3, 5)
Needs owner decision: No (owner supplies the domain — Gate 1 question)
Status: Proposed
Labels: Caddy automatic HTTPS requirements [https://caddyserver.com/docs/automatic-https, checked 2026-12-02]; `caddy:2-alpine` multi-arch [Docker Hub, checked 2026-12-02].

### IMP-X-056 — Backups and restore (database, artifacts/logs, encryption key)
Serves: Deployment-Models "define backup/restore and encryption-key recovery together", Security-Architecture "Encryption master-key loss", NFR-012
Options: A) Database: nightly `pg_dump` (custom format, encrypted with age/GPG) uploaded to OCI Object Storage (Always Free 20 GB), keep 14 daily + 8 weekly; Neon's own 6-hour restore window is a bonus, not the backup. Artifacts/logs: nightly incremental sync of the storage volume to the same bucket. Master encryption secret: stored separately (owner's password manager + sealed offline copy), never in the same bucket as the dumps. Quarterly restore drill into a scratch Compose stack. B) Rely on Neon history + VPS boot-volume backups (5 free volume backups). C) No backups.
Trade-offs: A protects evidence (runs, approvals, Registry, audit) and is free; B's 6-hour Neon window is too short for "evidence retained" and volume backups are coarse.
Recommendation: **A** (PROPOSED).
Cross-module impact: All persisted evidence; IMP-S key hierarchy.
Scope: NOW (rules 3, 6)
Needs owner decision: No (owner holds the key copy)
Status: Proposed
Labels: Neon Free "6 hours (1 GB limit)" restore, 1 manual snapshot [https://neon.com/pricing]; OCI Always Free Object Storage 20 GB, 50 000 API requests/month; 5 volume backups [Oracle Always Free page] — checked 2026-12-02. Retention counts are ASSUMPTIONS.

### IMP-X-057 — Artifact and log storage backend, and retention
Serves: FR-M1-053, FR-M1-054, NFR-007, DEC-M1-002, DEC-M1-013, ENT-016
Options: A) `ArtifactStore` interface (M1-owned) with a filesystem adapter on a Docker volume: content-addressed paths `artifacts/<projectId>/<runId>/<sha256>.json`, written to a temp file then atomically renamed, SHA-256 computed on the final bytes, read-only after publish; logs `logs/<projectId>/<runId>/<stage>.log`. S3-compatible adapter LATER (OCI Object Storage 20 GB free, or Neon Object Storage 5 GB per project). Retention: keep everything during the project year; alert at 70 % disk. B) Object storage from day one. C) Store artifact JSON in PostgreSQL (`jsonb`/`bytea`).
Trade-offs: A is simplest and fast on the VPS; needs backup (IMP-X-056). B adds credentials and latency, and Neon Object Storage is new (blog calls it beta; "a subset of the S3 API"). C would blow Neon's 1 GB storage quickly.
Recommendation: **A** (PROPOSED). M2 re-reads bytes through `ArtifactStore.readVerified(artifactId)` which recomputes SHA-256 (NFR-007).
Cross-module impact: M1 (writer), M2 (deploy recheck), M3 (ABI), M4 (review), M5 (report).
Scope: NOW (rules 1, 6)
Needs owner decision: **Yes** — storage backend and retention are OPEN in S-CTX/DEC-M1-002/013.
Status: Proposed
Labels: Neon Object Storage: Free "5 GB of object storage per project", "Neon implements a subset of the S3 API", four regions [https://neon.com/docs/storage/overview, checked 2026-12-02]. Disk threshold is ASSUMPTION.

### IMP-X-058 — Open-source licence (DEC-SYS-001)
Serves: DEC-SYS-001
Options: A) MIT — short permissive; no explicit patent grant. B) Apache-2.0 — permissive with "an express grant of patent rights" from contributors; requires stating changes. C) AGPL-3.0 — strongest copyleft; "Network use is distribution": anyone offering a modified ChainOps as a network service must publish their source; same licence for larger works.
Trade-offs: The team runs a public hosted instance. AGPL stops someone from taking ChainOps, modifying it and running it as a closed SaaS, but it discourages company/university reuse and every contributor must accept copyleft. Apache-2.0 maximises reuse (portfolio value, employers) and adds patent protection that MIT lacks. Our dependencies are compatible either way; Slither is AGPL-3.0 but we run it as a separate program inside a container, not linked into ChainOps (ASSUMPTION — not legal advice; mention in NOTICE/README).
Recommendation: **B, Apache-2.0** (PROPOSED), with `LICENSE` and `NOTICE` in the first commit; choose AGPL-3.0 only if protecting the hosted service from closed forks matters more to the team than reuse.
Cross-module impact: First commit; third-party notices.
Scope: NOW (rule 6)
Needs owner decision: **Yes** (DEC-SYS-001 names all five owners)
Status: Proposed
Labels: Licence summaries [https://choosealicense.com/licenses/, checked 2026-12-02]; Slither licence AGPL-3.0 [https://pypi.org/project/slither-analyzer/, checked 2026-12-02]; pg-boss is MIT [README].

---

## Items — Shared core data (IMP-D)

Field lists below are at the §2.2 level ("key fields in words"). Full field specs, ERD and SQL are Phase 3. Schema names follow IMP-X-021 (`platform`=M5, `pipeline`=M1, `deploy`=M2, `monitor`=M3, `governance`=M4).

### IMP-D-001 — Shared enums and state names: one catalogue with exact S-REQ names
Serves: FR-M1-044, FR-M2-034, FR-M3-009, FR-M3-042, FR-M4-023, FR-M4-028, BR-018, BR-022, DEC-M2-001, DEC-M2-013, DEC-M4-003, DEC-M4-011, DEC-M1-003, DEC-M5-006
Options: A) `packages/contracts/enums.ts` holds every shared enum as a stable lowercase code (stored in DB and JSON) mapped 1:1 to the exact S-REQ display name; each enum names its owning module; separate enums per dimension even when names repeat. B) Store display names directly. C) Each module defines its own.
Trade-offs: Codes survive wording changes (Figma DS items) without migrations; display names stay exact in the UI.
Recommendation: **A** (PROPOSED). Catalogue (S-REQ names; codes PROPOSED):
- Org role (M5): Owner `owner`, Admin `admin`, Member `member`. Project role (M5): PM `pm`, Developer `developer`.
- Run execution status (M1): Queued `queued`, Running `running` — **only these two confirmed**; terminal execution values OPEN (D-STATE-001).
- Run outcome (M1): Passed, Policy blocked, Compile failed, Test failed, Cancelled, Execution error (FR-M1-044). Separate dependency-install outcome OPEN (DEC-M1-003).
- Stage name (M1): Checkout, Build, Test, Slither, Policy, Cleanup; stage status enum OPEN (ENT-015).
- Policy decision (M4): Allowed, Review required, Blocked.
- Approval state (M4): Pending Approval, Approved, Rejected; plus "Approved automatically (Local only)" — **names OPEN (DEC-M4-011)**. Approval source: human / system (PROPOSED, ENT-025).
- Scan status (M4): values not enumerated in S-REQ (failure = Execution error, never clean) → OPEN.
- Finding presence (M4): New, Still present, Fixed; Acknowledged is a separate flag — overlap OPEN (DEC-M4-003).
- Artifact kind (M1): Deployable, Test only.
- Network (M1): Local Hardhat, Sepolia.
- Deployment status (M2): list statuses Pending, Confirmed, Failed (FR-M2-034); detail stages Submitted, Confirming; internal Unknown / Reconciliation Needed. **Conflict:** §6.3 "Submitted" vs "Pending (submitted)" (DEC-M2-001); D-STATE-003 also says "Failed: reverted".
- Registry: **two dimensions** — lifecycle Active, Superseded, Local network reset (ENT-028 lists `active / superseded / reset`) and sync Sync Pending, Registered, Sync Failed (M2 agreed decision). Flag: two names for reset.
- Watcher state (M3): Starting, Active, Lagging, Paused, Disconnected, Error; "Healthy" is only an aggregate. **Stale text:** M2 Data-Contracts "Agreed lifecycle" bullet still says "Watcher: Starting, Active, Failed" — superseded by RC-12; M2 summary mapping OPEN (DEC-M2-013).
- Watcher failure status (M3): Error, Retrying, Recovered — a different enum from watcher state "Error".
- Alert status (M3): Open, Acknowledged, Resolved ("Reopened" is a transition back to Open, not a state). Alert severity: Critical, Warning, Info. Rule type: Event, Transaction.
- Webhook delivery result (M1), invitation status (M5, DEC-M5-006), GitHub installation/repository status (M1): **not enumerated in S-REQ** → OPEN.
Cross-module impact: Every module and the UI.
Scope: NOW (rule 2)
Needs owner decision: No for the mechanism; the listed OPEN names go to module owners (DEC-M2-001, DEC-M4-011, DEC-M2-013).
Status: Proposed
Labels: Full table → `03-Shared-Data/Shared-Enums-and-States.md` (Phase 3).

### IMP-D-002 — Common conventions for shared tables (tenant scope, actors, immutability)
Serves: NFR-001, NFR-012, Relational-Integrity-Review "Primary keys, references and tenant isolation"
Options: A) Every project-scoped table carries `project_id` (and org-scoped tables `organization_id`) even when derivable, with composite FKs `(project_id, id)` for same-project references where feasible (e.g., deployment's run and artifact must share the deployment's project). Actor columns: `<verb>_by_user_id` (nullable) + `<verb>_by_actor_type` (`user|system|github`) where a system can act. Immutable evidence tables (runs after outcome, artifacts, approvals, policy results, deployment attempts' constructor args, Registry history, audit) get no `updated_at` and no update path in their repository. B) Derive scope through joins only. C) Row-level security now.
Trade-offs: A makes tenant checks one equality per query and lets the DB reject cross-project links; adds some redundant columns. RLS is "later, if needed" defence in depth (trigger: a second app reads the DB).
Recommendation: **A** (PROPOSED).
Cross-module impact: All shared tables below.
Scope: NOW (rules 2, 3)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-003 — users, credentials/sessions, password_reset_tokens
Owner: M5 (`platform`). Readers: all modules via M5 user/actor context (never the table).
Purpose: identity; password hash; sessions per the auth ADR (DEC-M5-004); one-time reset tokens.
Key fields: users — id, full name, email (unique; normalisation rule OPEN: lowercase + trim PROPOSED), password hash, terms accepted at, created at. sessions (if server-side sessions are chosen, IMP-S) — id, user id, token hash, created/expires/revoked at, IP/user agent. reset tokens — id (PROPOSED; S-REQ lists none), user id, token hash, expires at, used at.
Serves: FR-M5-002, FR-M5-023…029, ENT-001, ENT-002, DEC-M5-004, DEC-M5-005
Options: A) As above; other modules store `user_id` FKs to `platform.users` for actor attribution. B) Other modules copy user names/emails.
Trade-offs: A keeps one source of truth; display names are fetched in batch from M5.
Recommendation: **A** (PROPOSED). Account deletion is unspecified → no hard delete of users in MVP (FKs from evidence tables must remain valid; FR-M5-093 "their past runs, approvals and audit records are kept").
Cross-module impact: Actor FKs in M1 (triggered_by), M2 (requested_by), M3 (author), M4 (reviewer, created_by).
Scope: NOW (rules 2, 3)
Needs owner decision: No
Status: Proposed
Labels: Session vs JWT is IMP-S.

### IMP-D-004 — organizations and organization_members
Owner: M5. Readers: M1 (GitHub installation per org), all via permission service.
Key fields: organizations — id, name, slug (unique), team size, owner user id, created at. members — (organization id, user id) PK, role (`owner|admin|member`), joined at.
Serves: FR-M5-006, FR-M5-033…038, FR-M5-051, FR-M5-092, FR-M5-093, BR-024, ENT-003, ENT-004, DEC-M5-014
Options: A) Keep both `organizations.owner_id` and the `owner` role row, kept consistent in one transaction with a partial unique index "one owner row per organization" (BR-024). B) Owner only as role row (drop `owner_id`). C) Owner only as `owner_id`.
Trade-offs: B removes duplication (S-REQ lists `owner_id` as a logical field; it could be derived). A matches the §11 list literally.
Recommendation: **B** (PROPOSED: derive owner from the single `owner` membership row; expose `ownerId` in the API). Organization deletion "removes its projects, members and GitHub connection" (FR-M5-092) vs retained evidence (NFR-012) → **OPEN (DEC-M5-014)**: propose org-level tombstone like project archive.
Cross-module impact: M1 installations FK; every permission check.
Scope: NOW (rule 2)
Needs owner decision: No (deletion cascade is OPEN under DEC-M5-014, owner later)
Status: Proposed
Labels: —

### IMP-D-005 — invitations
Owner: M5. Readers: M5 only (but references org and project).
Key fields: id, organization id, project id (nullable: org-level vs project invite — OPEN), email, role, status (values OPEN, DEC-M5-006), token hash, invited by, expires at, accepted at.
Serves: FR-M5-062, FR-M5-063, ENT-007, DEC-M5-006
Options: A) One table for org and project invitations with a CHECK that role matches scope. B) Two tables.
Trade-offs: A matches §11 (`project_id` on invitation).
Recommendation: **A** (PROPOSED). Shared only because it FK-references `projects`; otherwise M5-private.
Cross-module impact: Minimal.
Scope: NOW (rule 2) — fields LATER (M5 backlog)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-006 — projects (self-approval flag, archive state, approval-count meaning)
Owner: M5. Readers/writers: M1, M2, M3, M4 read via M5 project context; only M5 writes; M4's PM-only toggles are performed through M5's API or a M5 contract (IMP-C).
Key fields: id, organization id, name, description, framework (Hardhat), `allow_self_approval` (bool, default false, PM-only, DEC-M4-009), `required_approvals` (MVP fixed 1 — PROPOSED: keep as constant, no column, until multi-approver voting is decided, DEC-M4-006), archive state (`archived_at`, `archived_by_user_id`; DEC-M5-013), created by, created at.
Serves: FR-M5-010, FR-M5-040, FR-M5-090, FR-M5-091, FR-M4-031, BR-021, BR-023, ENT-005, DEC-M4-009, DEC-M5-003, DEC-M5-013
Options: A) As above; **"Require human approval" is not a project column** — it belongs to the M4 release policy version (BR-022, FR-M4-048: "The release policy's 'Require human approval'"; C-44). B) Put require-human-approval on projects for convenience.
Trade-offs: A keeps the setting versioned with the policy and audited as a policy change (matches the "automatic approval — human approval disabled by policy version N" audit text). B splits governance settings across owners.
Recommendation: **A** (PROPOSED). Self-approval flag stays on projects per S-REQ (ENT-005), but its storage/audit details are OPEN (DEC-M4-009) — option to move it into M4's policy as well, for consistency (question for M4/M5 owners).
Cross-module impact: All modules check "archived?" and project scope via M5.
Scope: NOW (rules 1, 2, 3)
Needs owner decision: No (M4+M5 owners confirm placement)
Status: Proposed
Labels: —

### IMP-D-007 — project_members and the project run-approver list
Owner: M5 (membership); run-approver list owned by M5 storage, edited only by the PM (FR-M4-047), consumed by M4 for approval checks and by M5 for notifications (DEC-M4-012).
Key fields: project_members — (project id, user id) PK, role (`pm|developer`), added at. run_approvers — (project id, user id) PK, added by (PM user id), added at; CHECK via service: user must be a Developer member of the project.
Serves: FR-M5-053, FR-M5-093, FR-M4-047, BR-002, BR-006, BR-021, ENT-006, DEC-M4-010, DEC-M4-012
Options: A) Separate `run_approvers` table (logical record, fields PROPOSED in S-REQ). B) Boolean `can_approve_runs` on project_members. C) M4-owned table.
Trade-offs: A keeps the single per-person exception isolated and auditable (list changes audited, DEC-M4-010); B is simpler but mixes role and exception; C contradicts M4 Data-Contracts ("M5 owns … the project run-approver list").
Recommendation: **A** (PROPOSED). Removing a member from the project removes their approver row in the same transaction. "Sole PM can't be removed" (BR-024/FR-M5-093) enforced in M5 service.
Cross-module impact: M4 approval permission; M5 notifications.
Scope: NOW (rules 2, 3)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-008 — github_installations, repositories (and webhook_deliveries)
Owner: M1 (`pipeline`). Readers: M5 (Integrations page shell, wizard), M1.
Key fields: installations — id, organization id, GitHub installation id (unique), GitHub account, repo access summary, status (values OPEN), created/updated at. repositories — id, project id (unique: one repo per project, immutable — DEC-M1-019), installation id, GitHub repo id (stable across renames), full name, default branch, status, last error. webhook_deliveries — id, delivery id (**unique**, dedup key, NFR-009), repository id (nullable for unknown repos), branch, commit SHA, result (values OPEN), run id (nullable).
Serves: FR-M1-005, FR-M1-006, FR-M1-023, FR-M1-027, FR-M5-008, ENT-010, ENT-011, ENT-013, DEC-M1-009, DEC-M1-016, DEC-M1-019
Options: A) As above; webhook_deliveries is M1-private (only shared via its FK to runs). B) Store the raw webhook payload.
Trade-offs: Raw payload retention is not required (M1 Data-Contracts) and may hold personal data.
Recommendation: **A** (PROPOSED). Webhook delivery details → LATER in M1 backlog.
Cross-module impact: M5 wizard/integration card; FK from projects to repositories (M5 → M1 direction is via repository.project_id, not projects.repository_id).
Scope: NOW (rule 2) for installations/repositories; LATER (needed by: M1 webhook ingest, sprint 2) for webhook_deliveries fields beyond the unique delivery id.
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-009 — pipeline_configs (versioned configuration)
Owner: M1. Readers: M5 wizard (writes initial version through M1 contract), M4 review evidence, M5 report.
Key fields: id, project id, version (int, unique per project), root directory, node version, install/build/test commands, trigger branch (`main` per DEC-M1-009), created by, created at. Immutable once saved; a save creates a new version (FR-M1-0xx §5.2).
Serves: ENT-012, BR-003, NFR-003, DEC-M1-012
Options: A) Insert-only versions with `(project_id, version)` unique allocated under a row lock on the project's config head. B) Mutable row + history table.
Trade-offs: A matches "every save creates a version" and makes run → config version references permanent.
Recommendation: **A** (PROPOSED). Queued-run binding moment stays OPEN (DEC-M1-012).
Cross-module impact: M5 wizard; M4 review (config used).
Scope: NOW (rule 2)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-010 — pipeline_runs (identity, outcome and governance dimensions)
Owner: M1 (execution fields). Governance dimensions owned by M4 (see IMP-D-017/018).
Key fields: id, project id, run number (unique per project), trigger (`push|manual|rerun|initial`), triggered by (user id nullable + GitHub pusher login), commit SHA, branch, config id, execution status, outcome (set once), tests passed/failed, tool versions (jsonb: node, hardhat, solc[], slither), queued/started/finished at, cancel requested by/at, correlation id.
Serves: FR-M1-044, FR-M1-047, FR-M1-050, FR-M4-022, BR-003, BR-007, NFR-003, NFR-012, ENT-014, DEC-M1-012, DEC-M1-014, DEC-M1-017
Options (for where approval/policy status live): A) **No governance columns on `pipeline_runs`**; M4 owns `governance.run_governance` (one row per run: latest policy result id, approval state, approval source) and exposes `ApprovalGate.getRunGovernance(runIds)`; run lists join through M4's batch read. B) Columns `policy_result` and `approval_status` on `pipeline_runs` written only by M4 through an M1-provided function in M4's transaction (controlled projection, as S-REQ suggests). C) Derive approval state on the fly from the decision log every time.
Trade-offs: A has one writer per table (clean ownership, signer reads M4's persisted state); M1 screens need a batch call. B matches the §11 field list literally but two modules write one table. C makes the signer's "persisted approval state" check depend on a query rule rather than a stored state.
Recommendation: **A** (PROPOSED) — the §11 fields remain logically available as a read model; no requirement change. Outcome immutability enforced in M1's repository (update only when outcome is null).
Cross-module impact: M1, M2 (deploy selection), M4 (governance), M5 (dashboard/report).
Scope: NOW (rules 1, 2)
Needs owner decision: No for the product owner; **M1 + M4 owners must agree** (shared table design).
Status: Proposed
Labels: Trigger codes are PROPOSED (S-REQ: "Automatic first, accepted webhook, manual or rerun").

### IMP-D-011 — pipeline_stages
Owner: M1. Writers: M1, plus M4 for the Slither and Policy stage results **through M1's stage-result contract** (DEC-M1-004 decides direct call vs awaited job). Readers: M4 review, M5 report.
Key fields: id, run id, name (fixed six), order, status (OPEN), started/finished at, log path, summary (short text, masked).
Serves: ENT-015, FR-M1-042, FR-M4-005, DEC-M1-004
Options: A) M1 is the only writer; M4 returns a stage result object and M1 persists it. B) M4 writes its stage rows directly.
Trade-offs: A keeps one writer and lets M1 enforce "failed stage skips the rest, Cleanup always runs".
Recommendation: **A** (PROPOSED).
Cross-module impact: M1/M4 stage contract (IMP-C).
Scope: NOW (rules 1, 2)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-012 — artifacts
Owner: M1. Readers: M2 (deploy, recheck), M3 (ABI), M4 (review), M5 (report).
Key fields: id, run id, project id, contract name, source file (fully qualified name `path:Contract` — uniqueness key with run id, per Relational-Integrity hazard), kind (`deployable|test_only`), storage path, SHA-256 (hex), size (bytes), compiler metadata (solc version, optimizer, evm version), created at. Immutable.
Serves: FR-M1-052…058, BR-004, NFR-007, ENT-016, DEC-M1-013
Options: A) Unique `(run_id, source_file, contract_name)`; SHA-256 over the exact stored file bytes (hash input definition OPEN, DEC-M1-013). B) Unique `(run_id, contract_name)` (unsafe: same name in two files).
Trade-offs: A avoids the documented collision hazard.
Recommendation: **A** (PROPOSED).
Cross-module impact: M2 fingerprint recheck; M3 decode.
Scope: NOW (rules 1, 2)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-013 — environments and deployer_wallets (public part)
Owner: M1. Readers: M2 (target selection, confirmations, RPC via M1 only, wallet address/balance), M3 (RPC reference, confirmations, watcher settings), M5 (summaries).
Key fields: environments — id, project id, name, network (`local_hardhat|sepolia`), chain id, RPC URL (encrypted; never returned to browsers; M2/M3 obtain an RPC *client/handle* from M1, not the secret — IMP-C), explorer URL, confirmations (1/2), deploy rule meaning = target eligibility summary only (DEC-M1-020), `watch_deployed_contracts` (default true), `watch_manually_added` (default false) (names PROPOSED, C-04). deployer_wallets — id, environment id, address, encrypted private key (M1-only column; excluded from every read model), key version, created at, replaced at.
Serves: FR-M1-059…066, FR-M1-070, BR-008, BR-010, NFR-010, ENT-017, ENT-018, DEC-M1-006, DEC-M1-011, DEC-M1-018, DEC-M1-020, DEC-M1-007
Options: A) Wallet history: insert a new wallet row on Replace key and set `replaced_at` on the old one (old encrypted key retention OPEN, DEC-M1-018); deployments reference the wallet row used. B) Overwrite the key in place.
Trade-offs: A keeps attempts attributable to the signer that signed them (Atomicity review).
Recommendation: **A** (PROPOSED). Local Hardhat uses built-in account #0 (no stored key) — wallet row holds only the address with `key_source = builtin` (PROPOSED).
Cross-module impact: M2 signing (IMP-S), M3 polling.
Scope: NOW (rules 1, 2, 3)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-014 — environment_variables (build variables)
Owner: M1. Readers: M1 only (injected into run containers).
Key fields: id, project id, name (unique per project), value (encrypted if secret), is secret, note (non-secret display text), created/updated by/at.
Serves: FR-M1-019, FR-M1-020, NFR-006, ENT-019, DEC-M1-015
Options: A) M1-private table; only listed here because it carries `project_id` (FK to M5). B) —
Recommendation: **A** (PROPOSED); snapshot-per-run behaviour is LATER (DEC-M1-015).
Cross-module impact: None beyond project FK and archive behaviour.
Scope: LATER (needed by: M1.2.F02, sprint 2–3)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-015 — security_scans and findings (shared reads)
Owner: M4 (`governance`). Readers: M1 (stage status), M2 (gate evidence reference), M5 (dashboard/report).
Key fields: scans — id, run id, project id, commit SHA (must equal run's), tool + version, status (OPEN), started/finished at. findings — id, project id, stable fingerprint (DEC-M4-002), code, severity, title, file, line, contract, presence status, acknowledged (flag/by/at/note), first seen run, last seen run, fixed in run. Per-scan observation table PROPOSED by S-REQ (M4 decides).
Serves: FR-M4-004, FR-M4-005, FR-M4-011, FR-M4-013, BR-005, NFR-020, ENT-021, ENT-022, DEC-M4-002, DEC-M4-003
Options: A) M4-owned; others read through M4 summary contracts. B) M1 stores scan status in its stage row only.
Recommendation: **A** (PROPOSED). Field details LATER in M4 backlog.
Cross-module impact: M1 stage result; M5 report.
Scope: NOW (rule 2) for ownership/identity; LATER (needed by: M4.1.F02) for fields.
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-016 — release_policies (policy versions)
Owner: M4. Readers: M1 (policy stage via M4), M2 (evidence), M5 (report).
Key fields: id, project id, version (unique per project), rules (jsonb, grammar OPEN), `require_human_approval` (bool, default true, PM-only, Local Hardhat only — FR-M4-048), created by, created at, reevaluation choice on save (yes/no) recorded with the save.
Serves: FR-M4-016, FR-M4-048, FR-M4-049, BR-022, ENT-023, DEC-M4-004, DEC-M4-011
Options: A) Insert-only versions; "current policy" = highest version. B) Mutable policy row.
Trade-offs: A preserves the evidence that policy results reference.
Recommendation: **A** (PROPOSED).
Cross-module impact: M1 policy stage; M5 audit ("policy changed", "policy reevaluation of pending runs").
Scope: NOW (rule 2)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-017 — policy_results (policy evaluations)
Owner: M4. Readers: M1 (run view), M2 (deployment gate), M5 (report).
Key fields: id, run id, project id, policy version id, decision (`allowed|review_required|blocked`), reason/evidence (jsonb), evaluated at, trigger (`stage|reevaluation`), supersedes result id (nullable).
Serves: FR-M4-018…020, FR-M4-049, BR-005, ENT-024, DEC-M4-004
Options: A) Insert-only; reevaluation (FR-M4-049) inserts a new result for pending runs and points `run_governance.current_policy_result_id` to it; approved runs excluded. B) Update the existing result.
Trade-offs: A keeps the history the review screen and audit need.
Recommendation: **A** (PROPOSED).
Cross-module impact: M2 gate reads current result via M4.
Scope: NOW (rules 1, 2)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-018 — run approvals (decision log) and the run governance state
Owner: M4. Readers: M2 (gate + signer pre-check), M1 (run lists), M5 (report, notifications).
Key fields: run_approvals (insert-only decision log) — id, run id, project id, decision (`approved|rejected`), source (`human|system`), reviewer user id (null for system), is self-approval (bool), note/reason (reason required on reject), policy version id at decision time, created at. run_governance (one row per run, current state) — run id (PK), current policy result id, approval state (names OPEN), approval source, decided at, version (for optimistic locking).
Serves: FR-M4-022…031, FR-M4-048, BR-002, BR-006, BR-021, BR-022, NFR-020, ENT-025, AC-M4.4.F02-01…05, DEC-M4-006, DEC-M4-009, DEC-M4-011
Options for "auto-approval then later human approval" (DEC-M4-011): A) Auto-approval inserts a `system` row and sets state Approved/source system (Local-only eligibility); a later human approval inserts a `human` row and changes source to human (Sepolia-eligible) — the run keeps one *decisive* human decision; B) Separate state value "Approved automatically" that becomes "Approved" on human approval; C) Store only human decisions, compute auto-approval at gate time.
Trade-offs: A/B both persist what the signer must trust (Confirmed invariant); C violates "signer trusts only the persisted approval state". A vs B is a naming choice → OPEN.
Recommendation: **A or B, names OPEN (DEC-M4-011)**; storage shape as above (PROPOSED). Uniqueness: at most one `human` decision per run (partial unique index) — enforces "one decision per run" (FR-M4-028) and "never counted twice" (FR-M4-029). Effect of rejecting an auto-approved run: OPEN (DEC-M4-011).
Cross-module impact: M2 pre-sign check (IMP-C gate contract), M5 notifications (run approved/rejected, waiting for approval).
Scope: NOW (rules 1, 2, 3)
Needs owner decision: Yes — state names and rejection effect are owner/M4 decisions (DEC-M4-011).
Status: Open
Labels: —

### IMP-D-019 — deployments (attempts) and transactions
Owner: M2 (`deploy`). Readers: M5 (history/report), M3 (release context via Registry), M1 (archive check: "any attempt Pending or Unknown?" via M2 contract).
Key fields: deployments — id, project id, run id, artifact id, environment id, wallet id used, constructor args (jsonb, immutable), value wei (`numeric`), requested by, status (IMP-D-001), error, idempotency key, created/confirmed/failed at. transactions — id, deployment id, chain id, environment id, tx hash, signer address, nonce, status/stage, block number, confirmations, gas used, fee wei, receipt (jsonb), submitted at.
Serves: FR-M2-031…047, BR-009, BR-011, BR-019, BR-020, BR-023 (archive refused while Pending/Unknown), NFR-013, NFR-014, ENT-026, ENT-027, DEC-M2-001, DEC-M2-003, DEC-M2-004, DEC-M2-009, DEC-M2-012
Options: A) Composite FK checks: deployment's run, artifact and environment share `project_id`; transaction uniqueness `(environment_id, tx_hash)` (not `(chain_id, tx_hash)` — Local resets); one-to-many deployment → transactions (replacement lineage). B) One-to-one deployment/transaction.
Trade-offs: A follows the Relational-Integrity hazards; B can't express replaced/dropped transactions.
Recommendation: **A** (PROPOSED). Crash-safe sign/broadcast journal is DEC-M2-003 (IMP-S/IMP-C); this item only fixes ownership and keys.
Cross-module impact: M1 signer, M4 gate, M3 handoff, M5 archive check.
Scope: NOW (rules 1, 2, 6)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-020 — registry_entries (Contract Registry)
Owner: M2. Readers: M3 (watchers), M5 (dashboard/report).
Key fields: id, project id, deployment id (**unique** — one entry per confirmed deployment, BR-011), environment id, contract name, version (family key OPEN, DEC-M2-005), address, network, chain id, lifecycle status (Active/Superseded/Local network reset), sync status (Sync Pending/Registered/Sync Failed — if stored here), registered at.
Serves: FR-M2-047, BR-011, BR-012, BR-018, ENT-028, DEC-M2-005, DEC-M2-006
Options: A) Unique `deployment_id` as the idempotency anchor; registration = insert … on conflict do nothing + return existing. B) Unique `(chain_id, address)`.
Trade-offs: B breaks after Local resets (address reuse on a fresh chain).
Recommendation: **A** (PROPOSED).
Cross-module impact: M2 → M3 handoff (job `m3.watcher.start`, singleton key `watcher:<registryEntryId>`).
Scope: NOW (rules 1, 2)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-021 — Monitoring shared parts: monitored-contract link, watcher status read model, alerts → notifications
Owner: M3 (`monitor`). Readers: M2 (contract health summary, DEC-M2-013), M5 (dashboard, notifications, report), M1/M5 (archive pause/resume via M3 contract).
Key fields: watchers — id, project id, registry entry id (FK to M2, the monitored-contract link; unique per entry for auto-start idempotency), environment id, status (six states), pause reason (`user|project_archived`, PROPOSED, DEC-M5-013), last indexed block (bigint), confirmations, poll interval. Read model for others: `WatcherStatusReader.getStatus(registryEntryIds)` → state, last indexed block, lag (strings), last error at — no table access. Alerts → M5: via job `m5.notification.deliver` with recipients resolved by M5 from rule recipients (storage OPEN, Data-Dictionary) and memberships.
Serves: FR-M3-002, FR-M3-008, FR-M3-009, FR-M3-026, FR-M3-033, FR-M5-090, FR-M5-091, BR-013, BR-016, BR-018, BR-023, ENT-029, ENT-034, DEC-M1-007, DEC-M2-013, DEC-M3-001, DEC-M3-008
Options: A) M3-private tables + read contract as above. B) M2 reads `monitor.watchers` directly.
Recommendation: **A** (PROPOSED). contract_events, failures, rules, alerts, notes stay M3-private (LATER in M3 backlog), except that alert rules reference `project_id` and `registry_entry_id`.
Cross-module impact: M2 screens, M5 dashboard/notifications, archive flow.
Scope: NOW (rules 1, 2)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-022 — audit_events
Owner: M5. Writers: all modules via `AuditService.record(tx, event)` (same transaction, IMP-X-042). Readers: M5 (audit search, release report).
Key fields: id (UUIDv7), occurred at, actor type (`user|system|github`), actor user id (nullable), action (dotted code, e.g. `m4.run.approved`; catalogue in IMP-C), resource type, resource id, organization id, project id (nullable for org events), details (jsonb, redacted; includes `correlationId`, `selfApproval`, `policyVersion` where relevant).
Serves: FR-M5-018, FR-M5-079…082, FR-M2-042, FR-M1-081, NFR-018, BR-017, ENT-009, DEC-M5-009, DEC-M5-011
Options: A) Append-only table: no UPDATE/DELETE grants for the app role (enforced in migration), no update path in code; retention: keep all during project (OPEN, DEC-M5-011). B) Hash-chained tamper-evident log.
Trade-offs: B is stronger but adds complexity; "later, if needed".
Recommendation: **A** (PROPOSED). Exact actor schema and redaction rules → IMP-S.
Cross-module impact: Every audited action (§10.3 list).
Scope: NOW (rules 1, 2, 3)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-023 — notifications
Owner: M5. Writers: M5's `m5.notification.deliver` handler only. Producers: M1, M2, M3, M4 send notification *events* (jobs), never rows.
Key fields: id, recipient user id, organization id, project id, type (catalogue in IMP-C), title, body, link (path built with IMP-X-016 helpers), source event key (unique with recipient — dedup on job retry), read at, created at.
Serves: FR-M5-016, FR-M5-017, FR-M5-068, FR-M5-069, FR-M5-076, FR-M5-078, FR-M2-040, ENT-008, DEC-M5-009, DEC-M4-012, DEC-M1-017
Options: A) Unique `(recipient_user_id, source_event_key)` for exactly-once visible delivery under at-least-once jobs. B) No dedup.
Recommendation: **A** (PROPOSED). Link does not confer access (re-checked on open).
Cross-module impact: All producers.
Scope: NOW (rules 1, 2)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-024 — Outbox and idempotency records
Owner: platform (M1 for queue; M5 hosts `idempotency_keys` as part of the request pipeline — PROPOSED owner: M5, since it is keyed by actor).
Key fields: idempotency_keys — (actor user id, key) PK, request fingerprint (sha256), method + path, status (`in_progress|completed`), response status, response body (jsonb, size-capped), created at, expires at (24 h). Outbox: **no separate table** — pg-boss jobs written in the business transaction (IMP-X-042).
Serves: NFR-008, FR-M2-039, FR-M4-029, BR-011, DEC-M2-003, DEC-M5-009
Options: A) As above, with a cleanup job (hourly tick) deleting expired keys. B) Store keys in pg-boss singleton keys only.
Trade-offs: B cannot replay the original HTTP response.
Recommendation: **A** (PROPOSED).
Cross-module impact: Command endpoints in M1, M2, M4, M5.
Scope: NOW (rules 1, 2)
Needs owner decision: No
Status: Proposed
Labels: —

### IMP-D-025 — pg-boss's own schema
Owner: M1 (queue owner, DECIDED). Readers/writers: only through M1's `QueueService`; no module queries `pgboss.*` tables directly.
Key facts: schema `pgboss` created and migrated by pg-boss itself (`migrate: true` in the worker); our migration tool must **exclude** this schema from diffs; backups include it; job retention per IMP-X-040 keeps it small on Neon (1 GB limit).
Serves: FR-M1-072…076, ENT-020 (replaced by pg-boss tables), CF-03
Options: A) Separate schema managed by pg-boss, excluded from Drizzle. B) Let Drizzle manage pg-boss tables.
Trade-offs: B fights pg-boss's own migrations.
Recommendation: **A** (PROPOSED).
Cross-module impact: All job producers/consumers.
Scope: NOW (rules 1, 2)
Needs owner decision: No
Status: Proposed
Labels: pg-boss `createSchema`, `migrate` options and CLI for migrations [pg-boss 12.40.1 README/`types.d.ts`, checked 2026-12-02].

---

## Questions for the lead

1. **Neon vs hosted 24/7 (IMP-X-027).** The DECIDED "hosted DB stays on Neon" cannot coexist with FR-M3-012 (2-second watcher polling through the queue) within 100 CU-hours. Should this go to the owner as a decision (my recommendation: VPS Postgres for the hosted instance) or as an RCR against FR-M3-012? I could not read S-DEC2 to see whether the owner already weighed this.
2. **S-CTX/S-DEC2 not readable here.** Please confirm nothing in S-DEC2 already fixes items I treated as open (e.g., Node version, licence, domain, repository visibility, G-13 wording).
3. **VPS shape.** Is it Ampere A1 (arm64)? If it is the AMD micro (1 GB RAM), the hosted plan does not fit and needs re-planning.
4. **Repository visibility** (public from day one?) affects free arm64 CI runners and Actions minutes (IMP-X-050/052).
5. **Approval state placement (IMP-D-010/018).** I propose no governance columns on `pipeline_runs` (M4-owned `run_governance` table instead). This is a physical placement choice, not a requirement change — please confirm M1 (Trishan) and M4 (Kaveesha) accept it, or keep S-REQ's controlled-projection columns.
6. **Self-approval flag location (IMP-D-006).** S-REQ places `allow_self_approval` on projects (M5) while "Require human approval" lives in the M4 release policy. Keep the split, or move both into M4's policy for consistency?
7. **Runner default Node 20 is End-of-Life** (S-REQ default pipeline Node version). Route to the security/modules sub-agent as an RCR candidate?
8. **Organization deletion (FR-M5-092) vs evidence retention (NFR-012)** — DEC-M5-014 remains open; the contracts/security agents should not design a cascade until decided.
9. **Drizzle 1.0 RC** — acceptable to start on an RC (pinned) given the team-friendly migration layout, or does the owner prefer only stable releases (then 0.45 with a one-migration-PR-at-a-time rule)?
10. **Queue names with dots** — pg-boss's name validation must be confirmed in the week-1 spike before IMP-C publishes queue names.
