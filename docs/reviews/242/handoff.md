# Review Handoff - #242 artifact summary and project artifacts

## 1. Phase
- Ticket: #242 / F-03b - artifact summary and project artifacts
- Module: M1 Pipeline & Execution (ticket owner: Fazreen, TM4)
- Developer: Fazreen Fathima
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-14

## 2. Objective
A member can open one artifact and see its contract, commit, run and SHA-256, and see every artifact of the project in one list. An outsider gets not found.

## 3. Implemented
- `GET /projects/{projectId}/artifacts`: every run's artifacts, newest run first, cursor paged, with Kind, run and text filters, project totals and the run choices
- `GET /projects/{projectId}/artifacts/{artifactId}`: run, commit, SHA-256, bytecode sizes, and a fresh check of the stored file
- Screens `/artifacts` (grouped by run) and `/artifacts/[artifactId]`
- "View record" on each row of the run's Artifacts tab; the Artifacts navigation item is switched on

## 4. Changed files
- M `apps/api/openapi.json`, `packages/api-client/src/schema.ts` (generated)
- `apps/api/src/modules/m1-pipeline/`: M `application/artifacts-query.service.ts`, M `domain/artifact-schema.ts`, M `infra/artifacts.repository.ts`, M `http/artifacts.controller.int.spec.ts`, A `http/artifacts.schema.ts`, A `http/project-artifacts.controller.ts`, M `pipeline.http.module.ts`
- `apps/web/src/features/m1-pipeline/artifacts/`: A `artifact-screen.tsx`, `problem.tsx`, `project-artifacts-screen.tsx`, `project-artifacts.ts`, `use-project-artifacts.ts`; M `artifacts-dom.spec.mjs`, `artifacts-panel.tsx`, `artifacts.module.css`, `index.ts`, `run-artifacts-screen.tsx`
- M `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/artifacts/page.tsx`, `.../artifacts/[artifactId]/page.tsx`
- M `apps/web/src/shell/feature-availability.ts`, `apps/web/src/shell/navigation.spec.mjs`

