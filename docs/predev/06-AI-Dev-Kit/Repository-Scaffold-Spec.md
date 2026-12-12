# Repository Scaffold Spec

**Purpose:** say exactly what the first commits on `main` contain, so the lead (or an agent working for the lead) builds the empty monorepo the same way the pack describes it.
**Scope:** (a) cleanup of the old `main`, (b) folder tree and placeholder files, (c) how the scaffold is split into tickets. Describes files; does not write application code.
**Read with:** ADR-001, ADR-011, ADR-013, ADR-030, `02-Platform/Repository-Structure.md`, `02-Platform/Configuration-List.md`, `02-Platform/Local-Setup-and-CI-Outline.md`.
Labels: **DECIDED** (cited) · **PROPOSED** · **ASSUMPTION** · **OPEN**.

Terms: **Scaffold** = the empty but working skeleton (builds, lints, tests, starts in Compose) with no business features. **Placeholder file** = a file that exists so the folder and its owner are visible, with a one-line comment or an empty export.

---

## (a) Cleanup of `main`

### a.1 Branches (DECIDED, ADR-030 rule 1.2) — owner, before any scaffold PR
1. `git fetch --prune origin && git branch -r` — list the ~30 old branches (including `dev`, `dev-interim`).
2. Optional archive of a branch worth keeping: `git push origin refs/remotes/origin/<branch>:refs/tags/archive/<branch>`.
3. Delete every remote branch except `main`: `git push origin --delete <branch>` (or the GitHub "Branches" page).
4. Check: `git ls-remote --heads origin` shows only `refs/heads/main`.

### a.2 Files on `main` (old version) — done in ticket T-P-001

| File | Action | Why |
|---|---|---|
| `.env.example` | **Replace** | Old names (Neon Auth, AWS S3, `VITE_NEON_AUTH_URL`, `PLATFORM_SECRETS_KEY`, `ANTHROPIC_API_KEY`) are obsolete. New file lists only names from Configuration-List, with placeholders (ADR-009 rule 5). |
| `neon.ts` | **Delete** | Neon platform config of the old app. Neon is now only a `DATABASE_URL` + `DB_PROFILE=neon` option (ADR-006). |
| `package.json` | **Replace** | npm workspaces → pnpm workspaces with `packageManager` and `engines` (ADR-001 rules 2, 5). |
| `package-lock.json` | **Delete** | Replaced by `pnpm-lock.yaml` (ADR-001 rule 3). |
| `CONTRIBUTING.md` | **Replace** | Old `dev`-branch flow; new text follows ADR-030. |
| `LICENSE` | **Replace** | MIT → Apache-2.0 full text; add `NOTICE` (ADR-013, ADR-001 rule 14). |
| `README.md` | **Replace** | New project summary, quick start (Local-Setup §2), links to `docs/predev/`. |
| `.gitignore` | **Replace** | New list (below). |
| `docs/proposals/*.pdf` | **Keep** | Project proposal documents. |
| anything else from the old app | **Delete** | ASSUMPTION: the lead's inspection found only the files above; if more appear, list them in the T-P-001 PR. |

Commit example: `chore(platform): remove files of the previous version` + `Refs #<T-P-001 issue>`.

---

## (b) Folder tree and placeholder files

`<REPO>` = `intelli-collective/ChainOps`. Package names are PROPOSED: `@chainops/api`, `@chainops/web`, `@chainops/contracts`, `@chainops/api-client`, `@chainops/config`.

