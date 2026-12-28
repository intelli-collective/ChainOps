# Review Handoff - #159 repair a broken GitHub connection

## 1. Phase
- Ticket: #159 / P-14 - see and repair a broken GitHub connection
- Module: M1 Pipeline & Execution
- Developer: Trishan
- Development tool: Claude Code (Sonnet 5.6)
- Date: 2026-12-28

## 2. Objective
Record a lost GitHub connection from installation webhooks, show it, and let a reconnect restore runs.

## 3. Implemented
- `m1.process-github-event` handler that syncs stored state with GitHub's live state
- Reconnect restores repositories the sync disconnected
- Repository listing reads every page; a rate-limit 403 is not treated as revoked
- Integrations card shows Disconnected with "Reconnect on GitHub"

## 4. Changed files
- A	apps/api/src/modules/m1-pipeline/application/github-sync.int.spec.ts
- A	apps/api/src/modules/m1-pipeline/application/github-sync.service.spec.ts
- A	apps/api/src/modules/m1-pipeline/application/github-sync.service.ts
- M	apps/api/src/modules/m1-pipeline/application/installation.int.spec.ts
- M	apps/api/src/modules/m1-pipeline/application/installation.service.ts
- M	apps/api/src/modules/m1-pipeline/application/repositories.service.spec.ts
- M	apps/api/src/modules/m1-pipeline/application/repositories.service.ts
- M	apps/api/src/modules/m1-pipeline/http/webhook.controller.int.spec.ts
- M	apps/api/src/modules/m1-pipeline/infra/github-repositories.repository.ts
- A	apps/api/src/modules/m1-pipeline/jobs/process-github-event.handler.ts
- M	apps/api/src/modules/m1-pipeline/pipeline.jobs.module.ts
- M	apps/api/src/modules/m1-pipeline/pipeline.module.ts
- M	apps/api/src/platform/db/database.int.spec.ts
- M	apps/web/src/features/m1-pipeline/github/github-dom.spec.mjs
- M	apps/web/src/features/m1-pipeline/github/integrations-screen.tsx
- M	docs/predev/04-Contracts/Jobs-and-Events.md

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-018-github-integration-security.md - rules 1.1, 3, 4
- docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md - rule 11
- docs/predev/04-Contracts/Jobs-and-Events.md - queue `m1.process-github-event`, audit rows 1-2
- Not approved / open: suspension audit cause

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Uninstall shows Disconnected | Partially met | github-sync.int.spec, github-dom.spec; not run against real GitHub |
| Reconnect and push: a run starts | Partially met | installation.int.spec "[AC-#159] reconnecting"; real push not run |
| Same event twice changes nothing (TST-08) | Met | github-sync.int.spec, first test |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| pnpm typecheck / pnpm lint | all | PASS | |
| vitest --project integration m1-pipeline app-wiring | M1, final commit | PASS | 304 passed, 7 skipped; the full test:int row below predates this commit |
| pnpm --filter @chainops/api test | unit | PASS | 1177/1177 |
| pnpm --filter @chainops/api test:int | all | FAIL | database.int.spec [#99 AC3] and both [DB-37] fail on the full run here and on clean main; one branch run also failed a tenancy [BR-024] test, not seen in the other runs |
| vitest --project integration database | that file | PASS | 23/23 |
| node --test (second half of the web `test` script) | web | PASS | 358 + 124 |
| node --test src/styles/tokens.spec.mjs | web tokens | FAIL | 10/11, [#91] drift check, module loader error; styles untouched |
| pnpm test:e2e | all | NOT RUN | stack not started |
- Coverage: UNAVAILABLE - not collected
- Not run, and why: e2e and the manual "How to test" steps need the running stack and a GitHub App
- Test limitations: GitHub is stubbed

## 8. Known limitations and unfinished items
- Suspension changes nothing stored: the audit catalogue has no cause for it (ASSUMPTION)
- A restore made by the job is audited as `m1.github.connected` with a system actor; the lead approved adding that actor to the catalogue on 2026-12-28
- Figma 6290:46226 (project Settings > Integrations) is moved to a follow-up with #179 (lead, 2026-12-28); that page is still a placeholder
- Open questions for owners: none

## 9. Git
- Base branch: main
- Base commit SHA: ff53a99fdbfdc7b59edc6cbe3fdf4e1355cb28d0
- Implementation branch: 159-repair-broken-github-connection
- Reviewed implementation commit SHA: afa6d0c3529b3df07edb582b1ab2baac662c2a90
- Pushed to origin: no
- Working tree at handoff: unrelated local files only (infra/compose/compose.dev.yaml, two PDFs, CODEBASE-GUIDE.md, docs/reviews/547/)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `ff53a99fdbfdc7b59edc6cbe3fdf4e1355cb28d0...afa6d0c3529b3df07edb582b1ab2baac662c2a90`
- Focus first on: github-sync.service.ts, process-github-event.handler.ts, the reconnect path in installation.service.ts
- Security surfaces touched (A-K): UNAVAILABLE - letters not looked up; webhook processing and GitHub installation linking
- Documentation consistency check needed: yes, audit catalogue row 1 changed
- Commands to re-run: M1 integration tests, github*.spec.mjs
- Out of scope, don't review: the local files listed in section 9
