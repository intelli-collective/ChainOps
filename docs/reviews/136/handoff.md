# Review Handoff - #136 query client, api-client, polling hook and error display

## 1. Phase
- Ticket: #136 / T-P-024 - feat(web): add query client, api-client, polling hook and error display
- Module: platform frontend foundation (lead-owned)
- Developer: ACHINTHA JAYAWICKARAMA / achinim2004
- Development tool: Codex
- Date: 2026-12-07

## 2. Objective
Provide the shared typed browser client, query provider, visibility-aware polling and C-037 error display. Dependencies #81 and #119 were verified CLOSED; no open implementation PR for #136 was found.

## 3. Implemented
- Typed same-origin browser client; browser-managed CSRF headers per ADR-019; 401 sign-in navigation with local return path.
- Per-app TanStack Query provider with automatic query/mutation retries and focus/reconnect refetch disabled.
- Polling options and hook; hidden-tab and terminal-state stops, visibility resume, documented interval defaults and cancellation signal forwarding.
- Conditional GET adapter retaining resource-specific data on ETag/304; errors retain Problem Details and response headers.
- Platform message table, owner-table overrides, 403 Denied state, neutral 404, validation paths, denial reasons and Retry-After display.
- Usage guidance and proposed query-library / CSRF interpretation recorded for lead approval.

## 4. Changed files
From `git diff --name-status 29d1bfd1138ba4a1e424895f78fba075f4f9a1a6...89cd6c88b503107a1b276a42d65806af91010342`:
- M apps/web/package.json
- M apps/web/src/app/layout.tsx
- A apps/web/src/lib/api/README.md
- A apps/web/src/lib/api/api-response-error.ts
- A apps/web/src/lib/api/api.spec.mjs
- A apps/web/src/lib/api/client.ts
- A apps/web/src/lib/api/error-display.tsx
- A apps/web/src/lib/api/query-provider.tsx
- A apps/web/src/lib/polling/polled-query.ts
- A apps/web/src/lib/polling/polling-options.ts
- A apps/web/src/lib/polling/polling.spec.mjs
- A apps/web/src/lib/polling/use-polling.ts
- M docs/predev/07-Development-Plan/Deferred-Decisions/M1.md
- M pnpm-lock.yaml
- This handoff is added in a subsequent documentation-only commit.

## 5. Approved references
- AGENTS.md - R1-R7, sections 6-8.
- docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md - rules 3-4, 9-10.
- docs/predev/01-Decisions/ADR/ADR-007-api-conventions.md - rules 6-9, 15.
- docs/predev/01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md - rule 3 (Fetch Metadata / Origin; synchronizer tokens deferred).
- docs/predev/02-Platform/API-Conventions.md - API-22 through API-24.
- docs/predev/02-Platform/Testing-Conventions.md - TST-02, TST-05, TST-07.
- docs/predev/04-Contracts/Contract-Catalogue.md - C-037.
- docs/predev/04-Contracts/contracts.d.ts - section 17 error-display shapes; no shared file changed.
- docs/predev/04-Contracts/Error-Codes.md - platform messages and unknown-code fallback.
- Requirements: NFR-001, NFR-002; C-037 serves DEC-M5-012 and FR-M5-055. No new permission rules are implemented in the browser.
- Not approved / open: LATER-M1-027 TanStack Query 5.108.5 proposal and the interpretation of #136's CSRF-header wording require lead confirmation. The npm registry verified MIT, React 18/19 peers and 2026-12-05 publication; official reference: https://tanstack.com/query/latest/docs/framework/react/reference/useQuery.

## 6. Acceptance criteria
The issue has two unnumbered checkboxes; the test IDs below identify them in order.
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| AC-T-P-024-01: hidden-tab and terminal-state polling stops | Met | `polling.spec.mjs`: actual QueryObserver with fake timers; initially hidden, visible polling, hide-before-options race, resume, terminal stop, visibility toggle after terminal and unsubscribe |
| AC-T-P-024-02: 403 shows forbidden state | Met | `api.spec.mjs`: rendered ErrorDisplay contains Forbidden and owner-table denial messages |

## 7. Verification
Node 24.23.0 and pnpm 12.25.1 were used. Tests ran against the working-tree content subsequently committed as `89cd6c88b503107a1b276a42d65806af91010342`; no functional content changed during commit hooks.
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `pnpm install --frozen-lockfile` | workspace | PASS | Lockfile current; supply-chain policies pass |
| `pnpm lint` | repository | PASS | 8 successful tasks; includes tokens check, ESLint and Prettier |
| `pnpm typecheck` | repository | PASS | 7 successful tasks; repeated successfully by implementation commit hook |
| `pnpm --filter @chainops/web exec node --import ./src/components/register-test-modules.mjs --test src/lib/api/api.spec.mjs src/lib/polling/polling.spec.mjs` | new tests | PASS | 10/10; final full-suite run also passed these 10 tests |
| PowerShell from apps/web: `$webTests = @(rg --files src -g '*.spec.mjs'); node --import ./src/components/register-test-modules.mjs --test @webTests` | all web unit tests, explicitly enumerated for Windows | FAIL | 76/77; only existing #91 token drift subprocess test fails because it uses URL.pathname as a Windows file path |
| `pnpm --filter @chainops/web build` | production web build | PASS | Turbopack compiled, TypeScript passed and all routes generated |
| `git diff --check` | implementation | PASS | No whitespace errors |
| `pnpm test` | all workspaces | NOT RUN | Scoped web suite and production build used; existing Windows test-path failures are recorded above |
| `pnpm test:int` / `pnpm test:e2e` | Compose/database/browser | NOT RUN | Docker unavailable; no backend route, job, schema or feature flow changed |
- Coverage: UNAVAILABLE - runners did not print coverage.
- Not run: database/integration, Docker e2e and complete monorepo unit suite, as above.
- Limitations: polling is exercised through the real query observer and shared hook options; React visibility subscription is not mounted in a browser DOM test. Browser-supplied CSRF headers require browser/CI validation; server guard unchanged.
- Failures: existing `apps/web/src/styles/tokens.spec.mjs:150` drift check; malformed Windows subprocess path, not a token drift. No unrelated test file was edited.
- Flaky tests: none observed. Untested acceptance criteria: none at the shared-options/rendered-component level; browser effect wiring remains unverified.

