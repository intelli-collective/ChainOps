# Review Handoff - #81 feat(web): add Next.js app skeleton with route groups

## 1. Phase
- Ticket: #81 / T-P-004 - feat(web): add Next.js app skeleton with route groups
- Module: platform (reviewer: lead or backup)
- Developer: Dulmina03
- Development tool: Claude Code (Claude Opus 5.5)
- Date: 2026-12-04

## 2. Objective
Create `apps/web` with the App Router groups and folders from ADR-003, so that module owners can add screens in their own `features/` folder.

## 3. Implemented
- `@chainops/web` package: Next.js 16.5.0, React 19.3.1, pinned exactly (ADR-003 r1)
- `(public)` and `(auth)` route groups plus every ADR-003 r6 route as a placeholder `page.tsx` that renders only a heading (47 pages)
- `src/features/m1-pipeline` … `m5-platform`, each with `index.ts`, `AGENTS.md` and `CLAUDE.md` (text from Repository-Scaffold-Spec §b.4)
- `src/shell/` (M5) and `src/lib/` (lead) placeholders
- `next.config.ts`: `/api/:path*` rewrite to `CHAINOPS_API_INTERNAL_URL` (default `http://localhost:3001`); `agentRules: false` and `experimental.agentUpgrade: false` so that `next dev` does not write its own `AGENTS.md`
- `tsconfig.json` extends the base config, with the overrides Next needs (Bundler resolution, DOM lib, `jsx`)
- `apps/web/.gitignore` ignores the generated `next-env.d.ts`

## 4. Changed files
```
A	apps/web/.gitignore
A	apps/web/next.config.ts
A	apps/web/package.json
A	apps/web/tsconfig.json
A	apps/web/src/app/layout.tsx
A	apps/web/src/app/**/page.tsx            (47 files, routes of ADR-003 r6)
A	apps/web/src/features/m{1..5}-*/{AGENTS.md,CLAUDE.md,index.ts}   (15 files)
A	apps/web/src/lib/index.ts
A	apps/web/src/shell/index.ts
M	pnpm-lock.yaml
```

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md - r1 (Next 16 pinned), r3 (same-origin rewrite), r6 (route layout), r7 (folder ownership)
- docs/predev/02-Platform/Repository-Structure.md - §5 `apps/web` tree
- docs/predev/06-AI-Dev-Kit/Repository-Scaffold-Spec.md - §b.4 (feature `AGENTS.md`/`CLAUDE.md` content)
- docs/predev/02-Platform/Configuration-List.md - `CHAINOPS_API_INTERNAL_URL`
- Requirements: UNAVAILABLE - ticket cites ADR rules only
- Not approved / open: Scaffold-Spec §b.4 feature-file text is labelled PROPOSED

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| `pnpm --filter web build` passes | Met | command run, "Compiled successfully", all 47 routes listed |
| `/` renders a placeholder | Met | `next dev` + `curl localhost:3000/` → `<h1>Home</h1>` |
| `/api/v1/health` from the web dev server reaches the api | Not verified | no API exists yet (#79). The rewrite is active: `GET /api/v1/health/live` on :3000 was proxied, and the dev log shows `Failed to proxy http://localhost:3001/api/v1/health/live … ECONNREFUSED` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| pnpm install | workspace | PASS | adds next, react, react-dom, @types/react(-dom) |
| pnpm lint | workspace (incl. prettier --check) | PASS | |
| pnpm typecheck | workspace | PASS | |
| pnpm test | workspace | PASS | config package tests only; web has no unit tests yet |
| pnpm --filter web build | apps/web | PASS | |
| next dev + curl `/`, a nested project route, `/api/v1/health/live` | apps/web | PASS | `/api` → 500 from the proxy because :3001 is down (expected) |
- Coverage: UNAVAILABLE - no unit tests in this ticket
- Not run, and why: CI (T-P-003 not merged); Playwright smoke test (out of ticket scope, T-P-018); Compose run (T-P-007)
- Test limitations: manual dev-server check only

## 8. Known limitations and unfinished items
- AC 3 must be checked once #79 (api) merges; T-P-007 Compose sets `CHAINOPS_API_INTERNAL_URL=http://api:3001`
- ADR-003 Verification asks for a test that every `links.*` helper maps to a route in `src/app`; `links.ts` comes in #82, so that test goes there
- Scaffold-Spec §b.4 also lists `e2e/` with Playwright; it is left to T-P-018 because the ticket scope does not list it
- Feature `CLAUDE.md` imports `apps/api/src/modules/<mX>/AGENTS.md`, which does not exist until #79; the import is a no-op until then
- Scaffold-Spec's CODEOWNERS draft uses `features/m1/` while Repository-Structure §5 and the ticket use `features/m1-pipeline/`; #89 should use the latter
- Owner placeholders `<GITHUB_USER_Mx>` copied as written in the spec (no names invented)
- Open questions for owners: is turning off Next's generated `AGENTS.md` (`agentRules: false`) acceptable to the lead?

## 9. Git
- Base branch: main
- Base commit SHA: 237c0312693ca6027a07d52790e55868510d6be5
- Implementation branch: 81-add-nextjs-app-skeleton
- Reviewed implementation commit SHA: 20d1e9d5615c6531e87eec404d2563df47e48a88
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/308

## 10. Instructions for Claude's review
- Review range: `237c0312693ca6027a07d52790e55868510d6be5...20d1e9d5615c6531e87eec404d2563df47e48a88`
- Focus first on: `apps/web/next.config.ts` (rewrite target, agent-file switches), `apps/web/tsconfig.json`, route list vs ADR-003 r6
- Security surfaces touched (A-K from the security invariants): none (no secrets, no `NEXT_PUBLIC_*` variables)
- Documentation consistency check needed: yes - feature folder names (CODEOWNERS draft vs Repository-Structure §5)
- Commands to re-run: pnpm lint, pnpm typecheck, pnpm --filter web build
- Out of scope, don't review: pnpm-lock.yaml contents

## Fix round 1
- Previous reviewed SHA: 20d1e9d5615c6531e87eec404d2563df47e48a88; new reviewed SHA: 4eeb523e157d88ba3b43baa4f375017d19bb1ba3
- Base unchanged (237c0312693ca6027a07d52790e55868510d6be5); fix squashed into the code commit, so compare with `git range-diff 237c031..20d1e9d 237c031..4eeb523`

| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R81-01 | Web build outputs declared for Turborepo | apps/web/turbo.json (new) | `pnpm build`, `rm -rf apps/web/.next`, `pnpm build` → `cache hit` and `apps/web/.next/BUILD_ID` restored |
| R81-02 | AC 3 status: Met (web side). A stand-in on :3001 received `/api/v1/health/live` with the path kept (review §6); real API re-check stays with #79 / T-P-007 | this section | docs/reviews/81/review.md §6 |

- Commands re-run: pnpm build (twice, cache restore) PASS; pnpm lint PASS; pnpm typecheck PASS
- Findings not fixed: none
