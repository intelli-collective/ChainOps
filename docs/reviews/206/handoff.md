# Review Handoff - #206 create an event alert rule

> Current refresh: see [refresh-2026-12-18.md](./refresh-2026-12-18.md).
> The sections below preserve the 15 Dec review request. #244 and the all-active selector blocker
> have since been resolved in code; #230, current non-author acceptance and independent review remain pending.

## Fix round - 18 Dec 2026

- New base: `6c63af8f70c01e5ea51477ef0bd40d9d2f8f2599`.
- New reviewed implementation SHA: `8c89f49137f4ed4abde79fbb19635f483303e3ac`.
- Previous base/head: `97cbe7acfd4d440a5d6fa2a7558a0f6e589bc4fc` / `67b879f8d7050c68b2eba24f9f1ffde49a1af7d1`.
- Branch: `206-create-alert-rules`; PR #477 remains draft pending final acceptance and review.
- Authorized scope addition: C-026 all-active release read and M2 provider, under unchanged project.view checks.
- Additional changed paths: `packages/contracts/src/m2/registry.ts`, C-026 canonical declarations/catalogue,
  M2 public Registry facade/contract tests, shared Registry stand-in, M3 HTTP test composition,
  and M3 targets/create/enable scope checks. Migrations regenerated as 0032/0033.
- Re-run: focused rules domain tests; integration files `registry-read.int.spec.ts`,
  `alert-rules.int.spec.ts`, `alert-rules.controller.int.spec.ts`, `demo-seed-alert-rules.int.spec.ts`;
  web `test:m3`, navigation tests and both app typechecks. Commands/results and Windows full-suite
  limitations are in `refresh-2026-12-18.md`.
- Coverage: UNAVAILABLE - no coverage runner used. New manual/non-author acceptance: PENDING.
- Independent review remains PENDING; no Claude review report or human approval is claimed.
- All implementation changes are committed; only #206 documentation follows this reviewed code SHA.

## 1. Phase
- Ticket: #206 / F-14 - create an alert rule; associated UI issue #217.
- Module: M3 Monitoring & Alerts / TM8.
- Developer: Achintha (@achinthailusha).
- Development tool: Codex.
- Date: 2026-12-15.

## 2. Objective
Deliver the rules list and Event volume create form with real API persistence, current-member recipients and atomic audit. The approved first condition is a count strictly greater than a configured threshold over separate UTC-aligned windows; evaluation is a later ticket.

## 3. Implemented
- Project-scoped list, ABI-backed targets, create and enable/disable endpoints; strict input validation and existing permission/idempotency infrastructure.
- M3-private rules and named recipients, generated migration plus custom integrity/grant migration; business writes and real audit share a transaction.
- Typed API-backed list/create screens, server field errors, retry protection, permission-aware actions and responsive Figma assets.
- Additive approved `alertRules` / `createAlertRule` link helpers; a disabled offline demo rule that preserves later user edits.

## 4. Changed files
Implementation is committed in two coherent steps: private database storage, then the API and screens (46 implementation files). Independent review is still pending.
- `apps/api/src/modules/m3-monitoring/{application,domain,http,infra}/alert-rules*` and `infra/tables/alert-rules.table.ts`: feature, schemas and tests.
- `apps/api/src/modules/m3-monitoring/monitoring.http.module.ts`, `apps/api/src/app.module.ts`: public-provider composition.
- `apps/api/db/migrations/0030_m3_add_alert_rules.sql`, `0031_m3_alert_rules_integrity.sql`, matching generated meta snapshots/journal.
- `apps/api/test/support/m3/`, `apps/api/test/demo-seed-alert-rules.int.spec.ts`, `apps/api/scripts/demo-seed/extensions.ts`: test composition and seed.
- `apps/api/openapi.json`, `packages/api-client/src/schema.ts`: generated HTTP contract/client.
- `apps/web/src/features/m3-monitoring/rules/`, feature `index.ts`, `apps/web/public/figma/m3-rules/`: screens, assets and tests.
- `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/alerts/rules/`: two thin routes.
- `apps/web/package.json`, `apps/web/src/shell/{navigation.ts,navigation.spec.mjs,feature-availability.ts}`, `packages/contracts/src/links.ts`: navigation and links.
- `docs/reviews/206/`: scope, this handoff and fixture-only UI screenshots/report.