## 8. Known limitations and unfinished items
- ASSUMPTION: #136's CSRF-header scope refers to browser-managed headers in ADR-019 r3. If a custom token header was intended, the lead must approve a separate security design before implementation; no fake header or server security change was added.
- ASSUMPTION: use TanStack Query 5.108.5 as the ticket's query-library proposal. LATER-M1-027 remains OPEN until the lead approves; change the adapter if another library is selected.
- C-037 UI types are local structural adapters because the runtime contracts package does not export these declarations; shared contracts are unchanged. Module owners supply their own message tables.
- Each `createPolledQuery` instance belongs to one complete resource key/account; callers must memoize it for those identifiers and forward the signal. Sign-out must discard the mounted cache by full navigation. Existing feature screens are not migrated in this foundation ticket.
- Command callers still supply the required Idempotency-Key per API-18; this ticket does not introduce command wrappers or change packages/api-client.
- An already running request may finish after the tab hides; no subsequent polling request starts while hidden. An aborted response is not cached.
- Self-review completed; no independent Claude review or human approval is claimed. No Claude executable/tool is available in this session. Claude should create review.md after examining the pinned revision.
- Open questions for owners: Trishan0 to confirm library choice and CSRF interpretation; CI/Linux to verify the existing Windows-only test failure is absent.

## 9. Git
- Base branch: main
- Base commit SHA: 29d1bfd1138ba4a1e424895f78fba075f4f9a1a6
- Implementation branch: 136-query-client-polling-errors
- Reviewed implementation commit SHA: 89cd6c88b503107a1b276a42d65806af91010342
- Pushed to origin: no
- Working tree at handoff: clean before adding this handoff; this document is the only subsequent change.
- PR: UNAVAILABLE - not opened; user authorization for push/draft PR has not been requested yet.

## 10. Instructions for Claude's review
- Review range: `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6...89cd6c88b503107a1b276a42d65806af91010342`.
- Focus first on: visibility transitions and terminal caching; same-origin / 401 behaviour; query cache ownership; error-table fallback, validation paths and ETag handling.
- Security surfaces touched: A (browser session/CSRF request handling only; no backend guard change). Verify the exact A-K classification against the security checklist.
- Documentation consistency check needed: yes, C-037, ADR-003 polling and ADR-019 CSRF wording; proposed LATER-M1-027 decision.
- Commands to re-run: focused 10-test command above, web typecheck and production web build; full web test script on Linux/CI.
- Out of scope, don't review: other modules' feature screens, existing Windows token-test implementation and backend business logic. No review.md exists yet.

## Publication update - 2026-12-07
- User authorized publication after review. Branch `136-query-client-polling-errors` is pushed to origin.
- Draft PR: https://github.com/intelli-collective/ChainOps/pull/384; lead reviewer Trishan0 requested; `lead-review` label applied.
- Independent source-only assessment: `docs/reviews/136/source-review.md`. No confirmed actionable defects were found in the supplied source; reviewer had no filesystem/test tools and did not independently verify execution. Suggested browser-hook, deferred-abort and initial-304 coverage is not a confirmed defect.
- Reviewed implementation remains `89cd6c88b503107a1b276a42d65806af91010342`; subsequent commits only add handoff/source-review documentation.
- Required Claude phase review and human lead approval remain pending. Keep PR draft; library and CSRF interpretation still need lead confirmation.
- CI was pending at publication; live results are available on the PR Checks tab. The original section 9 records the pre-publication handoff snapshot.

## Fix round 1 - 2026-12-07
- Review: `docs/reviews/136/review.md` (Claude, round 1: PASS WITH WARNINGS).
- New reviewed implementation commit SHA: `c5b407f` (fixes squashed into the feat commit; base unchanged `29d1bfd`).
- R136-01 (Medium): `polling-options.ts` `intervalAfterError`: after a failed poll, 401/403/404 stop polling until the screen is opened again; 429/503 wait at least `Retry-After`; other failures keep the interval. Test: `[C-037] polling stops after 403/404 and waits for Retry-After on 429/503` (real `QueryObserver`, fake timers). README updated.
- R136-02 (Low): `client.ts` now labels `returnTo` as an ASSUMPTION for M5's sign-in page (owner M5: the page must read and re-validate it).
- R136-03 (Low): `ErrorMessageTable` keys are `ErrorCode | ReasonCode` from `@chainops/contracts` (contracts.d.ts §17).
- Also caps the Retry-After wait at the 2^31-1 ms timer limit (a larger delay would fire at once).
- Verification: web specs 11/11 PASS; `pnpm lint` PASS (8 tasks); `pnpm --filter @chainops/web typecheck` PASS; `pnpm --filter @chainops/web build` PASS (Node 24.23.0).
- Still open for the lead (Trishan0): LATER-M1-027 library choice and the CSRF-header interpretation.
