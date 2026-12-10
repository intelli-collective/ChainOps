# Claude Review - #185 feat(m5): add project creation wizard screens

## 1. Phase and reviewed revision
- Handoff: docs/reviews/185/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (Sonnet 5.5)
- Review range: 17bed3d42dc3845b702beb09b533aab01ff9ffcd...1b3906fd45f055f72ff9eccd6fe34e7d3d0bf8ae (branch 185-project-wizard-screens, PR https://github.com/intelli-collective/ChainOps/pull/402)
- Revision check: handoff matches the code. Merge base equals the stated base; the 12 changed files match section 4; the only change after the reviewed SHA is the handoff file.
- Reviewer: Claude (Sonnet 5.5), 2026-12-09. Independence note: this review ran in the same session that wrote the code, so it is not an independent second reader. A different reviewer should confirm R185-01 and the Figma comparison.
- Skills applied: code-review, documentation-consistency (ticket vs Figma vs `projects.schema.ts`). Security-deployment-review was applied only to RPC URL handling.

## 2. Overall decision
**FAIL** - the repository step cannot work against the real M1 route (R185-01), and the Figma acceptance criterion is Not verified.
Blocking items: R185-01 (needs an M1 owner decision), Figma criterion (needs a browser check).

## 3. Critical findings
None.

## 4. High findings
### R185-01 The repository picker cannot read the real M1 repository list
- File: apps/web/src/features/m5-platform/project-wizard/wizard.ts:177-190 (parser); apps/api/src/modules/m1-pipeline/application/repositories.service.ts:108-115 (`ListedRepository`)
- Evidence: the parser requires `repositoryId` on every entry. M1's `ListedRepository` has `githubRepoId`, `fullName`, `defaultBranch`, `releaseBranch`, `mainExists`, `alreadyLinkedProjectId` and no `repositoryId`. `git grep listGrantedRepositories` finds only a stand-in and the M5 service, so no real source of `repositoryId` exists yet.
- Impact: against a real API, step 2 always fails and shows "Repositories could not be loaded. Try again shortly." with no retry button, so no project can be created from the UI. Only the mock in the tests passes. The handoff discloses this, and the ticket allows a mock until T-M1-006, but T-M1-006 has merged with a different shape.
- Recommended fix: the M1 owner adds `repositoryId` to the list response (route/contract change, not for this PR), or the lead decides the create command accepts `githubRepoId`. Until then keep the PR a draft. Also add a retry button and an accurate message for the unreadable-response case.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R185-02 | Medium | project-wizard.tsx:148-172; wizard-screens.spec.mjs | The submit flow (validation, `attempt.begin()`, `onSettled`, navigation, failed-environment view) has no test. Only the pure guard is tested, so the "double click creates one project" criterion is Partially met. | Add a component test with a mocked `api` that clicks Create twice and asserts one POST and one key; add one for the failed-environment view. | CONFIRMED | Open |
| R185-03 | Low | project-wizard.tsx:294 | After a successful create the Create button is enabled again until `router.push` completes. A second click replays with the same key (safe), but the button should stay disabled. | Disable while `create.isSuccess`. | CONFIRMED | Open |
| R185-04 | Low | use-project-wizard.ts:48 | Only the projects list is invalidated. The cached repository list still shows the just-linked repository as selectable until the background refetch finishes. | Also invalidate `wizardKeys.repositories(orgId)`. | CONFIRMED | Open |
| R185-05 | Low | wizard-steps.tsx:270-277 | The RPC URL input uses `autoComplete="off"`, which password managers ignore. Variables stay in the React Query mutation cache until reset. | Use `autoComplete="new-password"`; call `create.reset()` after the success view is no longer needed. | POSSIBLE | Open |
| R185-06 | Low | project-wizard.tsx:65, 201 | Server validation errors (400) show as a summary on the review step. They do not send the user back to the step with the field, and nested paths such as `pipelineConfig.nodeVersion` are not in `FIELD_PATHS`. ADR-024 rule 6.1 also expects M1 validate calls at the pipeline step; none are made. | Map nested paths to steps; call M1 validate when it is exposed over HTTP. | POSSIBLE | Open |
| R185-07 | Low | app/orgs/[orgSlug]/projects/new/layout.tsx | A second `OrgShell` layout outside the `(org)` group may remount the shell when moving between org pages and the wizard. | Move the page under `(org)` if the lead allows changing the ticket's file path. | POSSIBLE | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Match the Figma project wizard frames | Not verified | Not verified | Code follows the five frames; no browser comparison was run by either the author or this review |
| Submit sends one Idempotency-Key; double click creates one project | Partially met | Partially met | Guard tests pass (wizard.spec.mjs); component wiring untested (R185-02) |
| Repository picker from M1 repository endpoint (scope) | Partially met | Not met against the real route | R185-01 |
| Sepolia RPC URL field, never echoed back (scope) | Partially met | Met for echo; the post-create call is an agreed ASSUMPTION | Create body has no RPC URL (test); M1 error text does not echo the URL (environments.service.ts:322); the value is not rendered outside the input |
| Members step (scope) | Partially met | Partially met | Rendered, not sent; agreed ASSUMPTION |
Not counted as requirements: the developer's scope calls (RPC after create, team list not sent), the Root directory omission, Node 24 default, token substitutions. All are disclosed in the handoff and PR #402.

## 7. Security observations
- RPC URL: not logged, not in the create body, not in the review text, not stored after success, held in a `type="password"` input. The M1 route requires `environment.edit` and runs its SSRF check; the web only checks that the URL is https. Findings: R185-05 only.
- Idempotency: one key per attempt, renewed on edits (guard tests). No contract, route, permission or table was changed.
- Untrusted text (repository names, invitation emails) is rendered as React text; an escape test exists for emails.
- The A-K letters were not looked up (the handoff says so).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `node --test .../wizard.spec.mjs` | PASS (12) | PASS (12) |
| `node --import ./src/components/register-test-modules.mjs --test .../wizard-screens.spec.mjs` | PASS (6) | PASS (6) |
| `pnpm lint` (apps/web) | PASS | PASS |
| `pnpm typecheck` (apps/web) | PASS | PASS |
| `pnpm test` (apps/web) | FAIL (1, `[#91] drift check`, Windows path) | not re-run |
- CI on PR #402 at review time: commitlint, contract-names, commit-hygiene, install, pr-body, pr-title pass; test-unit, test-integration, lint, typecheck, build, e2e, openapi-drift, migrations-check pending.
- Quality: the rules tests are meaningful, including the negative cases. The screen tests are static renders with regex matches, so they cannot catch state or click bugs.
- Missing tests: R185-02; the repository select (disabled options, account filter); the failed-environment view.
- Hygiene: commits are Conventional with `Refs #185`; no AI trailers; no `.skip`/`.only`; no secrets.

## 9. Unverified items
- Figma match: run `pnpm dev` and compare each step with the five frames.
- Whether the creator, as PM, passes `environment.edit` right after the project is created, and whether M1 already creates an environment named "Sepolia" (would give `M1_ENVIRONMENT_NAME_TAKEN`): verify against a running stack.
- Pending CI jobs: re-check `gh pr checks 402` when they finish.
- Full `pnpm test` and the `[#91]` failure on `main`.

---

## Review round 2 - 2026-12-09
- Previous reviewed SHA: 1b3906fd45f055f72ff9eccd6fe34e7d3d0bf8ae; new reviewed SHA: 5edd236456e0deccd24fb25d0f540711a7a1e6b3; delta reviewed: `git diff 1b3906f 5edd236` (5 files) and `git range-diff 17bed3d..617ffa3 17bed3d..faf64ae` (only commit 2 differs). Same session as the author; not independent.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R185-01 | Open | Partially fixed | Retry button and accurate message added (wizard-steps.tsx). The missing `repositoryId` in M1's list is not fixed; still needs the M1 owner or the lead |
| R185-02 | Open | Partially fixed | `startSubmit` is used by the screen and tested (wizard.spec.mjs, 13 PASS re-run). No click-level test; that needs a DOM library |
| R185-03 | Open | Fixed (not unit-tested) | project-wizard.tsx: Create and Back disabled on `create.isSuccess` |
| R185-04 | Open | Fixed (not unit-tested) | use-project-wizard.ts invalidates `wizardKeys.repositories` on success |
| R185-05, R185-06, R185-07 | Open | Not fixed | Out of this round |
- New findings: none in the delta.
- Re-run: wizard.spec.mjs PASS (13), wizard-screens.spec.mjs PASS (6), `pnpm typecheck` PASS, `pnpm lint` PASS.
- Decision: **FAIL** - R185-01 (core) is still open and the Figma criterion is still Not verified.

---

## Review round 3 - 2026-12-09
- Previous reviewed SHA: 5edd236456e0deccd24fb25d0f540711a7a1e6b3 (no longer on the branch: rebased). New reviewed SHA: ca80a2d728608bfd0a75ea07a3343296a5775917 (local, not pushed). Pushed head on origin is dce187e; the two commits after it (90a0260 deps, ca80a2d tests) are local only.
- Delta reviewed: `git range-diff 17bed3d..5edd236 17bed3d..6294265` (only the screens commit differs), `git diff 5edd236 HEAD -- . ':!docs'` (12 files, 729 insertions), `git diff 6294265 HEAD` for the deps and test commits. Base unchanged (17bed3d). Same session as the author; not independent.
- Handoff check: the handoff's latest block is Fix round 1 (SHA 5edd236). It has no Fix round 2, so the R185-05 fix, the `createWithEnvironment` extraction, the new dependencies and the click tests are not described there (see R185-08). I reviewed the real diff instead.
- Hygiene: Conventional commits with `Refs #185`; no AI trailers; no `.skip`/`.only`; no secrets (the RPC URL in tests is `https://rpc.example.test/<RPC_KEY>`). Working tree clean.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R185-01 | Open | Not fixed | Still needs the M1 owner or the lead (`repositoryId` missing in M1's list). Out of this delta |
| R185-02 | Partially fixed | Fixed for the main path; two gaps left | `createWithEnvironment` is pure and tested (5 tests, wizard.spec.mjs). `wizard-dom.spec.mjs` (5 tests) clicks through the real screen: double click sends one POST with one key, a failed create retries with the same key, the RPC URL goes only to the environment route, a failed environment call shows the "Project created" view. Mutation check by me: with the `startSubmit` guard and the disabled button both removed, the double-click test fails; the other four pass. Gaps: R185-09 |
| R185-03 | Fixed (not tested) | Fixed and verified | Test 1 asserts the Create button is disabled after success. Disabled now keys off local `created`, not `create.isSuccess` |
| R185-04 | Fixed (not tested) | Fixed, still not tested | `wizardKeys.repositories` invalidation has no test: the stub returns the same list on refetch and nothing asserts the call |
| R185-05 | Open | Partially fixed | `autoComplete="new-password"` is set and the screen test now checks that exact input. The wizard now copies the outcome into local state and calls `reset()` after success. But `reset()` only detaches the observer; the mutation, with its variables (the draft including the RPC URL), stays in the MutationCache until its `gcTime` (default 5 minutes). Confirmed by running a `MutationObserver` with a placeholder value: after `reset()` the cache still held `{"rpc":"SECRET-PLACEHOLDER"}`. See R185-11 |
| R185-06, R185-07 | Open | Not fixed | Not in this delta |

### New findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R185-08 | Medium | docs/reviews/185/handoff.md | The handoff has no Fix round 2. Its changed-file list, verification table and "new dependencies: none" picture are out of date; the SHAs in it (1b3906f, 5edd236) no longer exist on the branch after the autosquash rebases. | Add a Fix round 2 with the new reviewed SHA ca80a2d, the new files, the commands below and the dependency note. The review skill does not let me edit it. | CONFIRMED | Open |
| R185-09 | Low | wizard-dom.spec.mjs:122, :180 | Two test names promise more than they check. "a failed create can be retried with the same key until the draft is edited" never edits the draft, so "an edit renews the key" is not tested at DOM level. "Create on an invalid draft sends nothing" actually clicks Next on step 2 (the `next()` path), not Create, and its last assertion only finds the Repository select that is already on screen; it does not check the error message. The `firstInvalidStep` path in `submit()` has no DOM test. | Rename, or add: edit the name after a failed create and assert a new key; assert the repository error text. | CONFIRMED | Open |
| R185-10 | Low | apps/web/package.json, pnpm-lock.yaml | Four new dev dependencies (`jsdom` 31.0.1, `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2, `@testing-library/user-event` 14.6.14), exact versions, no ADR names them. The developer approved them in the session (2026-12-09), which satisfies AGENTS.md section 8.7 only if the PR says so. `pnpm-lock.yaml` is a lead path (CODEOWNERS). The lockfile also re-keys the api's `vitest@5.1.2` snapshot with `jsdom@31.0.1` as an optional peer; the api does not use a jsdom environment, so no behaviour change is expected (POSSIBLE: confirm `pnpm test` in `@chainops/api` still passes). | Name the four packages and the approval in the PR body and the handoff; ask the lead to review the lockfile. | CONFIRMED | Open |
| R185-11 | Low | use-project-wizard.ts:20-45 | The RPC URL stays in memory in the MutationCache for the mutation's `gcTime` (5 minutes by default) after success or failure, in addition to the input while typed. Memory only, same tab, nothing is logged or sent. | Set `gcTime: 0` on this `useMutation` so the mutation is removed as soon as no observer holds it, and add a test that `client.getMutationCache().getAll()` is empty after success. | CONFIRMED | Open |

### Requirements compliance (changes in this round only)
| AC | Round 2 | Round 3 | Evidence |
|---|---|---|---|
| Submit sends one Idempotency-Key; double click creates one project | Partially met | Met | wizard-dom.spec.mjs test 1 (clicks the real Create button twice: one POST, one UUID key, then navigation) and test 2; rules tests in wizard.spec.mjs |
| Sepolia RPC URL, never echoed back | Met for echo | Met for echo; cache retention open (R185-11) | Test 3 (not in the create body, sent to the environment route), test 4 (not in the page after a failed environment call) |
| Match the Figma frames | Not verified | Not verified | No browser comparison yet |
| Repository picker from M1 | Not met against the real route | Not met against the real route | R185-01 |
| Members step | Partially met | Partially met | Unchanged |

### Testing (reviewer re-run, working tree at ca80a2d)
| Command | Result |
|---|---|
| `node --test .../wizard.spec.mjs` | PASS (18) |
| `node --import ./src/components/register-test-modules.mjs --test .../wizard-dom.spec.mjs .../wizard-screens.spec.mjs` | PASS (11: 5 + 6) |
| The whole second `pnpm test` group (components, orgs screens, wizard, format, api, polling specs) | PASS (76), run directly |
| `pnpm typecheck` (apps/web) | PASS |
| `npx eslint .` (apps/web) | PASS |
| `pnpm test` (apps/web) as one command | Stops at the known `[#91] drift check` failure, so the second group (including the new DOM spec) never runs through this script on this machine. Run the groups separately until #91 is fixed |
| `pnpm lint` (repo root) | Fails locally only on the gitignored, Next-generated `apps/web/next-env.d.ts`; CI is not affected |
- CI on the pushed head dce187e: all 14 checks pass, including lint, typecheck, test-unit, test-integration, e2e. CI has not run on 90a0260 and ca80a2d (not pushed).
- Test quality: the new DOM tests drive the real screen and stub only `#api/client`; the mutation check above shows the double-click test can fail. They do not use fake timers or sleeps; the process exits cleanly (gcTime Infinity, `window.close()`).

### Security observations (RPC URL only)
- No change to routes, permissions, contracts, tables or the signer. The create body still has no RPC URL (test 3). The URL is in a password input, is cleared from the draft after send, and is not rendered. Remaining exposure: R185-11 (MutationCache, memory only).

### Unverified items
- Figma match (needs `pnpm dev` and a comparison with the five frames).
- Whether the creator, as PM, passes `environment.edit` right after the project is created, and whether M1 already creates an environment named "Sepolia": needs a running stack.
- `@chainops/api` tests after the lockfile change (R185-10).
- Password managers: how real browsers treat `autoComplete="new-password"` was not tried.

### Decision
**FAIL** - R185-01 (High) is still open and the Figma criterion is still Not verified. Nothing in this delta adds a Critical or High finding. If R185-01 is resolved and the Figma check is done, the remaining open items (R185-04 test, R185-05/-11, R185-06 to -10) are Medium or Low and would give PASS WITH WARNINGS, each needing an owner.

---

## Review round 4 - 2026-12-09
- Previous reviewed SHA: ca80a2d (rebased); new reviewed SHA: c56eb81. Delta: `git diff` of use-project-wizard.ts (+3 lines, `gcTime: 0`) and wizard-dom.spec.mjs (new and renamed tests). Same session as the author; not independent.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R185-04 | Fixed, not tested | Fixed and verified | New DOM test fails when the repository invalidation is removed (run by me) |
| R185-05 / R185-11 | Partially fixed / Open | Fixed and verified | `gcTime: 0`; DOM test asserts the mutation cache is empty after success and fails without `gcTime: 0` (run by me) |
| R185-08 | Open | Fixed | Handoff has Fix round 2 with the new SHA, files, commands and dependencies |
| R185-09 | Open | Fixed and verified | Names match what they test; edit-renews-key test and the error-text assertion added; 7 DOM tests PASS |
| R185-10 | Open | Partially fixed | Dependencies and approval are in the handoff; the PR body still needs them and the lead must review the lockfile. `@chainops/api` tests not re-run |
| R185-01, R185-06, R185-07 | Open | Not fixed | Not in this delta |
- New findings in the delta: none.
- Re-run: wizard.spec.mjs PASS (18); DOM and screen group PASS (78 in the second group); `pnpm typecheck` PASS; eslint PASS.
- Decision: **FAIL** - R185-01 (High) is open and the Figma criterion is Not verified.

---

## Review round 5 - 2026-12-09
- Previous reviewed SHA: c56eb81 (rebased); new reviewed SHA: d29c595. Delta: `git show d29c595` (wizard.ts +`placeServerErrors`, project-wizard.tsx `onError`, wizard-steps.tsx node version errors, two test files). Same session as the author; not independent.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R185-06 | Open | Partially fixed | A refused field returns the user to its step (rules test and DOM test PASS, run by me). Nested paths are mapped. The M1 validate call (ADR-024 rule 6.1) is still missing because M1 has no HTTP validate route; it stays open until M1 adds one |
| R185-10 | Partially fixed | Fixed | PR body lists the packages, the approval and the lockfile note. Whether the lead accepts the lockfile is their call |
| R185-01, R185-07 | Open | Not fixed | R185-01 needs the M1 owner or the lead; R185-07 changes the ticket's expected file path |
- New findings in the delta: none.
- Decision: **FAIL** - R185-01 (High) is open and the Figma criterion is Not verified.
