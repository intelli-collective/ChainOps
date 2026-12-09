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