```
ChainOps/
├── .claude/settings.json            ← 06-AI-Dev-Kit/claude-settings.json (exact content)
├── .github/
│   ├── CODEOWNERS
│   ├── module-owners.yml
│   ├── pull_request_template.md     ← 06-AI-Dev-Kit/PR-Template.md
│   ├── ISSUE_TEMPLATE/{config.yml, ticket.yml, bug.yml, decision.yml}
│   └── workflows/{ci.yml, owners.yml, e2e.yml, images.yml}   (T-P-003; owners check T-P-013; images T-P-026; e2e T-P-018)
├── .husky/{pre-commit, commit-msg}
├── apps/
│   ├── api/                         (T-P-002)
│   └── web/                         (T-P-004)
├── packages/
│   ├── contracts/  api-client/  config/                      (T-P-001)
├── docker/runner/                   placeholder Dockerfile + README (content: M1 ticket after SP-05)
├── infra/compose/                   (T-P-007 + T-P-008)
├── docs/
│   ├── predev/                      this pack, copied as is
│   ├── requirements/                S-REQ package — the owner adds it (T-P-001)
│   └── proposals/                   kept from the old repo
├── AGENTS.md  CLAUDE.md             ← 06-AI-Dev-Kit/AGENTS.md, CLAUDE.md
├── CONTRIBUTING.md  SECURITY.md  README.md  LICENSE  NOTICE
├── .editorconfig  .gitattributes  .gitignore  .nvmrc  .env.example
├── commitlint.config.js  .lintstagedrc.json  eslint.config.js  prettier.config.js
├── package.json  pnpm-workspace.yaml  pnpm-lock.yaml  turbo.json  tsconfig.json
```

Conflict notes: the brief named `infra/runner/` and `packages/ui`. ADR-001 rule 1 (DECIDED) puts the runner image in `docker/runner/` and makes `packages/ui` LATER. This spec follows ADR-001 (see Deferred-Decisions/M1.md, frontend foundation).

### b.1 Root files