## 5. Approved references
- `docs/predev/07-Development-Plan/redesign-2026-12/chainops-demo-tickets.json` - F-14 outcome, steps, dependencies and original acceptance.
- `docs/requirements/02-Modules/M3-Monitoring-Events-and-Alerts/Acceptance-Criteria.md` - M3.6.F01/F02; `Submodules/Alert-Rules/Features.md` - configuration/recipients.
- `docs/predev/01-Decisions/ADR/ADR-023-monitoring-runtime.md` - monitoring/rule boundaries.
- `docs/predev/04-Contracts/{contracts.d.ts,Permission-Catalogue.md,Jobs-and-Events.md,Error-Codes.md}` - provider APIs, actions and errors.
- `docs/predev/02-Platform/{Backend-Conventions.md,API-Conventions.md,Database-Conventions.md,Testing-Conventions.md}` - transaction, HTTP, migration and test conventions.
- User decisions recorded in `scope.md`: Event volume first, member/default recipients, only two shared link additions.
- Not approved / open: broader all-active Registry selector contract; final integration/acceptance awaits #244 / F-13 (#230). No broader facade extension is included.

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| F-14 create an event rule | Partially met | Real PostgreSQL HTTP create/replay tests and fixture-only browser submission pass; production Registry provider remains fail-closed. |
| F-14 invalid input refused / AC-M3.6.F01-01 | Met | Domain schema, HTTP field-error, ABI mismatch and non-member tests. |
| #206 audit every change / AC-M3.6.F01-04 | Met | Service create/status/repeated-disable/audit-rollback tests. No edit/delete endpoint in this scope. |
| #206 recipients are current project members | Met | Real C-003 membership validation and removed-member enable checks; send-time checks are not implemented here. |
| AC-M3.6.F01-02 confirmed type/severity | Met | Strict schema and database severity check; only approved Event type is exposed. |
| #217 Figma frames and server errors | Partially met | Frames `6290:43079` / `6290:43233`, real Next browser screenshot/geometry checks and DOM field-error tests; deviations below. |
| AC-M3.6.F01-03 enabled-only evaluation | Not verified | Evaluation belongs to #249; this ticket persists status only. |
| AC-M3.6.F02-01 all four event conditions | Partially met | Approved Event volume subset only; the other conditions are not claimed implemented. |
| AC-M3.6.F02-02 configured threshold/window | Partially met | Exact decimal threshold/window persist and submit correctly; actual evaluation awaits #249. |
| Non-author F-14 steps / DoD A19 | Not verified | PENDING - manual, non-author, pinned revision required after commit and provider integration. |

