# Repository Structure

Purpose: fix where every file goes, so five AI agents put the same kind of file in the same place.
Scope: top-level folders, workspaces, the inside of a backend module, the frontend route and feature folders, and where tests live. Not in scope: file contents (Phase 4 `06-AI-Dev-Kit/Repository-Scaffold-Spec.md` uses this tree to list the first-commit files).
Read with: ADR-001 (repository tooling), ADR-002 (backend modules), ADR-003 (frontend), ADR-004 (migrations), ADR-010 (testing), ADR-011 (CI and Compose), ADR-015 (runner image).

Status legend: **DECIDED** = from an accepted ADR. **PROPOSED** = this document's detail, inside the ADR's decision. **ASSUMPTION** = may change; says what changes. **OPEN** = not yet decided.

Terms:
- **Workspace**: a folder with its own `package.json` inside the monorepo (pnpm workspace).
- **Facade**: a module's exported interface for other modules. Lives in `public/`.
- **Colocated test**: a test file next to the file it tests.

---

## 1. Top-level tree (DECIDED, ADR-001)

```
<REPO_NAME>/
├── apps/
│   ├── web/                     Next.js 16 frontend (ADR-003)
│   └── api/                     NestJS 12 backend: HTTP API + worker entry points (ADR-002)
├── packages/
│   ├── contracts/               cross-module interfaces, enums, Zod schemas, error codes, job payloads, link builders
│   ├── api-client/              typed browser client for /api/v1 (toolchain ADR-007)
│   └── config/                  tsconfig base, ESLint and Prettier presets
├── docker/
│   └── runner/                  run-sandbox image sources, one image per Node major (ADR-015)
├── infra/
│   └── compose/                 compose.yaml + overlays, postgres init script (ADR-011, ADR-006)
├── docs/
│   └── predev/                  this Pre-Development Pack
├── .github/
│   ├── CODEOWNERS
│   ├── pull_request_template.md
│   ├── ISSUE_TEMPLATE/
│   └── workflows/               CI (ADR-011)
├── AGENTS.md                    root AI instructions for Codex and Claude Code (06-AI-Dev-Kit)
├── CLAUDE.md                    imports @AGENTS.md + Claude-only notes; full root tree: 06-AI-Dev-Kit/Repository-Scaffold-Spec.md
├── LICENSE                      Apache-2.0 (ADR-013)
├── NOTICE
├── README.md
├── .env.example                 placeholders only (ADR-009)
├── .nvmrc                       Node 24 exact version
├── package.json                 root scripts, packageManager (pnpm), engines
├── pnpm-workspace.yaml          apps/*, packages/*
├── pnpm-lock.yaml
├── turbo.json
├── eslint.config.js             imports packages/config preset + boundary rules
└── tsconfig.json                references; extends packages/config
```

- There is **no `apps/worker` workspace.** The worker is the second entry point of `apps/api` (`src/worker.ts`). Compose service `worker` runs the `api` image with the worker command (DECIDED, ADR-001 rule 1, ADR-002 rule 9).
- `packages/ui` is LATER (frontend foundation backlog).
- `<REPO_NAME>` is OPEN (Gate 1 F-5).

## 2. `apps/api` (DECIDED, ADR-002, ADR-004)