| File | Content (described) | Source |
|---|---|---|
| `package.json` | `"private": true`, `"type": "module"`, `"packageManager": "pnpm@<PNPM_12_EXACT>"`, `"engines": { "node": "<NODE_24_EXACT>" }`; scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `test:int`, `test:e2e`, `db:generate`, `db:migrate`, `db:check`, `db:seed`, `openapi:generate`, `jobs:dead`, `coverage:ids`, `chainops:init`, `prepare` (husky). Dev deps pinned exactly: turbo 2.11.x, typescript 6.0.3, eslint 10, prettier 3, husky 9.1.7, lint-staged, `@commitlint/cli` 21.3.0, `@commitlint/config-conventional` 21.3.0 | ADR-001 r2–6, r10; ADR-030 |
| `pnpm-workspace.yaml` | `packages: ['apps/*', 'packages/*']` | ADR-001 r1 |
| `turbo.json` | tasks `lint`, `typecheck`, `test`, `build` with caching; `dev` not cached | ADR-001 r2 |
| `tsconfig.json` | project references; extends `packages/config/tsconfig.base.json` | ADR-001 r6 |
| `eslint.config.js` | imports the `packages/config` preset; `eslint-plugin-boundaries` rules of ADR-001 r9; `no-restricted-imports` for the signer entry point (only `apps/api/src/modules/m2-deployment/jobs/submit-deployment.handler.ts`, PROPOSED path, ADR-017 r1.3); `dangerouslySetInnerHTML` banned (ADR-021 r5) | ADR-001 r7–9 |
| `prettier.config.js` | re-exports the preset: defaults + `printWidth: 100` | ADR-001 r8 |
| `commitlint.config.js` | extends `@commitlint/config-conventional`; `type-enum`: feat fix refactor test docs chore ci build perf style revert; `scope-enum`: m1 m2 m3 m4 m5 platform contracts web db infra docs deps; `scope-empty: never` (PROPOSED); `header-max-length: 72`; `subject-case` lower case; `subject-full-stop: never`; custom rule or plugin: footer must contain `Refs #<n>` (PROPOSED) | ADR-030 r2.1 |
| `.husky/pre-commit` | `pnpm exec lint-staged` then `pnpm typecheck` (Turborepo cache keeps it fast) | ADR-030 r2.3, ADR-001 r10 |
| `.husky/commit-msg` | `pnpm exec commitlint --edit "$1"` | ADR-001 r10 |
| `.lintstagedrc.json` | `*.{ts,tsx,js,json,md,yml,yaml}` → `prettier --write`; `*.{ts,tsx}` → `eslint --fix` | ADR-001 r10 |
| `.editorconfig` | `root = true`; utf-8; `lf`; 2-space indent; final newline; trim trailing whitespace (except `*.md`) | PROPOSED |
| `.gitattributes` | `* text=auto eol=lf` | Local-Setup §1 |
| `.nvmrc` | exact Node 24 version (same as `engines`) | ADR-001 r5 |
| `.gitignore` | `node_modules/`, `.env`, `.env.*` with `!.env.example`, `dist/`, `.next/`, `.turbo/`, `coverage/`, `playwright-report/`, `test-results/`, `*.log`, `.DS_Store`, `.claude/settings.local.json`, `CLAUDE.local.md`, `AGENTS.override.md`, `apps/api/storage/` (local artifacts if mounted in tree) | ADR-009 r5; PROPOSED rest |
| `.env.example` | every variable of Configuration-List with its placeholder or safe default, grouped like the list; comment per group; **no real values** | ADR-009 r5 |
| `LICENSE` / `NOTICE` | Apache-2.0 full text; NOTICE with project name, copyright line `Copyright 2026 IntelliCoders` (ASSUMPTION: the team's chosen holder name) | ADR-013 |
| `README.md` | what ChainOps is (5 lines), status, quick start (Local-Setup §2 steps), link to `docs/predev/00-README.md`, licence | PROPOSED |
| `CONTRIBUTING.md` | ADR-030 in short: branch from `main`, Conventional Commits + `Refs #n`, draft PR, module-owner review, rebase-and-merge, no AI attribution; link to `AGENTS.md` and Definition of Done | ADR-030 |
| `SECURITY.md` | how to report a vulnerability privately (GitHub private vulnerability reporting, OPEN: enable in settings), supported version = `main`, no bounty | PROPOSED |
| `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json` | exact content from `06-AI-Dev-Kit/` | ADR-030 r3.3 |

### b.2 `.github/`

- **`CODEOWNERS`** (ADR-030 r5): module folders → owner + backup; lead paths → `@Trishan0`. Exact module folder names fixed in T-P-013 after the scaffold:
  ```
  /apps/api/src/modules/m1-*/  /apps/web/src/features/m1/   @Trishan0 @kaveesha-neth @Dulmina03 @achinthailusha
  /apps/api/src/modules/m2-*/  /apps/web/src/features/m2/   @Dulmina03 @Trishan0
  /apps/api/src/modules/m3-*/  /apps/web/src/features/m3/   @achinthailusha @Trishan0
  /apps/api/src/modules/m4-*/  /apps/web/src/features/m4/   @kaveesha-neth @Trishan0
  /apps/api/src/modules/m5-*/  /apps/web/src/features/m5/   @Fazreen11 @Trishan0
  /docs/predev/ /packages/contracts/ /apps/api/db/migrations/ /apps/api/src/platform/ /.github/ /AGENTS.md /CLAUDE.md /.agents/ /.claude/   @Trishan0
  ```
  (one path per line in the real file; later lines win, so lead paths go last).
- **`ISSUE_TEMPLATE/`** (issue forms, PROPOSED): `ticket.yml` (fields: module, ACs, docs to read, depends on, size S/M/L, sprint, core yes/no, Definition of Done link); `bug.yml` (steps, expected, actual, module, logs with secrets removed); `decision.yml` (question, options, constraints, deferred-decision ID `LATER-Mx-0xx`, needed by); `config.yml` (blank issues off).
- **Workflows** (described here, written in T-P-003; ADR-011, ADR-030 r7):
  - `ci.yml` on `pull_request` to `main`: `install` (pnpm, frozen lockfile, cache) → `lint`, `typecheck`, `test-unit`, `test-integration` (Testcontainers, `postgres:18-alpine`), `migrations-check` (migrate empty PG 18 + `drizzle-kit check` + "no schema changes"), `openapi-drift`, `commitlint` (every PR commit), `commit-hygiene` (author/committer a linked human account, not a bot or `web-flow`; no AI trailer regex, no `Claude-Session:`), `pr-title`, `pr-body` (`Closes #<n>`), `build` (amd64, no push). `permissions: contents: read`.
  - `e2e.yml`: Playwright on the Compose stack, every PR + nightly on `main`; required once S-04 (#297) lands (ADR-030 rule 7.3).
  - `images.yml` on push to `main` and `v*` tags: native amd64 + arm64 builds → one manifest → GHCR (`chainops-app`, `chainops-web`, `chainops-runner`); tags `main-<shortsha>`, `main`, `vX.Y.Z`. Uses `GITHUB_TOKEN` with `packages: write`.

### b.3 `apps/api` (T-P-002) — tree from Repository-Structure §2
- `src/main.ts` (HTTP, `rawBody: true`), `src/worker.ts`, `src/migrate.ts`, `app.module.ts`, `worker.module.ts`.
- `src/platform/{config,db,queue,errors,context,logging,validation,health}/` with minimal working code: Zod-validated config that prints names only (CFG-03); pino logger with redaction; `/api/v1/health/live` and `/ready` (HLT-01/02); `PlatformError`, `Result` helpers, problem+json mapping; empty `QueueService` wrapper (no queues yet).
- `src/modules/<mX>/` × 5, each with: `AGENTS.md`, `CLAUDE.md` (from this kit), `<name>.module.ts`, `<name>.http.module.ts`, `<name>.jobs.module.ts` (empty), and empty folders `public/ http/ jobs/ application/ domain/ infra/tables/` (a `.gitkeep` each).
- `src/modules/m1-pipeline/signer-internal/index.ts` placeholder (PROPOSED location of the restricted entry point, ADR-017 r1.2).
- `db/migrations/` empty (first real migration is M5's, e.g. `0000_m5_init_platform.sql`); `drizzle.config.ts` (glob `src/modules/*/infra/tables/*.table.ts`, `casing: 'snake_case'`).
- `test/support/` with `testcontainers.ts` placeholder and `stand-ins/{m1..m5}/` folders.
- `Dockerfile` (one image, commands api / worker / migrate; base `node:24-<debian>-slim`), `vitest.config.ts`, `package.json`, `tsconfig.json` (decorators on).
- Health test proving the scaffold: `GET /api/v1/health/live` → 200 (unit) and the app boots in Compose.

### b.4 `apps/web` (T-P-004) — tree from Repository-Structure §5
- Next.js 16 App Router; route groups `(public)`, `(auth)`, `orgs/[orgSlug]/projects/[projectId]/…` with placeholder `page.tsx` files that render a heading only (routes from ADR-003 r6).
- `src/features/<mX>/` × 5, each with `AGENTS.md` + `CLAUDE.md` (content below) and an `index.ts`.
- `src/shell/` (M5) and `src/lib/` (lead) placeholders; `next.config.ts` with the `/api/:path*` rewrite to `CHAINOPS_API_INTERNAL_URL` (ADR-003 r3).
- `e2e/` with Playwright config and one smoke test (home page loads).

Content of `apps/web/src/features/<mX>/AGENTS.md` (PROPOSED, ~6 lines):
```
<!-- Repo path: apps/web/src/features/<mX>/AGENTS.md -->
# <Module name> — web features
Owner: <GITHUB_USER_Mx>. Read the module instructions first: apps/api/src/modules/<mX>/AGENTS.md
Rules: call the API only through packages/api-client (ADR-003 r4); route files stay thin (RS-7);
links via packages/contracts links.ts; show errors by code (API-23); hide vs disable per ADR-027 r5.
```
`apps/web/src/features/<mX>/CLAUDE.md`: `@AGENTS.md` and `@../../../../api/src/modules/<mX>/AGENTS.md` (relative imports resolve from the importing file; checked 4 Dec 2026, code.claude.com/docs/en/memory).

### b.5 `packages/` (T-P-001)
- `config/`: `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, NodeNext), ESLint preset, Prettier preset.
- `contracts/`: `src/index.ts`, `src/common/`, `src/errors/`, `src/jobs/`, `src/links.ts`, `src/m1/ … src/m5/` (each an `index.ts` with the header `// @provider mX` / `// @consumers …`). Only dependency: `zod`. Porting `04-Contracts/contracts.d.ts`, `Error-Codes.md` and the queue registry into this package is a **separate ticket per provider** (not scaffold).
- `api-client/`: empty package; generation from `openapi.json` arrives with the first endpoint (ADR-007 r15).

### b.6 `infra/compose/` (T-P-007 + T-P-008)
- `compose.yaml`: `web`, `api`, `worker`, `postgres` (`postgres:18-alpine`), `hardhat-node`, one-shot `migrate` (ADR-011 r14).
- `compose.dev.yaml`: bind mounts + hot reload; ports on `127.0.0.1` only (3000, 3001, 5432); profile `tunnel` with the smee client (ADR-011 r15, SET-01).
- `compose.hosted.yaml`: placeholder with a header "Sprint 3, ADR-011 r16 / ADR-012" — not used before then.
- `postgres-init/`: script creating `chainops_migrator` and `chainops_app` from `CHAINOPS_DB_MIGRATOR_PASSWORD` / `CHAINOPS_DB_APP_PASSWORD` (ADR-006 r7).
- Root scripts: `pnpm dev` wraps `docker compose -f infra/compose/compose.yaml -f infra/compose/compose.dev.yaml up`; `pnpm chainops:init` copies `.env.example` to `.env` and generates the per-install secrets with Node `crypto` (Local-Setup §2 step 3).

---

## (c) Scaffold tickets (PROPOSED IDs; the backlog in `07-Development-Plan` is authoritative)

| Ticket | Label | Size | Content | Depends on |
|---|---|---|---|---|
| T-P-000 | platform | S | Owner, no code: branch cleanup (a.1), repository settings, ruleset, labels, milestones, board — `GitHub-Setup-Checklist.md` | — |
| T-P-001 | platform | S | Repo hygiene: a.2 cleanup; LICENSE, NOTICE, README, CONTRIBUTING, SECURITY, `.gitignore`, `.gitattributes`, `.editorconfig`, `.env.example`, root `AGENTS.md`/`CLAUDE.md`, `.claude/settings.json`, `.github/` CODEOWNERS + `module-owners.yml` + PR and issue templates, `docs/predev/`, `docs/requirements/` | T-P-000 |
| T-P-001 | platform | M | Workspace + tooling: root `package.json`, pnpm workspace, turbo, tsconfig, `packages/config`, ESLint (incl. boundaries), Prettier, commitlint, husky, lint-staged, `.nvmrc`; empty `packages/contracts` and `packages/api-client` | T-P-001 |
| T-P-002 | platform | M | API skeleton (b.3) incl. five empty modules with their `AGENTS.md`/`CLAUDE.md` | T-P-001 |
| T-P-004 | platform | M | Web skeleton (b.4) incl. five feature folders with their `AGENTS.md`/`CLAUDE.md` | T-P-001 |
| T-P-007 + T-P-008 | platform | M | Compose + DB (b.6): `pnpm dev`, `pnpm chainops:init`, roles, migrate step, `hardhat-node`, `pnpm db:*` wired to Drizzle | T-P-002 |
| T-P-003 | platform | M | CI (b.2 workflows), then add required checks to the ruleset | T-P-001 (runs fully after T-P-002/d) |

Order: T-P-000 → T-P-001 → T-P-001 → (T-P-002 ∥ T-P-004) → T-P-007 + T-P-008; T-P-003 starts after T-P-001. Each is one PR, ≤ ~600 changed lines (lockfile excluded).
Bootstrap note: until T-P-001 merges there are no hooks and until T-P-003 merges there are no checks; the author follows ADR-030 by hand and the owner reviews. Required checks are added to the ruleset after each has run once (GitHub only offers checks it has seen — ASSUMPTION, check in T-P-003).
Parallel on day 1 (5 Dec): other members run Sprint-1 spikes (`07-Development-Plan/Spikes.md`) and write stand-ins against `contracts.d.ts` in throwaway branches until T-P-002 lands.
