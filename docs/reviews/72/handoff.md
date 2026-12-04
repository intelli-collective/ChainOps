# Review Handoff - #72 build(platform): scaffold pnpm workspace, config package and root files

## 1. Phase
- Ticket: #72 / T-P-001 - scaffold pnpm workspace, config package and root files
- Module: platform (reviewer: lead)
- Developer: trishan-dev
- Development tool: Claude Code (Claude Sonnet 5.5)
- Date: 2026-12-04

## 2. Objective
Create the empty monorepo later tickets build on: workspace, shared TypeScript/ESLint config, commit hooks and root files.

## 3. Implemented
- pnpm workspace, Turborepo, strict tsconfig base, Prettier preset; empty `contracts` and `api-client` packages
- ESLint preset: module boundaries, signer import restriction, `dangerouslySetInnerHTML` ban, with fixture tests
- husky, lint-staged, commitlint with scope list and `Refs #n` rule
- Apache-2.0 LICENSE, NOTICE, README, CONTRIBUTING, SECURITY, hygiene files, `.env.example`; old app files removed
- Outside ticket text (user decision): wildcard `pnpm --filter *` allow rules removed; branch-name wording aligned with ADR-030

## 4. Changed files
```
M	.claude/settings.json
A	.editorconfig
M	.env.example
A	.gitattributes
M	.gitignore
A	.husky/commit-msg
A	.husky/pre-commit
A	.lintstagedrc.json
A	.nvmrc
A	.prettierignore
M	AGENTS.md
M	CONTRIBUTING.md
M	LICENSE
A	NOTICE
M	README.md
A	SECURITY.md
A	commitlint.config.js
M	docs/predev/02-Platform/Local-Setup-and-CI-Outline.md
M	docs/predev/06-AI-Dev-Kit/AGENTS.md
M	docs/predev/06-AI-Dev-Kit/claude-settings.json
A	eslint.config.js
D	neon.ts
D	package-lock.json
M	package.json
A	packages/api-client/package.json
A	packages/api-client/src/index.ts
A	packages/api-client/tsconfig.json
A	packages/config/eslint.boundaries.js
A	packages/config/eslint.preset.js
A	packages/config/package.json
A	packages/config/prettier.preset.js
A	packages/config/test/boundaries.test.js
A	packages/config/ts-js-resolver.cjs
A	packages/config/tsconfig.base.json
A	packages/contracts/package.json
A	packages/contracts/src/common/index.ts
A	packages/contracts/src/errors/index.ts
A	packages/contracts/src/index.ts
A	packages/contracts/src/jobs/index.ts
A	packages/contracts/src/links.ts
A	packages/contracts/src/m1/index.ts
A	packages/contracts/src/m2/index.ts
A	packages/contracts/src/m3/index.ts
A	packages/contracts/src/m4/index.ts
A	packages/contracts/src/m5/index.ts
A	packages/contracts/tsconfig.json
A	pnpm-lock.yaml
A	pnpm-workspace.yaml
A	prettier.config.js
A	tsconfig.json
A	turbo.json
A	packages/config/test/fixtures/** (15 lint fixtures)
```

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-001-repository-tooling.md - r1-r10, r14
- docs/predev/01-Decisions/ADR/ADR-013-licence-apache-2.md - r1-r6
- docs/predev/01-Decisions/ADR/ADR-017-signing-and-nonce.md - r1.2-r1.3
- docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md - r1.3, r2, r3
- docs/predev/06-AI-Dev-Kit/Repository-Scaffold-Spec.md - a.2, b.1, b.5
- docs/predev/02-Platform/Configuration-List.md - sections 1-9, 11
- Requirements: UNAVAILABLE - ticket cites ADRs only
- Not approved / open: private vulnerability reporting is disabled in repository settings

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| install, lint, typecheck pass on a clean clone | Met | fresh clone at b02cdca: `pnpm install --frozen-lockfile`, lint, typecheck PASS (Linux) |
| `updated stuff` rejected by commit-msg hook | Met | `git commit -m "updated stuff"` failed in husky commit-msg |
| importing another module's non-public path fails lint | Met | packages/config/test/boundaries.test.js, `rejects .../forbidden-table.ts` |
| no real secret or URL in `.env.example` | Met | placeholders, localhost and Compose service names only |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| pnpm install --frozen-lockfile | clean clone | PASS | |
| pnpm lint | clean clone | PASS | |
| pnpm typecheck | clean clone | PASS | |
| pnpm test | clean clone | PASS | boundary tests: 11 |
| pnpm build | clean clone | PASS | |
| pnpm exec commitlint | every branch commit | PASS | |
- Coverage: UNAVAILABLE - node:test run without coverage
- Not run, and why: Windows and macOS check (ADR-001 verification), no such machine here; CI, arrives with T-P-003
- Test limitations: boundary tests use a miniature fixture tree without type-aware rules; apps/ do not exist yet

## 8. Known limitations and unfinished items
- `.github/` files: T-P-003 and T-P-013. Root scripts dev, db:*, test:int, test:e2e, openapi:generate, chainops:init: their own tickets
- Signer entry point `@chainops/m1/signer-internal` is lint-restricted but does not resolve yet (T-P-002)
- Dependencies not named by an ADR, approved by the lead: @eslint/js 10.0.1, @types/node 24.19.4
- ASSUMPTION: a local resolver (packages/config/ts-js-resolver.cjs) maps `.js` imports to `.ts`, avoiding a new dependency
- PR exceeds ~600 changed lines (licence, root documents, .env.example, fixtures)
- Open questions for owners: enable private vulnerability reporting

## 9. Git
- Base branch: main
- Base commit SHA: 4ff2418880e154b9be928edbd43b56a96337b2e1
- Implementation branch: 72-scaffold-pnpm-workspace
- Reviewed implementation commit SHA: b02cdca9df25ee99d04613deabd9db8a32ccba22
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/305

## 10. Instructions for Claude's review
- Review range: `4ff2418880e154b9be928edbd43b56a96337b2e1...b02cdca9df25ee99d04613deabd9db8a32ccba22`
- Focus first on: packages/config/eslint.boundaries.js, ts-js-resolver.cjs, .env.example, .claude/settings.json
- Security surfaces touched (A-K from the security invariants): signer boundary lint and secrets hygiene; letters UNAVAILABLE - reviewer to map
- Documentation consistency check needed: yes, branch-name wording and .env.example against Configuration-List
- Commands to re-run: pnpm lint, pnpm typecheck, pnpm test
- Out of scope, don't review: docs/requirements, LICENSE text