```
apps/api/
├── src/
│   ├── main.ts                  HTTP entry: NestFactory.create(AppModule, { rawBody: true })
│   ├── worker.ts                worker entry: NestFactory.createApplicationContext(WorkerModule)
│   ├── migrate.ts               one-shot migrate entry: Drizzle migrations + pg-boss schema/queues (ADR-006 rule 8)
│   ├── app.module.ts            imports PlatformModule + five *.http.module.ts
│   ├── worker.module.ts         imports PlatformModule + five *.jobs.module.ts
│   ├── platform/                shared infrastructure (owner: lead). Owns NO tables.
│   │   ├── platform.module.ts
│   │   ├── config/              env loading + Zod validation (ADR-009)
│   │   ├── db/                  Drizzle client, pools, retry, Tx type (ADR-006, ADR-008)
│   │   ├── queue/               pg-boss wrapper (QueueService), profiles (ADR-008)
│   │   ├── errors/              PlatformError, UnavailableError, Result helpers, problem mapping
│   │   ├── context/             CallContext types re-export, correlation (nestjs-cls)
│   │   ├── logging/             logger, masking (ADR-009)
│   │   ├── validation/          Standard Schema / Zod helpers
│   │   └── health/              health endpoints (ADR-009)
│   └── modules/
│       ├── m1-pipeline/         M1 Pipeline & Execution  → PipelineModule
│       ├── m2-deployment/       M2 Deployment & Registry → DeploymentModule
│       ├── m3-monitoring/       M3 Monitoring & Alerts   → MonitoringModule
│       ├── m4-governance/       M4 Security & Governance → GovernanceModule
│       └── m5-platform/         M5 Platform & Access     → PlatformAccessModule
├── db/
│   └── migrations/              ONE history for all modules (ADR-004)
│       ├── 0000_m5_init_platform.sql      (example name)
│       └── meta/                _journal.json + NNNN_snapshot.json (never hand-edit)
├── test/
│   └── support/                 Testcontainers setup, fixtures, stand-in facades (shared helpers only)
├── drizzle.config.ts
├── Dockerfile                   one image, two commands (api / worker) + migrate
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

**Name warning (DECIDED):** `src/platform/` = shared infrastructure code. `modules/m5-platform/` = the M5 business module. PostgreSQL schema `platform` = M5's tables. Never put M5 business code in `src/platform/`.

## 3. Inside one backend module (DECIDED, ADR-002 rules 3–4)

Every module folder has exactly this shape. Example: M4.

```
modules/m4-governance/
├── AGENTS.md                          module AI context (06-AI-Dev-Kit/modules/Mx)
├── CLAUDE.md                          one line: @AGENTS.md
├── governance.module.ts               core providers; exports facade providers only
├── governance.http.module.ts          controllers; imports governance.module
├── governance.jobs.module.ts          job handlers; imports governance.module
├── public/                            ← the ONLY folder other modules may import
│   ├── index.ts                       re-exports facade interfaces (from packages/contracts/src/m4) + tokens
│   ├── tokens.ts                      e.g. export const APPROVAL_GATE = Symbol('APPROVAL_GATE')
│   └── approval-gate.facade.ts        class implementing the contract interface, delegates to application/
├── http/
│   ├── approvals.controller.ts
│   └── approvals.controller.spec.ts   colocated unit test
├── jobs/
│   └── reevaluate-pending-runs.handler.ts
├── application/
│   ├── decide-approval.service.ts
│   └── decide-approval.service.spec.ts
├── domain/
│   ├── approval-rules.ts              pure functions, no Nest, no DB
│   └── approval-rules.spec.ts
└── infra/
    ├── tables/
    │   └── run-approvals.table.ts     pgSchema('governance').table(...)
    └── run-approvals.repository.ts
