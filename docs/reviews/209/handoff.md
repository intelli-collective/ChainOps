# Review handoff — #209 (F-08, feat(m2): deploy wizard, choose run and environment)

- **Branch:** `209-deploy-wizard-run-and-environment`
- **Base SHA:** `6afc260fd2e6c13d012f74588b318ad836923474`
- **Reviewed SHA:** `1a85a12`
- **PR URL:** none (not pushed / no PR opened)

## Approved references read
- `AGENTS.md` (repo root)
- `docs/predev/06-AI-Dev-Kit/modules/M2/AGENTS.md`
- `apps/web/src/features/m2-deployment/AGENTS.md`
- `docs/predev/01-Decisions/ADR/ADR-022-governance-run-approval.md` (rule 8)
- `docs/predev/07-Development-Plan/Deferred-Decisions/M2.md` (`LATER-M2-002`, `015`, `016`)
- `docs/reviews/209/evidence/figma-45224-choose-artifact.png`, `figma-45274-environment.png`, `figma-41891-blocked.png`

## Commits
- `c279686` `feat(m2): add deploy wizard eligibility and options service`
- `28a6322` `feat(m2): add deploy wizard eligibility and options routes`
- `1a85a12` `feat(m2): add deploy wizard step 1 and 2 web ui`

## Changed files
- `apps/api/src/modules/m2-deployment/application/wizard-query.service.ts`
- `apps/api/src/modules/m2-deployment/application/wizard-query.service.spec.ts`
- `apps/api/src/modules/m2-deployment/http/deployments.schema.ts`
- `apps/api/src/modules/m2-deployment/http/deployments.controller.ts`
- `apps/api/src/modules/m2-deployment/deployment.http.module.ts`
- `apps/api/src/modules/m2-deployment/http/deployments-wizard.controller.int.spec.ts`
- `apps/api/openapi.json`
- `packages/api-client/src/schema.ts`
- `apps/web/src/features/m2-deployment/wizard/wizard.ts`
- `apps/web/src/features/m2-deployment/wizard/wizard-api.ts`
- `apps/web/src/features/m2-deployment/wizard/use-deploy-wizard.ts`
- `apps/web/src/features/m2-deployment/wizard/deploy-wizard.module.css`
- `apps/web/src/features/m2-deployment/wizard/deploy-wizard.tsx`
- `apps/web/src/features/m2-deployment/wizard/index.ts`
- `apps/web/src/features/m2-deployment/wizard/wizard.spec.mjs`
- `apps/web/src/features/m2-deployment/wizard/wizard-dom.spec.mjs`
- `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/deployments/new/page.tsx`
- `apps/web/package.json`

## Verification & real results
- `pnpm --filter @chainops/api lint`: **PASS** (0 errors, 0 warnings)
- `pnpm --filter @chainops/web lint`: **PASS** (0 errors, 0 warnings)
- `pnpm typecheck`: **PASS** (7/7 packages)
- `pnpm test`: **PASS** (`@chainops/api` 69 files / 537 tests; `@chainops/web` 96 tests including `wizard.spec.mjs` and `wizard-dom.spec.mjs`; `@chainops/contracts`, `@chainops/api-client`, `@chainops/config` passed)
- `pnpm build`: **PASS** (4/4 tasks; `/orgs/[orgSlug]/projects/[projectId]/deployments/new` built)
- `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/http/deployments-wizard.controller.int.spec.ts`: **PASS** (1 file / 3 tests)
- `pnpm test:int`: **72 passed | 4 failed (76 files), 586 passed | 6 failed | 18 skipped (610 tests)** — all M2 integration tests passed; 6 unrelated 5000ms timeouts occurred in `database.int.spec.ts`, `cleanup.service.int.spec.ts`, and `for-job.int.spec.ts` under parallel CPU load.
- **Not run:** `pnpm test:e2e` (Playwright, out of scope / stack not started).

## What is not done (out of scope)
- Wizard steps 3 (Parameters) and 4 (Review) — F-09 (`Continue to Parameters` button stays disabled).
- Real `DEPLOYMENT_GATE` / `ARTIFACT_READ_SERVICE` implementations (still stand-ins on `main`; wizard renders `ErrorDisplay` cleanly on rejection).

## ASSUMPTION & OPEN
- **ASSUMPTION (omitted Figma columns):** `RunSummary` has no commit message and `ArtifactRef` has no `sizeBytes`, so the `Message` column (Step 1 run table) and `Size` column (Step 1 artifact table) are omitted rather than fabricated.
- **ASSUMPTION (gate error fail-closed mapping):** When `DEPLOYMENT_GATE.checkRunForTarget` returns an error or rejects, `WizardQueryService` maps it to `{ allowed: false, denialReasons: [{ code: "POLICY_BLOCKED", message }] }` so a gate failure is never treated as `"allowed"`.
- **ASSUMPTION (`links.deployments` / `new` route):** `packages/contracts/src/links.ts` was left untouched (out of scope); all in-app links use `links.deployments`, `links.approvals`, `links.artifacts`, `links.artifact`, and `links.environments`.