## 5. Approved references
- `docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Demo-Tickets.md` - F-03b
- `docs/predev/02-Platform/API-Conventions.md` - API-06, API-15
- `docs/predev/04-Contracts/Permission-Catalogue.md` - row 10 `project.view`
- `docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md` - `/artifacts` routes
- `docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md` - archived projects are readable
- Figma `6290:43883` (list), `6290:44048` (summary), page `6290:39578`
- Not approved / open: LATER-M1-011 (filters, downloads, missing-file behaviour) is still a deferred decision

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| An artifact shows its contract, commit, run and SHA-256 | Met in tests; not run on the live stack | `[AC-M1.5.F02-03]` in the API and DOM specs |
| The project list has every passed run's artifacts | Met in tests; not run on the live stack | `[AC-M1.5.F02-01]`; runs with other outcomes are listed too, with the outcome shown |
| An outsider gets not found | Met | `[TST-09] list and detail answer 404 ...` |
| Match Figma Build Artifacts frames | Partially met | Not browser-checked; parts left out are listed in section 8 |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `vitest run --project integration .../artifacts.controller.int.spec.ts` (in `apps/api`) | artifact routes | PASS 16/16 | Testcontainers; the first attempt failed on a container health timeout, the rerun passed |
| `pnpm test` (in `apps/api`) | API unit | FAIL 1, 594 passed, 2 skipped | `run-log-store.fs.spec.ts` symlink test on Windows; file not touched. Run before the last fix commit |
| web DOM test files from `apps/web/package.json` | web DOM | PASS 186/186 | run before the last fix commit; artifacts DOM spec rerun after it: 17/17 |
| `node --test src/shell/*.spec.mjs .../artifacts.spec.mjs` | web unit | PASS 14/14 | |
| `pnpm test` (in `apps/web`) | web | FAIL | `[#91] drift check` breaks on a `C:\C:\` path on Windows; not touched |
| `pnpm --filter @chainops/api typecheck`, web `typecheck`, web `eslint .` | | PASS | the commit hook also ran typecheck |
| `pnpm lint` | root | FAIL | Prettier flags the git-ignored, generated `apps/web/next-env.d.ts` |
| `pnpm build` (in `apps/web`) | web | PASS | the three artifact routes build |
| `pnpm test:e2e` | | NOT RUN | needs the running stack |
- Coverage: UNAVAILABLE - not collected
- Not run, and why: full `pnpm test:int` (only the changed spec was run); live stack and browser check
- Test limitations: web tests stub the API; symlink behaviour differs on Windows

## 8. Known limitations and unfinished items
- Left out of the Figma frames, stays open on LATER-M1-011: downloads and the JSON, build-info and ABI views; sort controls; the "Grouped by run" selector; the "From approved runs" count, approval text in the run header and the deployment eligibility panel (M4 data); the validation and security evidence block
- A real run stores no artifacts until #210 (build stage) calls `ArtifactIngestService.ingestFromTar`; test with the demo seed (run #128)
- ASSUMPTION: the run filter offers the newest 100 runs that have artifacts
- ASSUMPTION: Hardhat writes `deployedBytecode`; without it no deployed size is shown
- The list response adds `counts` and `runNumbers` beside API-15's `{ items, nextCursor }`
- The list does not re-read files, so only the artifact page and the run tab report a changed file
- Open questions for owners: M1 owner - are the two extra list fields acceptable?

## 9. Git
- Base branch: main
- Base commit SHA: 5672734b4d7e2a7392bd1770792a0a0b2b0c2a89
- Implementation branch: 242-artifact-summary-and-list
- Reviewed implementation commit SHA: 6f0e34a8cbd2b547f796823cb44cfa11f2ad26fd
- Pushed to origin: no
- Working tree at handoff: clean
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `5672734b4d7e2a7392bd1770792a0a0b2b0c2a89...6f0e34a8cbd2b547f796823cb44cfa11f2ad26fd`
- Focus first on: project scoping in `artifacts.repository.ts`, the cursor decode and keyset order, the search pattern escaping
- Security surfaces touched (A-K from the security invariants): permission-checked read routes and artifact reads
- Documentation consistency check needed: no
- Commands to re-run: the artifacts integration spec and the artifacts DOM spec
- Out of scope, don't review: generated `openapi.json` and api-client schema

## Fix round 1 - 2026-12-14
- Previous reviewed SHA: `6f0e34a8cbd2b547f796823cb44cfa11f2ad26fd`; new reviewed SHA: `e2dacf86b4ae0391da58fe515bc788b022b8a586`; same base

| Finding | What changed | Files (in the M1 artifact folders) | Test evidence |
|---|---|---|---|
| R242-01 | The page shows the run's result beside its number | `artifact-screen.tsx`, `project-artifacts.ts` | `an artifact of a failed run says so on its page` |
| R242-02 | Pages of old filters are forgotten | `project-artifacts-screen.tsx` | `undoing a filter starts again at page 1` |
| R242-03 | The page says the file "could not be verified" | `artifact-screen.tsx` | `[AC-M1.5.F02-04]` |
| R242-04 | `cursor` limit raised to 4000 | `artifacts.schema.ts` | `accepts the cursor of the longest non-ASCII source path` |
| R242-05 | Two contracts in one source file, walked one row a page | `artifacts.controller.int.spec.ts` | `pages by cursor without repeating or skipping a row` |

| Command | Result |
|---|---|
| `pnpm typecheck`, `eslint` on the web app and the M1 module | PASS |
| artifacts integration spec + `test/demo-seed-artifacts.int.spec.ts` | PASS 21/21 |
| artifacts DOM spec; shell and artifacts unit specs | PASS 19/19; PASS 14/14 |

- Not fixed: R242-06 (needs a migration; a follow-up for the M1 owner). The run tab keeps its #225 wording for a refused file.

## Fix round 2 - 2026-12-14
- CI `openapi-drift` failed on round 1: the longer `cursor` limit was not regenerated into `apps/api/openapi.json`. One-line generated change; new reviewed SHA: `afa05c9b9e4aafaca7eef73d93bbf8403d43bdc4` (previous `e2dacf86b4ae0391da58fe515bc788b022b8a586`).
