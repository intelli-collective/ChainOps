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
- A	apps/api/src/modules/m1-pipeline/application/github-sync.service.ts
- M	apps/api/src/modules/m1-pipeline/application/installation.int.spec.ts
- M	apps/api/src/modules/m1-pipeline/application/installation.service.ts
- M	apps/api/src/modules/m1-pipeline/application/repositories.service.spec.ts
- M	apps/api/src/modules/m1-pipeline/application/repositories.service.ts
- M	apps/api/src/modules/m1-pipeline/infra/github-repositories.repository.ts
- A	apps/api/src/modules/m1-pipeline/jobs/process-github-event.handler.ts
- M	apps/api/src/modules/m1-pipeline/pipeline.jobs.module.ts
- M	apps/api/src/modules/m1-pipeline/pipeline.module.ts
- M	apps/web/src/features/m1-pipeline/github/github-dom.spec.mjs
- M	apps/web/src/features/m1-pipeline/github/integrations-screen.tsx

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-018-github-integration-security.md - rules 1.1, 3, 4
- docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md - rule 11
- docs/predev/04-Contracts/Jobs-and-Events.md - queue `m1.process-github-event`, audit rows 1-2
- Not approved / open: suspension audit cause; project Settings tab (below)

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
| pnpm --filter @chainops/api test | unit | FAIL then PASS on rerun | 1171/1172; one run-sandbox timing test passed alone (40/40). Before the last two commits |
| vitest --project integration m1-pipeline app-wiring | M1 | PASS | 302 passed, 7 skipped |
| node --test github*.spec.mjs | web GitHub | PASS | 29/29 |
| pnpm --filter @chainops/web test | web | FAIL | token drift test [#91] fails (loader error, styles untouched); later suites did not run |
| pnpm test:e2e | all | NOT RUN | stack not started |
- Coverage: UNAVAILABLE - not collected
- Not run, and why: e2e and manual "How to test" steps need the running stack and a GitHub App
- Test limitations: GitHub is stubbed

## 8. Known limitations and unfinished items
- Suspension changes nothing stored: the audit catalogue has no cause for it (ASSUMPTION)
- A repository restored by the job is audited as `m1.github.connected` with a system actor (ASSUMPTION: the catalogue lists a user actor)
- Figma 6290:46226 (project Settings > Integrations) is not built; that page is still a placeholder
- Open questions for owners: is the project Settings tab part of #159?

## 9. Git
- Base branch: main
- Base commit SHA: ff53a99fdbfdc7b59edc6cbe3fdf4e1355cb28d0
- Implementation branch: 159-repair-broken-github-connection
- Reviewed implementation commit SHA: 9b08e561a609183b33d67c103df4add66b732511
- Pushed to origin: no
- Working tree at handoff: unrelated local files only (infra/compose/compose.dev.yaml, two PDFs, CODEBASE-GUIDE.md, docs/reviews/547/)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `ff53a99fdbfdc7b59edc6cbe3fdf4e1355cb28d0...9b08e561a609183b33d67c103df4add66b732511`
- Focus first on: github-sync.service.ts, process-github-event.handler.ts, the reconnect path in installation.service.ts
- Security surfaces touched (A-K): webhook processing, GitHub installation linking
- Documentation consistency check needed: yes, audit catalogue actor for `m1.github.connected`
- Commands to re-run: M1 integration tests, github*.spec.mjs
- Out of scope, don't review: the local files listed in section 9