## 7. Verification
Commands below ran in Docker with Node 24.23.0 unless marked browser. Initial verification was before rebasing. The intermediate revision `c00e0331a23644fa71dbc9237cd47fd4ac07d6ee` on main `a0fcaf132db5288b94d187e4af328a27ebd71631` additionally passed 18 domain tests, 25 HTTP/service/seed integration tests, 264 web tests and all five workspace typechecks. Latest-main verification is recorded below.
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `cd apps/api && node_modules/.bin/vitest run --project unit src/modules/m3-monitoring/domain/alert-rules.spec.ts` | Strict inputs, confirmed enums and ABI signatures | PASS | 18 tests. |
| `cd apps/api && node_modules/.bin/vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring/http/alert-rules.controller.int.spec.ts src/modules/m3-monitoring/application/alert-rules.int.spec.ts` | Real PostgreSQL, permissions, audit, archive, replay | PASS | 23 tests; M1/M2 evidence stand-ins only. |
| `cd apps/api && node_modules/.bin/vitest run --project integration --maxWorkers=1 test/demo-seed-alert-rules.int.spec.ts test/demo-seed.int.spec.ts test/demo-seed-deployments.int.spec.ts` | New seed and existing seed regressions | PASS | 28 tests, disposable PostgreSQL. |
| `cd apps/api && node_modules/.bin/vitest run --project unit test/demo-seed.spec.ts` | Seed CLI validation/credentials handling | PASS | 41 tests. |
| `cd apps/api && node ../../node_modules/typescript/bin/tsc -p tsconfig.seed-demo.json --noEmit` | Seed compilation | PASS | Exit 0. |
| `pnpm --filter @chainops/web test` | Full existing web suite plus rules | PASS | 72 ordinary tests + 190 DOM/component tests. |
| `cd apps/web && node --import ./src/components/register-test-modules.mjs --test src/features/m3-monitoring/rules/*.spec.mjs` | Final rules UI check after lint-only URL import | PASS | 9 tests; changed-file Prettier check also passed. |
| `pnpm --filter @chainops/contracts test` | Existing shared contract/link regressions | PASS | 624 tests. |
| `pnpm openapi:generate` | API spec/client generation | PASS | Generated files updated; client build passed. |
| `pnpm exec turbo run lint lint:root --concurrency=1` | Aggregate repository lint/format | FAIL | Initial test-only matcher typing and missing DOM-test URL import; fixed. Root formatting/config, contracts, config and API-client lint passed in these runs; remaining scripts passed separately below. |
| `pnpm --filter @chainops/api lint` | Full API lint after fixes | PASS | Exit 0. |
| `pnpm --filter @chainops/web lint` | Full web lint/token check after fixes | PASS | Exit 0. |
| `pnpm -r --workspace-concurrency=1 typecheck` | Every workspace, sequentially | PASS | All five workspace scripts exited 0. |
| Local Chrome Playwright script | Fixture-intercepted real Next desktop/mobile UI | PASS | Seven checks, no page errors, no horizontal overflow at 390px; report and screenshots in `evidence/`. |
| Live Registry create/enable and full non-author flow | Real M1/M2 integrated evidence | NOT RUN | #244 public provider is not implemented on the base. |
### Latest-main verification (`3e78cec00dbbbd92fd8371209d0f91f7f8da48a3`)
- Domain: 18 passed. Service/seed integration: 15 passed. HTTP integration: 10 passed after rebuilding shared contracts.
- The first HTTP attempt failed during Nest module initialization because compiled contracts predated main's new `IDEMPOTENCY_STORE` export; all 10 tests were skipped in that attempt. Rebuilding `@chainops/contracts` resolved the setup failure without changing source.
- Full web: 273 passed (72 ordinary + 201 DOM/component), including main's public-pages and approval-review suites and our rules suite.
- All five workspace typechecks passed after the latest rebase. API build and OpenAPI/client regeneration passed, with no generated-file drift.
- Full aggregate lint: `pnpm exec turbo run lint lint:root --concurrency=2` passed all eight tasks, including root formatting.
- Offline migration regeneration against `97cbe7acfd4d440a5d6fa2a7558a0f6e589bc4fc` matched SQL, schemas, baseline and journal shape; see `evidence/migration-regeneration.json`.

- Coverage: UNAVAILABLE - no coverage report requested or printed.
- Not run: full API-wide unit/integration suites and live-chain acceptance; focused changed-path suites ran. The original database-only PR revision passed all 14 remote checks; those results do not validate the full feature. Full-feature CI must run after publication.
- Limitations: M1/M2 test evidence is explicit stand-in data; browser routes are fixture intercepted. No real-chain, hosted, Sepolia or delivery claims.
- Failures: initial HTTP setup failure after the latest rebase was resolved by rebuilding shared contracts. No unresolved product test or lint failure remains. Initial lint diagnostics are preserved above; full affected-package lint passed after correction. Browser harness was corrected for native option visibility and the separate Next route-announcer alert, then all seven checks passed against the restarted preview.
- Flaky tests: none observed in completed product tests.
- Untested acceptance criteria: evaluator behavior, full Registry coverage, non-author acceptance and dependencies noted above.

