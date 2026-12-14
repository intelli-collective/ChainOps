# ADR-001 — Repository, package manager, Node, TypeScript, lint and hooks

Status: Accepted (owner, 2026-12-03, Gate 1) · **Amended by ADR-029 (3 Dec 2026)** · **Amended by ADR-030 (4 Dec 2026): rules 10–12, Git workflow** · **Amended 14 Dec 2026 (#469): rule 11, partial-delivery references**

Terms used here:
- **Monorepo**: one Git repository that holds all apps and shared packages.
- **Workspace**: a folder inside the monorepo with its own `package.json` (an app or a package).
- **Pin exactly**: write `"1.2.3"` in `package.json`, never `"^1.2.3"` or `"~1.2.3"`.
- **Boundary rule**: a lint rule that fails when code imports a file it is not allowed to import.

## Context
- One codebase that runs with `docker compose up` (services `web`, `api`, `worker`, `postgres`, `hardhat-node`) and as a team-hosted instance. Modules M1–M5 are ownership slices, not microservices (DECIDED, master prompt §1.3; S-CTX).
- Five members, five AI agents, working in parallel on Windows, macOS or Linux with Docker Desktop (DECIDED, master prompt §3.1).
- Git workflow: **ADR-030** (owner, 4 Dec): `main` only, one branch per ticket from `main`, Conventional Commits on every commit, rebase and merge, `Closes #<n>` (or `Refs #<n>` for approved partial delivery), module owner reviews every PR of their module.
- Gate 1: backend NestJS 12 [Gate1 OQ-01, 2026-12-03]; frontend Next.js 16 [Gate1 OQ-02]; runner images per Node major 22/24/26, default 24 [Gate1 OQ-14]; contract changes need CODEOWNERS routing plus a required CI check that both named owners approved [Gate1 OQ-40]; licence Apache-2.0 [Gate1 OQ-07].
- Requirements served: SYS-003, NFR-011, FR-M1-032, FR-M1-072, FR-M1-073, NFR-002, NFR-018, FR-M5-080, FR-M1-070, DEC-M1-001, DEC-M5-009.

## Decision
1. **Layout.** One monorepo. Workspaces:
   - `apps/web` — Next.js 16 frontend (ADR-003).
   - `apps/api` — NestJS 12 backend with **two entry points**: `src/main.ts` (HTTP API) and `src/worker.ts` (worker, no HTTP server). Compose services `api` and `worker` run the same image with different commands (ADR-002 rule 9). There is **no** separate `apps/worker` workspace.
   - `packages/contracts` — cross-module TypeScript interfaces, shared enums, Zod schemas, error codes, job payload schemas, link builders. One sub-folder per provider module (`m1/`, `m2/` …) so CODEOWNERS can name the provider.
   - `packages/api-client` — typed HTTP client for the browser (toolchain in ADR-007).
   - `packages/config` — shared `tsconfig.base.json`, ESLint and Prettier presets.
   - `docker/runner/` — run-sandbox image sources (content in ADR-015).
   - `infra/compose/` — Compose files (content in ADR-011).
   - `docs/predev/` — this pack.
   - `packages/ui` is LATER (frontend foundation backlog).
   The exact tree is in `02-Platform/Repository-Structure.md`.
2. **Package manager.** pnpm 12 workspaces, version pinned in the root `package.json` `packageManager` field and enabled with Corepack. Turborepo 2.11 runs `lint`, `typecheck`, `test`, `build` with caching.
3. **Dependency pinning.** Every dependency pinned exactly. `pnpm-lock.yaml` committed. CI installs with `pnpm install --frozen-lockfile`. Dependabot: security updates only; version bumps are deliberate PRs.
4. **Common commands** (root): `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:check`. All members use these names.
5. **Node.js.** Node 24 LTS for `web`, `api` and `worker`. Pinned exactly in `.nvmrc`, in every `package.json` `engines.node`, and in Docker base images `node:24-<debian>-slim` (multi-arch amd64 + arm64). Revisit Node 26 at the start of semester 2 (new ADR). The run-sandbox Node versions are separate (22/24/26, default 24 — ADR-015).
6. **TypeScript.** `typescript@6.0.3` pinned. ESM everywhere (`"type": "module"`, `module` and `moduleResolution` = `NodeNext`). Shared base config with `strict: true`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, plus `experimentalDecorators` and `emitDecoratorMetadata` in `apps/api` (NestJS dependency injection needs them). TypeScript 7 (`tsgo`) is not used now; it may be added later as an extra fast type-check only after a spike proves decorator-metadata support.
7. **No `any`** without an `// eslint-disable-next-line … -- <reason>` comment.
8. **Lint and format.** ESLint 10 flat config with typescript-eslint (type-aware rules, including `no-floating-promises` and `no-misused-promises`) and Prettier 3 (defaults, `printWidth: 100`).
9. **Module boundaries, machine-checked.** `eslint-plugin-boundaries` enforces:
   - `apps/api/src/modules/<mX>/**` may import: its own files, `packages/contracts`, `apps/api/src/platform/**`, and **only the `public/` folder** of another module (`modules/<mY>/public/**`).
   - Importing another module's `http/`, `jobs/`, `domain/` or `infra/` (including its Drizzle table files) fails CI.
   - `apps/web` may import `packages/contracts` and `packages/api-client`, never `apps/api`.
   - `packages/contracts` imports nothing from `apps/*`.
   dependency-cruiser may be added in CI later if the ESLint rule proves too slow (LATER).
10. **Commit hooks.** husky 9.1.7 + lint-staged: pre-commit runs Prettier and ESLint on staged files; `commit-msg` runs commitlint (`@commitlint/config-conventional` 21.3.0, scopes from ADR-030 rule 2.1). CI re-checks every PR commit (ADR-030 rule 7.1).
11. **PR checks** (wired in CI, ADR-011, ADR-030 rule 7): `pr-title` — the title must match `<type>(<scope>): <description>` with the ADR-030 rule 2.1 types and scopes; `pr-body` — the body must contain `Closes #<n>` (final delivery) or `Refs #<n>` (approved partial delivery), per ADR-030 rule 4.1; `commitlint` and `commit-hygiene` on every commit.
12. **CODEOWNERS** (file `.github/CODEOWNERS`):
    - `packages/contracts/src/<mX>/**` → owner of module X (provider). Consumers are added as reviewers through the PR template rule; the required "both owners approved" CI check is defined in ADR-011 (IMP-C-044) [Gate1 OQ-40].
    - `apps/api/db/migrations/**` → lead (M1) + owner of the module the migration touches (ADR-004).
    - `apps/api/src/platform/**` → lead (M1).
    - `apps/api/src/modules/<mX>/**` and `apps/web/src/features/<mX>/**` → owner of module X.
    - CODEOWNERS lists only the lead paths, owned by the lead (ADR-030 rule 5.3, amended 2026-12-04).
    - Names are placeholders until filled: `<GITHUB_USER_M1>` … `<GITHUB_USER_M5>`.
13. **Run-sandbox image location.** `docker/runner/` in this monorepo, built and published by the same CI. One image per Node major (22, 24, 26) for amd64 and arm64 [Gate1 OQ-14]; Dockerfile content is ADR-015.
14. **Licence files.** `LICENSE` (Apache-2.0) and `NOTICE` in the first commit [Gate1 OQ-07; ADR-013].

Accepts: IMP-X-001, IMP-X-002, IMP-X-003, IMP-X-004, IMP-X-005, IMP-X-006, IMP-X-007, IMP-X-008

## Options considered
- Separate `apps/worker` workspace (X-001 B): would force all module code into per-module packages and double build configs. Rejected: one Nest build gives one DI graph for api and worker.
- Polyrepo (X-001 C): breaks "one codebase" and shared contracts. Rejected.
- npm workspaces (X-002 B): lenient about undeclared dependencies, slower. Nx (C): too heavy for five students. Yarn Berry (D): no advantage over pnpm here.
- Node 26 (X-003 B): newest; less ecosystem history. Node 22 (C): shortest remaining support.
- TypeScript 7 now (X-004 B): no programmatic API yet, so typescript-eslint and Nest 12 schematics cannot use it; decorator-metadata support unverified.
- CommonJS backend (X-004 C): works, but Nest 12 ships ESM and makes Vitest the default for ESM.
- Biome (X-005 B): fast, but fewer type-aware rules and no mature boundary plugin. ESLint without a boundary plugin (C): boundaries by review only; five AI agents would drift.
- lefthook (X-006 B): fine, no gain. CI only (C): slower feedback.
- Separate runner repository (X-008 B): versions drift from the worker that launches it.

## Consequences
- Positive: every agent puts files in the same places and runs the same commands. The most important cross-module rule (only `public/` imports) fails CI instead of relying on review.
- Positive: exact pins make builds reproducible across five laptops and CI.
- Negative: exact pins mean security patches need deliberate PRs. Type-aware ESLint is slower than Biome.
- Negative: ESM + decorators needs a test transform that keeps decorator metadata (spike in ADR-010).
- Follow-ups: exact scaffold files (Phase 4, `06-AI-Dev-Kit/Repository-Scaffold-Spec.md`); CI wiring (ADR-011); Node 26 review (semester 2, LATER); optional `tsgo` spike (LATER).

## Security notes
- Exact pins and a frozen lockfile reduce supply-chain drift. Dependabot security alerts stay on.
- The boundary rule is also a security control: no module can import M1's signer or another module's tables except through declared `public/` facades (signer caller restriction, ADR-017).
- Hooks can be skipped with `--no-verify`; CI is the authority.
- No secrets in the repository; `.env` is git-ignored and `.env.example` holds placeholders only (ADR-009).

## Verification
- Scaffold PR: `pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm build` passes on Linux CI; one member confirms on Windows and one on macOS.
- A deliberate test import `modules/m2-deployment/... → modules/m4-governance/infra/...` makes `pnpm lint` fail.
- PR-title check rejects `Add stuff` and accepts `feat(m1): verify webhook signatures`.

## Sources
- pnpm 12.25.1 — https://www.npmjs.com/package/pnpm (checked 2026-12-02)
- turbo 2.11.13 — https://www.npmjs.com/package/turbo (checked 2026-12-02)
- Node.js LTS lines 22/24/26, latest v24.23.0, Node 20 EOL — https://nodejs.org/en/about/previous-releases, https://nodejs.org/en/about/eol (checked 2026-12-02)
- pg-boss 12.40.1 needs Node ≥ 22.12 — https://www.npmjs.com/package/pg-boss (checked 2026-12-02)
- Nest 12 Node requirements, ESM packages, `@nestjs/schematics` v12 requires TypeScript 6 — https://docs.nestjs.com/migration-guide (checked 2026-12-02)
- typescript 6.0.3 (latest 7.0.2) — https://www.npmjs.com/package/typescript; TS 7 "does not ship with an API" — https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ (checked 2026-12-02)
- typescript-eslint 8.74.0 peer `typescript >=4.8.4 <6.1.0`; eslint 10.16.0; prettier 3.10.1; eslint-plugin-boundaries 7.4.5; dependency-cruiser 18.9.0; @biomejs/biome 2.6.9 — npm registry (checked 2026-12-02)
- husky 9.1.7, lint-staged 17.6.3, lefthook 2.2.4 — npm registry (checked 2026-12-02)
- Discovery: `01-Decisions/discovery/P1-Platform-and-Data.md` IMP-X-001…008.
- ASSUMPTION: Node 24 support ends about April 2028 (derived from the 30-month LTS rule). If it ends earlier, the Node 26 review moves forward.