```

Rules:
1. `public/` holds no business logic; the facade class delegates to `application/`.
2. Contract interfaces are **declared** in `packages/contracts/src/<mX>/` and **re-exported** from `public/`. Changing them follows the contract-change rule (ADR-001 rule 12, ADR-011).
3. `infra/tables/*.table.ts` files are picked up by `drizzle.config.ts`. No table definitions anywhere else.
4. Sub-modules (one per S-REQ submodule) are optional: `modules/m1-pipeline/runs/`, `modules/m1-pipeline/environments/`, each with the same inner folders. PROPOSED: start without sub-modules and split when a folder passes ~20 files.

Module folder ↔ owner ↔ PostgreSQL schema (DECIDED, ADR-002, ADR-004):

| Folder | Nest module | Schema | Owner |
|---|---|---|---|
| `m1-pipeline` | `PipelineModule` | `pipeline` | Trishan (lead) |
| `m2-deployment` | `DeploymentModule` | `deploy` | Member 2 |
| `m3-monitoring` | `MonitoringModule` | `monitor` | Member 3 |
| `m4-governance` | `GovernanceModule` | `governance` | Kaveesha |
| `m5-platform` | `PlatformAccessModule` | `platform` | Member 5 |

## 4. `packages/contracts` (DECIDED location, ADR-001; contents Phase 3)

```
packages/contracts/
├── src/
│   ├── index.ts
│   ├── common/          CallContext, Actor, SystemComponent, Result, FailureCategory,
│   │                    Zod helpers (weiString, uint64String, isoUtc, address, txHash), pagination types
│   ├── errors/          error-code catalogue (format ADR-007)
│   ├── links.ts         URL builders for web routes (ADR-003 rule 8)
│   ├── jobs/            queue names + payload schemas (ADR-008)
│   ├── m1/              M1-provided facade interfaces, enums, schemas
│   ├── m2/  m3/  m4/  m5/
├── package.json
└── tsconfig.json
```

- One folder per **provider** module, so CODEOWNERS names the provider (ADR-001 rule 12).
- Imports nothing from `apps/*`. No runtime dependencies except `zod`.

## 5. `apps/web` (DECIDED, ADR-003)

```
apps/web/
├── src/
│   ├── app/                         App Router; route files stay thin
│   │   ├── (public)/                /, /workflow, /security, /docs
│   │   ├── (auth)/                  sign-in, sign-up, forgot-password, reset-password,
│   │   │                            verify-email, invitations/accept, setup
│   │   ├── notifications/   account/
│   │   └── orgs/
│   │       ├── new/
│   │       └── [orgSlug]/
│   │           ├── page.tsx  people/  settings/  integrations/
│   │           └── projects/
│   │               ├── new/
│   │               └── [projectId]/
│   │                   ├── overview/  build/runs/[runNumber]/  artifacts/[artifactId]/
│   │                   ├── security/scans/[scanId]/  approvals/[runNumber]/
│   │                   ├── deployments/[deploymentId]/  registry/[entryId]/report/
│   │                   ├── monitoring/watchers/[watcherId]/  monitoring/events/
│   │                   ├── alerts/[alertId]/  environments/[environmentId]/  variables/
│   │                   └── audit/  team/  settings/{general,integrations,governance,danger-zone}/
│   ├── features/                    module-owned UI code (components, hooks, data adapters)
│   │   ├── m1-pipeline/  m2-deployment/  m3-monitoring/  m4-governance/  m5-platform/
│   ├── shell/                       sidebar, header, switchers, notification bell (M5)
│   └── lib/                         api-client setup, polling hook, formatting (ETH, time)
├── e2e/                             Playwright tests (ADR-010)
├── next.config.ts                   /api rewrite for local dev
├── package.json
└── tsconfig.json
```

- A `page.tsx` imports from `features/<mX>/`; it holds no data logic.
- Full route list and owners: ADR-003 rule 6.

## 6. Where tests live (location only; tools and rules in ADR-010)

| Test kind | Location | File name |
|---|---|---|
| Unit (backend) | next to the file | `<name>.spec.ts` |
| Integration (backend, real PostgreSQL via Testcontainers) | next to the code | `<name>.int.spec.ts` |
| Contract tests for facades / stand-ins | next to the facade in `public/` | `<facade>.int.spec.ts` |
| Unit (frontend) | next to the file | `<name>.spec.tsx` |
| End-to-end | `apps/web/e2e/**` | `<flow>.e2e.ts` |
| Shared fixtures and stand-ins | `apps/api/test/support/` | — |

These match ADR-010 rule 7. If ADR-010 changes, ADR-010 wins and this table is updated.

## 7. Other folders

- `docker/runner/` — `Dockerfile` with a `NODE_MAJOR` build argument (22, 24, 26), plus pinned tool lists. Content: ADR-015. PROPOSED: one Dockerfile with a build argument rather than three files.
- `infra/compose/` — `compose.yaml`, `compose.dev.yaml`, `compose.hosted.yaml`, `postgres-init/` (creates `chainops_migrator` and `chainops_app` roles with placeholder passwords from env, ADR-006 rule 7). Content: ADR-011.
- Artifact storage is **not** in the repository; it is a Docker volume on the host (ADR-012).

## 8. Rules (each with examples)

**RS-1. Put module code only under its own module folder.**
✅ `apps/api/src/modules/m2-deployment/jobs/submit-deployment.handler.ts`
❌ `apps/api/src/services/deployment.service.ts`
Why: ownership and CODEOWNERS follow folders. — ADR-002

**RS-2. Import another module only through its `public/` folder.**
✅ `import { APPROVAL_GATE, type ApprovalGate } from '../../m4-governance/public/index.js'`
❌ `import { runApprovals } from '../../m4-governance/infra/tables/run-approvals.table.js'`
Why: lint-enforced boundary; other modules' tables are private. — ADR-001 rule 9

**RS-3. Declare cross-module types in `packages/contracts/src/<provider>/`, not in the module.**
✅ `packages/contracts/src/m4/approval-gate.ts` exports `interface ApprovalGate`
❌ `modules/m2-deployment/application/types.ts` re-declares `ApprovalGate`
Why: one definition, owned and reviewed by the provider. — ADR-001 rule 12

**RS-4. Table definitions only in `infra/tables/*.table.ts`.**
✅ `modules/m3-monitoring/infra/tables/watchers.table.ts`
❌ `modules/m3-monitoring/application/watcher.service.ts` containing `pgTable(...)`
Why: drizzle-kit reads only that glob. — ADR-004

**RS-5. Migrations only in `apps/api/db/migrations/`, generated by `pnpm db:generate`.**
✅ `apps/api/db/migrations/0007_m4_add_run_approvals.sql`
❌ `modules/m4-governance/migrations/add_approvals.sql`
Why: one ordered history. — ADR-004

**RS-6. Controllers in `http/`, job handlers in `jobs/`; never mix.**
✅ `http/runs.controller.ts` and `jobs/execute-run.handler.ts`
❌ a controller method that also registers a pg-boss `work()` handler
Why: controllers load only in the API, handlers only in the worker. — ADR-002 rule 4

**RS-7. Web route files are thin; feature code lives in `features/<mX>/`.**
✅ `app/.../approvals/page.tsx` → `return <ApprovalsList />` from `features/m4-governance`
❌ `app/.../approvals/page.tsx` with 200 lines of fetching and table code
Why: ownership of UI code by module. — ADR-003 rule 7