## 8. Known limitations and unfinished items
- #244: production Registry reads fail closed. Do not replace the public provider with fake production data; complete actual create/enable acceptance after the provider ships.
- Confirmed pre-review finding: C-026 `listLatestReleases` exposes only one newest active release per environment. Other still-active contract families are not selectable. Full selection requires an owner-approved public read extension; this restriction is not final acceptance.
- #230 / F-13 gates final F-14 acceptance. #249 owns event evaluation/notification; #252 owns Transaction rules; #290 owns edit/copy/delete. C-030 recipient cleanup is deferred P-06; recipients must be rechecked at notification send time.
- Figma differences: only approved Event/in-app options are exposed; shared pagination has cursor Previous/Next rather than unsupported Last-page navigation. Existing shared shell/header/navigation differences are outside this feature.
- ASSUMPTION: name <=100, description <=500, <=100 recipient emails, PostgreSQL integer/bigint bounds; see `scope.md`. Counts remain decimal strings in JSON.
- Open questions for owners: approve the all-active Registry read/selector scope; lead review of migrations/shared link path; no independent Claude signoff or human acceptance has happened.

## 9. Git
- Base branch: main.
- Base commit SHA: `97cbe7acfd4d440a5d6fa2a7558a0f6e589bc4fc`.
- Implementation branch: `206-create-alert-rules`.
- Reviewed implementation commit SHA: `3e78cec00dbbbd92fd8371209d0f91f7f8da48a3`. This pins the requested review range; it does not claim review completion.
- Pushed to origin: yes, implementation `3e78cec00dbbbd92fd8371209d0f91f7f8da48a3` published after the authorized rebase using an explicit force-with-lease guard.
- Working tree at handoff: code committed; only this review evidence is being added in a separate documentation commit. Temporary check scripts are excluded.
- PR: https://github.com/intelli-collective/ChainOps/pull/477 (draft).
- Authorized rebases: original base/head `8255946c43487da6d0dd781358938e9838fb9e99` / `6c2ec61dbbcd911a36e384ae0ee4fc1b6b1641b6`; intermediate base/head `a0fcaf132db5288b94d187e4af328a27ebd71631` / `c00e0331a23644fa71dbc9237cd47fd4ac07d6ee`. Backup `backup-206-before-main` preserves the original implementation. Latest main conflicts were limited to the web package test command/import aliases; both branches' additions were preserved.

## 10. Instructions for Claude's review
- Review range: `97cbe7acfd4d440a5d6fa2a7558a0f6e589bc4fc...3e78cec00dbbbd92fd8371209d0f91f7f8da48a3`.
- Focus first on: project scoping, membership/recipient semantics, active Registry/ABI validation, permission/archive/idempotency behavior, atomic audit, migration privileges and selector limitation.
- Security surfaces touched (A-K): B (authorization, tenancy and archive), F (artifact/ABI evidence reads), J (credential-free fixtures/audit), K (idempotency and retry); mapping from `.agents/skills/chainops-security-deployment-review/references/security-invariants.md`. Atomic audit and untrusted input also need review. No security design is changed.
- Documentation consistency check needed: yes, approved Event-volume subset, integration dependencies and selector restriction.
- Commands to re-run: focused HTTP/service integration command, domain tests, web tests, lint/typecheck from section 7.
- Out of scope, don't review: unrelated #205 worktree, real evaluator/watcher runtime, transaction conditions, M2 provider implementation and shared shell redesign.
- A single read-only pre-review found the selector restriction above, with no other confirmed finding; this is not Claude signoff or non-author acceptance. Claude executable is unavailable locally.

## Fix round 1 - 2026-12-20
- Review: `docs/reviews/206/review.md` (Claude, round 1: PASS WITH WARNINGS).
- Published head before this round: `f715d54`. The "Publication status" note in `refresh-2026-12-18.md` is superseded: the branch was published.
- Reviewed implementation commit SHA: `41ab14d` on base `6c63af8` (the `8c89f49` implementation with the R206-01 formatting fixup squashed into `feat(db)` `94498ba`).
- R206-01: Prettier formatting of `meta/_journal.json`, `0032_snapshot.json` and `0033_snapshot.json`; `pnpm lint` 8/8 PASS.
- Re-verified (Docker 29.10, Node 24.23.0): M3 unit 58/58; rules HTTP + service + M2 registry contract + seed integration 46/46; typecheck 7/7; rules/shell web 19/19.
- Still open: M2 owner + lead approval of the C-026 `listActiveReleases` extension; migration renumbering against #249 for whichever merges second; non-author F-14 acceptance.
