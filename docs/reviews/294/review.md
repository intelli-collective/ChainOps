# Claude Review - #294 Project dashboard (part 1 of 2)

## 1. Phase and reviewed revision
- Handoff: docs/reviews/294/handoff.md
- Module / developer / tool: M5 (adds a read to M1) / Fazreen Fathima / Claude Code (Sonnet 5.5)
- Review range: c8f59f4d...96f0f2a7 (branch 294-project-dashboard, PR https://github.com/intelli-collective/ChainOps/pull/537, draft)
- Revision check: handoff matches the code. `merge-base origin/main 96f0f2a7` = `c8f59f4d`; `git diff --name-status` gives the same 25 files as handoff section 4; `git diff --stat 96f0f2a7 a2960c65` shows only `docs/reviews/294/handoff.md`. No AI trailers in the six commits; all carry `Refs #294`; one author.
- Reviewer: Claude (Sonnet 5.5), 2026-12-23. **Not independent:** the same model and session wrote this code. The review rests on the checks below, which anyone can repeat, and does not replace the non-author run (DoD A19).
- Skills applied: code-review + security-deployment-review (surfaces B, J) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - for the scope the handoff declares (part 1: M5 aggregate API, M1 section, runs and activity cards): no Critical or High finding, the in-scope criteria are met by tests I re-ran, and CI is green at the branch head. This is **not** acceptance of ticket #294: deployments, "Deployed now", the other Figma blocks and the non-author test run are still open (see section 6). Those are not waived. If the lead does not approve the part 1 / part 2 split (PR body: "Lead approval ... pending"), the ticket-level result is FAIL.
Blocking items: none. Needs a lead decision before merge: R294-01, R294-02.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R294-01 | Medium | `apps/api/src/modules/m5-platform/application/dashboard.service.ts:30-32` vs `packages/contracts/src/m5/dashboard.ts` (`ProjectDashboard.recentActivity`) | The HTTP body carries `AuditLogItem` (no `details`), while the C-034 DTO says `ReadonlyArray<AuditEvent>` (has `details`). Contracts are fixed (R4), so the code and the contract disagree. The code takes the stricter side and labels it ASSUMPTION; no contract file was changed. | Lead decides: align the contract DTO to the audit-screen item shape (contract change, owners approve) or return `AuditEvent`. Until then keep the stricter shape. | CONFIRMED | Open - owner: lead (Trishan) + M5 (Fazreen) |
| R294-02 | Medium | `dashboard.service.ts:101-111`, `audit-log.service.ts:93` | ADR-027 r6.2 and Permission-Catalogue #10 put "dashboard" under one `project.view` check; the recent-activity read also needs `audit.view` (#9: Owner, Admin, PM). A Developer sees that card as restricted (`M5_FORBIDDEN`). Sources disagree; the code picks the restrictive side. No approved decision names it. | Lead states whether recent activity is open to every member. If yes, the section calls a read that needs only `project.view`. If no, record it in ADR-027 or the Catalogue. | CONFIRMED (conflict); impact depends on the decision | Open - owner: lead |
| R294-05 | Low | `apps/web/src/features/m5-platform/dashboard/dashboard.ts:144-154`, `dashboard-screen.tsx:106-107,144-147` | "Happening now" and "N running · N queued" are computed over the 5 runs C-034 sends. A queued or running run older than the 5 newest is not shown, and the card says "No run is running or queued." The code comment admits this; the screen text does not. Needs five newer runs while an older one is still not finished, so it is rare. | Word the card "in the latest 5 runs", or ask M1 for an active-run count in C-034 (contract change, lead). | CONFIRMED (by reading) | Open - owner: Fazreen |
| R294-06 | Low | `dashboard.service.ts:70-89` | `Promise.all` has no per-section time limit. A section that throws is isolated; one that never answers holds the whole response, so "the page never fails as a whole" (ADR-027 r6.3) holds for failures but not for hangs. Matters most when the M2/M3/M4 providers arrive. | Race each section against a timeout (value is a decision; answer `PLATFORM_UNAVAILABLE`). Add a test with a never-resolving provider. Do it in part 2. | POSSIBLE (confirm with a provider stub that never resolves) | Open - owner: Fazreen |
| R294-07 | Low | `dashboard.ts:115-126`, `dashboard-screen.tsx:315-321` | `parseDashboard` throws for the whole page if any section has a shape it does not read (for example a new enum value from a newer API). The page then shows the full-page error, not that card's "unavailable". The API does not validate the response at runtime (`standardSchema` is documentation only). | Parse each section on its own and turn a parse failure into that section's `unavailable`. | POSSIBLE (version skew between API and web) | Open - owner: Fazreen |
| R294-08 | Low | `apps/api/src/modules/m5-platform/http/dashboard.int.spec.ts:232-237` | The route test for a Developer checks only `status: "unavailable"` and no data. The web card keys off the exact code `M5_FORBIDDEN` (`dashboard.ts:129`). The unit test checks the code with a mocked error; the real path (`DENY_REASON_ERROR_CODES.ROLE_INSUFFICIENT`) gives the same code, but no test ties them. | Assert `code: "M5_FORBIDDEN"` in that route test. | CONFIRMED | Open - owner: Fazreen |

R294-03 (blocks deferred by decision) and R294-04 (no health-chip rule) from the handoff are scope notes, listed in section 6, not defects.

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| [#294] Match Figma Dashboard frame (6290:40216) | Partially met | **Partially met.** Built blocks (header, Happening now, Pipeline health row, Recent runs, Recent activity) exist with empty and unavailable states. Visual match **Not verified**: no browser run, no screenshot comparison. Other blocks deferred (R294-03) | `dashboard-screen.tsx`; `dashboard.spec.mjs` 12/12 (re-run) |
| [#294] One failing summary shows a partial error | Met | **Met** | `dashboard.service.spec.ts` 9/9 and `http/dashboard.int.spec.ts` (re-run, scripted M1 failure, sentinel text absent from body); `dashboard.spec.mjs` |
| [#178] Contract test | Met (M1 section) | **Met** | `m1-pipeline/public/dashboard.int.spec.ts` 4 tests `[AC-T-M1-040] [C-034]` (re-run) |
| Step 1: numbers match the runs lists | Met by test; manual PENDING | **Met by test** for the latest 5 runs (limit: R294-05); manual **Not verified** | `dashboard.spec.mjs` "the numbers match the runs list"; M1 int spec cap-5 test |
| Step 2: new project shows empty states | Met by test; manual PENDING | **Met by test**; manual **Not verified** | `dashboard.spec.mjs`; M1 "new project has no runs" |
| Step 3: one part fails, the rest works | Met by test | **Met by test**; manual not possible on a running stack (handoff step 3) | as the [#294] failure criterion |
| Deployment summary (#204) and "Deployed now" | Not met | **Not met in this phase** (part 2). Not waived | - |
| Permission: member reads, others 404, no session 401 | Met | **Met** | Route int spec (re-run): PM, Developer, Owner, org member off project 404, other org 404 equal to unknown, malformed ID 404, archived readable, no session 401 |
| ADR-027 r6.1 / r6.2 / r6.3 | - | r6.1 Met (M1: runs ≤5 + source; no cross-module SQL). r6.2 Met for `project.view` once at the top, **see R294-02** for the extra `audit.view`. r6.3 Met for failures, see R294-06 for hangs | `dashboard.service.ts`, `dashboard.facade.ts` |
| C-034 DTO shape | - | Differs for `recentActivity` (R294-01) | `packages/contracts/src/m5/dashboard.ts` |
| DoD A19: non-author ran the test steps | PENDING | **Not verified** | - |
| Names (Rule 0) | - | Met: `project.view`, `PIPELINE_DASHBOARD`, `PLATFORM_UNAVAILABLE`, `PLATFORM_INTERNAL_ERROR`, `M5_FORBIDDEN` all exist in Permission-Catalogue / Error-Codes / contracts. No contract, shared table, enum, queue, audit action or error code changed | `git diff` name list; Error-Codes.md lines 58, 59, 66 |

Not counted as requirements (proposals or open questions): R294-04 (Figma health chips OK/Warning/Attention have no rule in any decision document; the Pipeline row shows the latest finished run's outcome instead), "Lead approval of partial integration", the Figma blocks that need M2/M3/M4 data.

## 7. Security observations
Surfaces checked: **B** (authorization) and **J** (logging). No other surface in the diff (no auth, signer, webhook, sandbox, deployment or job code).
- B1: `DashboardService.getDashboard` calls `permissions.assertCan(ctx, "project.view", …)` first (`dashboard.service.ts:63`); nothing is read before it (unit test "no module is read" on denial). `@Requires` is only a marker, so the service check is the real one. The handoff says the first draft missed this and the route test caught it; the final code is correct.
- B2: the route resolves the project through the caller's own memberships (`CallContextService.forUser`), so an unknown, malformed or other-tenant ID is the same 404 (API-06). M1 reads `pipeline_runs` and the repository by `project_id`; the audit read is scoped by organization and project. `PipelineDashboardFacade` has no permission check by design (C-034: M5 checks once); `git grep` shows `DashboardService` is its only consumer.
- Attacks tried by reading and by the route tests: other org, org member without project role, malformed ID, no session, archived project (read allowed, ADR-024), Developer and the audit section (refused alone, other sections still answer).
- J1/J2: a failing section answers only `code` and `correlationId`; the message and stack go to the app logger (pino through `app.useLogger`, same `new Logger` pattern as M1). A sentinel failure text is asserted absent from the body. A `ForbiddenError` logs at debug, anything else at warn. Secret scan over the diff (excluding generated files): only `<TEST_PASSWORD>1` and a test sentinel with a private IP; no `.env` file, key or token.
- `source.lastError` goes to every project member. C-032 sets authorization `project.view` and lists the dashboard as a consumer, so this follows the contract; the column is never written by M1 code today.
- K: read-only, no jobs, no transactions around network calls. Timeout gap: R294-06.

Decisions needed:
- R294-01 and R294-02: lead (Trishan).
- Is lead approval of the part 1 / part 2 split required (PR template "Partial delivery")? PR body says pending: lead.
- M1 provider and `pipeline.module.ts`: Trishan reviews (CODEOWNERS). Part 2 (M2 provider): Dulmina.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm typecheck` | PASS | not re-run locally; CI `typecheck` PASS at `a2960c65` |
| `pnpm --filter @chainops/api lint`, `@chainops/web lint` | PASS | not re-run locally; CI `lint` PASS |
| `pnpm lint:root` | FAIL (gitignored `next-env.d.ts`) | not re-run; CI `lint` PASS, so a local-only issue |
| `pnpm --filter @chainops/api test` | FAIL (1 Windows symlink test) | not re-run whole; the dashboard unit spec re-run PASS 9/9; CI `test-unit` PASS (`pnpm test`, all workspaces) |
| vitest integration, the 4 files named in handoff section 10 | PASS (part of 96/96) | **PASS** 4 files, 39 tests (71 s) |
| 10-file integration set | PASS 96/96 | not re-run; CI `test-integration` PASS (whole suite) |
| `pnpm --filter @chainops/web test` | FAIL (Windows path in `tokens.spec.mjs`) | not re-run whole; CI `test-unit` PASS |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m5-platform/dashboard/dashboard.spec.mjs` | PASS 12/12 | **PASS** 12/12 |
| Playwright e2e, whole `test:int` | NOT RUN | not run locally; CI `e2e` PASS and `test-integration` PASS (no e2e for this screen) |
- Both Windows failures in the handoff are confirmed local-only: CI on Linux passes the full unit and integration suites at the branch head. I ran tests in the main working tree, which was clean and differs from `96f0f2a7` only in the handoff file; I did not create a worktree.
- Coverage: UNAVAILABLE (not measured by handoff or CI output I read).
- Quality: tests are named by AC, cover the failure path with a sentinel, the permission denial path (no module read), unbound sections, archived project and cross-tenant 404. The M1 contract test uses the real facade on a rollback transaction. No `.skip` / `.only`.
- Missing tests: route-level `M5_FORBIDDEN` code for a Developer (R294-08); never-resolving provider (R294-06); one malformed section in the web parser (R294-07). Wiring-only edits to `governance.int.spec.ts` and `projects.int.spec.ts` are as the handoff says (provider stand-in added); both pass.

## 9. Unverified items
- Visual match to Figma frame `6290:40216`, and handoff manual steps 1, 2 and 4: need a running stack and a non-author (DoD A19). Verify by running `pnpm dev:infra`, `pnpm db:seed:demo`, opening Overview as PM and as Developer, and comparing with the frame.
- Lead approval of the partial delivery and the decisions R294-01 and R294-02: owner Trishan.
- Coverage numbers: not available.
- Not reviewed in depth: `apps/api/openapi.json` and `packages/api-client/src/schema.ts` (handoff marks them out of scope; checked only that both are additions, 520 and 247 lines, no deletions, and CI `openapi-drift` passes); `dashboard.module.css` (CI web lint with `tokens:check` passes, no visual review); `test-stubs.mjs`.
- Housekeeping, not caused by this phase: `apps/api/src/modules/m5-platform/AGENTS.md` is imported by the web `CLAUDE.md` but does not exist.

---

## Review round 2 - 2026-12-24 (part 2 of 2: M2 deployment summary, "Deployed now")
- Handoff: docs/reviews/294/handoff.md, section "Part 2" (P2-1 to P2-9). PR https://github.com/intelli-collective/ChainOps/pull/542 (draft, stacked on #537).
- Previous reviewed SHA: `96f0f2a7` (part 1; the part 1 head with its review docs is `b229f548`). New reviewed SHA: `a7897fc4`. Delta reviewed: `b229f548...a7897fc4` (15 files, +1550/-60, 191 generated lines not reviewed).
- Revision check: handoff matches the code. `merge-base 294-project-dashboard a7897fc4` = `b229f548` (the stated stacked base); `merge-base origin/main a7897fc4` = `c8f59f4d`, part 1's base, as the handoff says. `git diff --name-status` gives the 15 files of P2-3. `git diff --stat a7897fc4 3f5eefb3` (branch head) shows only `docs/reviews/294/handoff.md`. Four code commits, all `Refs #294`, subjects 36-52 characters, one author, no AI trailers, no `.skip` / `.only`, no `packages/contracts`, migration or `docs/predev` change.
- Reviewer: Claude (Sonnet 5.5). **Not independent:** the same model wrote part 1, round 1 and part 2. The result rests on checks anyone can repeat and does not replace the non-author run (DoD A19).
- Skills applied: code-review + security-deployment-review (surfaces B, F, I) + documentation-consistency
- `origin/main` moved (`c8f59f4d` to `af6ef8dd`, M3 work). PR #542 and #537 are `BEHIND`. Overlap with this delta: only the two generated files (`apps/api/openapi.json`, `packages/api-client/src/schema.ts`). On rebase, regenerate them with `pnpm openapi:generate`; do not hand-merge.

### Previous findings
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R294-01 | Open (lead) | Not fixed. Part 2 adds one more difference of the same kind: the C-034 DTO types `deployBlockNumber` as `bigint` (`packages/contracts/src/m2/registry.ts:36`), the HTTP body carries a decimal string (`dashboard.service.ts` `toDeploymentDashboardView`). That follows R10 and API-09, so it is correct on the wire, but the lead should align the C-034 DTO with the wire shape in the same decision. | `git diff` of `dashboard.service.ts` |
| R294-02 | Open (lead) | Not fixed; unchanged, needs the lead | - |
| R294-05 | Open (Fazreen) | Not fixed. Not in part 2 (handoff P2-6). The "latest 5 runs" limit is unchanged | - |
| R294-06 | Open (Fazreen) | Not fixed. Round 1 said "do it in part 2"; the handoff defers it because the timeout value is undecided. It now matters more: the bound M2 provider opens two database transactions per request, and a hang in either holds the whole response. Still Low, POSSIBLE | `dashboard.service.ts:104` (`Promise.all`, no limit) |
| R294-07 | Open | **Fixed and verified.** `parseSection` turns any unreadable section into that section's `unavailable` card (`PLATFORM_INTERNAL_ERROR`, no reference); only a non-object body or a missing `generatedAt` still throws | `dashboard.ts:194-207`; `dashboard.spec.mjs` "[R294-07]..." (re-run, 23/23) |
| R294-08 | Open | **Fixed and verified.** The route test asserts `code: "M5_FORBIDDEN"` for the Developer | `http/dashboard.int.spec.ts:324` (re-run, passes) |

### New findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R294-09 | Medium | `apps/web/src/features/m5-platform/dashboard/dashboard-screen.tsx:224-248`, `dashboard.ts:141` | A deployment attempt is `confirmed` first; its Registry entry is written later by a job (`sync_pending` to `registered`, or `sync_failed`; Shared-Enums state table, lines 491-494). Until then there is no Active release. The card then prints "No confirmed deployment yet" (no release) and shows no "Latest attempt" row, because that row is only built for a status other than `confirmed`. The parser drops `registrySyncStatus`, so the web cannot tell. With an older release `v2`, the card shows `v2` and says nothing about the newer confirmed attempt. **Run, not only read:** I rendered one environment with a `confirmed` attempt and `registrySyncStatus: "sync_pending"` and no release. The Sepolia card says "No confirmed deployment yet", and the Project health card on the same page says "Latest: Sepolia · Escrow" with a Confirmed badge. | Read `registrySyncStatus` in `parseDeployment`. When the newest attempt is `confirmed` and is not the release's attempt, show a "Latest attempt" row with its Confirmed badge and the sync status (`registrySyncStatus` badge domain exists), and use "No confirmed deployment yet" only when no attempt is confirmed. Add tests for: first deployment `sync_pending`, `sync_failed`, and `v2` live with `v3` pending sync. | CONFIRMED (code and run) | Open - owner: Fazreen. Fix before the non-author test: it appears in test step 1 ("matches the Deployments and Registry lists") right after any deployment. Not High: it is transient in the normal path (the sync job runs, the next 15 s poll corrects it), shows no wrong data about another project, and lasts only if the sync failed |
| R294-10 | Low | `apps/web/src/features/m5-platform/dashboard/dashboard.spec.mjs:317` | The web fixture uses `registrySyncStatus: "synced"`, which is not a RegistrySyncStatus (`sync_pending`, `registered`, `sync_failed`; `packages/contracts/src/common/enums.ts:116`). R5 says names come from the Rule-0 files. Harmless today because the parser ignores the field, and it hid R294-09: no test used a real sync state. The API specs use `"registered"` correctly. | Use `"registered"`, and add the `sync_pending` and `sync_failed` fixtures from R294-09. | CONFIRMED | Open - owner: Fazreen |
| R294-11 | Low | `apps/api/src/modules/m2-deployment/infra/registry.repository.ts:84-96` (via `public/dashboard.facade.ts:23-26`) | `listDeploymentsNewestFirstInTx` is `select()` of every column of every attempt of the project, with no limit, and only the newest per environment is used. The columns include `rawSignedTx`, `constructorArgs` and `errorMessage`. The dashboard polls at the list interval (15 s, `polling-options.ts:11`) for every member who has the page open, so a project with many attempts loads all of them each time. The facade comment states the assumption (whole history, demo scale) but not the polled frequency or the heavy columns. Nothing is exposed: the facade maps explicitly to the contract fields. | Ask M2 (Dulmina) for a per-environment latest query (`DISTINCT ON (environment_id)` or a limit) behind the same C-026 read. An index is a shared-table change, so ask first. Not blocking at demo scale. | POSSIBLE (confirm with a project that has a few thousand attempts and the response time) | Open - owner: Dulmina (M2), Fazreen |

### Requirements compliance (part 2)
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Deployment summary (#204) feeds the dashboard; ADR-027 r6.1 | Met | **Met.** The provider binds `m2.DEPLOYMENT_DASHBOARD` through the M2 module and calls only M2's own C-026 facade; M5 reaches it through the contract token | `public/dashboard.facade.ts`; `deployment.module.ts` |
| [#178] Contract test, M2 section; ADR-027 r3.5 and its test line ("latest release ignores Superseded and reset entries") | Met | **Met** (re-run) | `m2-deployment/public/dashboard.int.spec.ts`, 5 tests `[AC-T-M2-017] [C-034]`: newest attempt even if failed; latest release never Superseded or reset; empty project; no other project's rows; non-member gets nothing |
| [#294] One failing summary shows a partial error | Met | **Met** | `http/dashboard.int.spec.ts:299` (failing M2 leaves the others `ok`); `dashboard.service.spec.ts`; `dashboard.spec.mjs` |
| R10: chain numbers are decimal strings in JSON | Met | **Met.** The mapper runs inside the section reader, so a mapping error would also stay in that section | `dashboard.service.spec.ts` ("block number leaves as a decimal string"); `http/dashboard.int.spec.ts:280` |
| [#294] Match Figma: "Deployed now" cards and Deployments health row | Partially met | **Partially met.** The cards, empty card, failed attempt, fallback and health row are built and tested. A confirmed attempt waiting for its Registry entry is shown wrongly (R294-09). Visual match to `6437:20698`, `6437:20701`, `6437:20679` **Not verified** (no browser run, no screenshot) | `dashboard.spec.mjs` 23/23 (re-run) |
| Test steps 1-2 (numbers match; new project empty) | Met by test; manual PENDING | **Met by test** except R294-09; manual **Not verified** | as above |
| Permission: member reads, others 404, no session 401 | Met | **Met.** `project.view` is checked once at the top of `DashboardService` and again inside both M2 reads (empty lists for a non-member). No route changed | `http/dashboard.int.spec.ts` (re-run); M2 spec "cannot view the project gets nothing" |
| DoD A19: non-author ran the test steps | PENDING | **Not verified** | - |
| Names (Rule 0), R4 | - | **Met.** No contract, shared table, enum, queue, audit action or error code changed (`packages/contracts` untouched; the OpenAPI and client files only gained the typed `deployments`). The enums in the schema come from `@chainops/contracts` | `git diff --name-only` |
| R3 boundaries | - | **Met.** The only cross-module calls are the M5 service to the contract token and the M2 facade to its own module's C-026 service. `git grep` shows no import of another module's `infra`. The M1 web export is the existing `#m1/*` alias pattern | diff scan |
Not counted as requirements: the Figma health chips (R294-04), the "Source run / commit" and "Watcher" rows, Next up, header chips, network selector (all declared out of scope in P2-6; M3 and M4 data arrives with P-51), and "Lead approval of partial integration" (PR body: pending).

### Security observations (part 2)
Surfaces: **B** authorization, **F** deployment history and Registry data, **I** environment separation. Not touched: signer, jobs, webhooks, sandbox, secrets (the secret scan over the diff finds only a test sentinel with a private IP, `dashboard.int.spec.ts:541`).
- B: `project.view` is enforced twice (M5 at the top, M2 in each read). `listLatestReleases` and `getLatestDeployments` return `[]` for a caller who cannot view, and rows are queried by `project_id`; the M2 spec checks another project's rows never appear. The new route surface is zero. Only `DashboardService` consumes the facade (`git grep`).
- F: the section sends `txHash`, `contractAddress`, `runId`, `artifactId`, `requestedByUserId` and `failureReason` to every project member. That is the C-026 shape, and C-026 authorizes it with `project.view`; the web reads only IDs, names, status, address and date. The facade and `toReleaseEvidence` map explicitly, so no raw column (`rawSignedTx`, `errorMessage`, `registrySyncError`, `constructorArgs`) reaches the response. `failureReason` is an enum code; the screen never prints free text.
- I: a release is joined to its card by `environmentId`; a network label is shown only from the environment's own record. An archived project was not run through the real M2 reads (the route test uses scripted providers); both go through the same permission service, so the risk is low (see section 9).
- J: unchanged from round 1; a failing section answers only `code` and `correlationId`.
Decisions needed: R294-01 and R294-02 (lead, Trishan); whether the C-034 DTO should describe the wire shape (R294-01 note). CODEOWNERS: Dulmina for the M2 folder, Trishan for `app.module.ts` (one line) and the M1 web index export.

### Testing assessment (part 2)
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/api exec vitest run --project integration` on `m2-deployment/public/dashboard.int.spec.ts`, `m5-platform/http/dashboard.int.spec.ts`, `src/app-wiring.int.spec.ts` | PASS (part of 47/47 on 6 files) | **PASS** 3 files, 19 tests (`app-wiring` boots the real graph with `DeploymentModule`) |
| `pnpm --filter @chainops/api exec vitest run src/modules/m5-platform/application/dashboard.service.spec.ts` | PASS 11/11 | **PASS** 11/11 |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m5-platform/dashboard/dashboard.spec.mjs` (apps/web) | PASS 23/23 | **PASS** 23/23 |
| `pnpm typecheck`, web and api lint, `openapi-drift`, `build`, `test-unit`, `test-integration`, `e2e`, `commitlint`, `commit-hygiene`, `contract-names`, `migrations-check`, `pr-body`, `pr-title` | typecheck and lint PASS locally; CI UNAVAILABLE at handoff | **CI PASS, 14 of 14 checks** on PR #542 at head `3f5eefb3` (`gh pr checks 542`, 2026-12-24) |
| `projects.int.spec.ts`, `governance.int.spec.ts`, M1 dashboard spec | PASS (handoff, 47/47) | not re-run locally; covered by CI `test-integration` PASS |
- The Windows-only local failures of part 1 are not in files this delta touches; CI on Linux passes.
- Coverage: UNAVAILABLE. Quality: tests are named by AC, use the real M2 facade on a rollback transaction, cover the failed-attempt, empty and unavailable states and the bigint trap with a value above `Number.MAX_SAFE_INTEGER`. No `.skip` or `.only`.
- Missing tests: a confirmed attempt with `sync_pending` or `sync_failed` and no release (R294-09); the same with an older release live; a never-resolving provider (R294-06); the real M2 reads on an archived project.

### Unverified items (part 2)
- Visual match to Figma `6437:20698`, `6437:20701`, `6437:20679` and the handoff manual steps P2-9: need a running stack and a non-author (DoD A19). Verify with `pnpm dev:infra`, `pnpm db:seed:demo`, a deployment on a seeded project, then the Overview as PM and as Developer.
- The Figma Local Hardhat card discrepancy (design note, OPEN in the handoff): owner is the designer; not a code finding.
- R294-11 cost at scale: needs a project with many attempts to measure.
- Archived project through the real M2 provider (not tested).
- Not reviewed in depth: `apps/api/openapi.json` and `packages/api-client/src/schema.ts` (generated; `openapi-drift` passes); `dashboard.module.css` (web `tokens:check` passes in CI, no visual review).

### Decision
**PASS WITH WARNINGS** for the scope the handoff declares (part 2: M2 provider, deployments section, "Deployed now" cards, Deployments row): no Critical or High finding, the in-scope criteria are met by tests I re-ran, and CI is green at the branch head. R294-07 and R294-08 from round 1 are fixed. This is **not** acceptance of ticket #294: visual match, the Figma blocks that need M3 and M4 data, the non-author run and the lead's approval of the split are still open, and none is waived. If the lead does not approve the split, the ticket-level result is FAIL.
Blocking items: none. Fix before the non-author test: R294-09 (Medium, with R294-10). Needs a lead decision: R294-01, R294-02. Open with owners: R294-05, R294-06 (Fazreen), R294-11 (Dulmina, Fazreen).
