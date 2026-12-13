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

## Fix round

- **Previous reviewed SHA:** `1a85a12`
- **New reviewed SHA:** `56c9cc0`
- **Fix commits:**
  - `c6deadd` `fix(m2): fail with 503 on gate or options outage and enforce passed run`
  - `56c9cc0` `fix(m2): page wizard runs, show disabled rows, and scope options errors`
- **Changed files in fix round:**
  - `apps/api/src/modules/m2-deployment/application/wizard-query.service.ts`
  - `apps/api/src/modules/m2-deployment/application/wizard-query.service.spec.ts`
  - `apps/api/src/modules/m2-deployment/http/deployments-wizard.controller.int.spec.ts`
  - `apps/web/src/features/m2-deployment/wizard/wizard.ts`
  - `apps/web/src/features/m2-deployment/wizard/wizard-api.ts`
  - `apps/web/src/features/m2-deployment/wizard/use-deploy-wizard.ts`
  - `apps/web/src/features/m2-deployment/wizard/deploy-wizard.tsx`
  - `apps/web/src/features/m2-deployment/wizard/wizard.spec.mjs`
  - `apps/web/src/features/m2-deployment/wizard/wizard-dom.spec.mjs`
- **Findings addressed:**
  - `R209-03`: Gate rejections throw `UnavailableError` (503 `PLATFORM_UNAVAILABLE`); failed gate `Result`s are returned directly instead of `POLICY_BLOCKED`.
  - `R209-07`: Rejections from `artifacts.listForRun` / `environments.listForProject` throw `UnavailableError` (503); failed `getBalance` stays `balanceWei: null`.
  - `R209-08`: Server sets `allowed: false` on both targets if run is not `status === "finished" && outcome === "passed"`, preserving gate `denialReasons`.
  - `R209-04`: Run list pages via `nextCursor` + `"Load more"` button; eligibility is requested per page (`<= 25` IDs) so earlier pages stay cached without flickering.
  - `R209-05`: Non-eligible runs render as disabled rows (`"Not a release branch (NOT_RELEASE_BRANCH)"`, `"Run not finished"`, `"Run not passed"`); eligibility is requested only for `main` + `finished` + `passed` runs.
  - `R209-06`: Options errors render inside Step 1's artifact section or Step 2's environment section while keeping the run table and Back button usable.
  - `R209-10`: Step 1 hint updated to `"Only approved runs can be selected. Approval is recorded on the run in Approvals."`.
  - `R209-12`: Tests proving `AC-M4.5.F03-02`, `-03`, `-06` now start with those IDs.
- **Verification & real results:**
  - `pnpm --filter @chainops/api lint`: **PASS** (0 errors, 0 warnings)
  - `pnpm --filter @chainops/web lint`: **PASS** (0 errors, 0 warnings)
  - `pnpm typecheck`: **PASS** (7/7 packages)
  - `pnpm test`: **PASS** (7/7 packages; `@chainops/api` 69 files / 540 tests; `@chainops/web` passed including 5 tests in `wizard.spec.mjs` and 3 tests in `wizard-dom.spec.mjs`)
  - `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/http/deployments-wizard.controller.int.spec.ts`: **PASS** (1 file / 4 tests)
  - `pnpm openapi:generate`: **PASS** (0 diff)
- **Acceptance criteria (from `#209`):**
  - Only approved runs are offered — **Met (unit/DOM/int with stand-ins)**; **Not verified on running app** (`R209-01`, `R209-02`).
  - A blocked choice explains why — **Met (unit/DOM/int with stand-ins)**; **Not verified on running app** (`R209-01`, `R209-02`).
  - An auto-approved run cannot target Sepolia — **Met (unit/DOM/int with stand-ins)**; **Not verified on running app** (`R209-01`, `R209-02`).
  - `[#209]` Table test: Approved/System allows Local only; Rejected blocks every target; non-main -> `NOT_RELEASE_BRANCH` — **Not met** (belongs to C-013 gate, pending `R209-01`).
  - `[#209]` Contract suites pass — **Not met** (only stand-in side runs, pending `R209-01`).
  - `[#214]` Match the Figma Release (CD) Pipelines wizard frames — **Met (code + DOM tests; Message and Size columns omitted as noted)**.
  - `[#214]` Non-eligible runs are shown disabled with the reason — **Met** (`wizard.spec.mjs`, `wizard-dom.spec.mjs`).
- **Notes:**
  - `ASSUMPTION`: non-eligible runs are shown disabled (`[#214]`, ADR-027 5.2), not hidden as `LATER-M2-002` suggests.
  - `OPEN`: who builds the deployment gate (`R209-01`).
  - `OPEN`: no link to `/deployments/new` yet (`R209-09`).

## Rebase onto main (2026-12-13)

- **Old base / reviewed SHA:** `6afc260` / `56c9cc0`
- **New base / reviewed SHA:** `b4b684f` / `8c905e2`
- **Conflict:** `apps/web/package.json` only (test file list and import aliases); both sides kept.
- **Re-run after the rebase:** `pnpm typecheck`, `pnpm test` (api 540, web 125), `pnpm build` and the wizard integration spec (4/4) PASS. `pnpm lint` fails at the root only, on an untracked local file under `.github/modernize/.runtime/`.
