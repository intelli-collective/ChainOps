# Review Handoff - #185 feat(m5): add project creation wizard screens

## 1. Phase
- Ticket: #185 / T-M5-017 - feat(m5): add project creation wizard screens
- Module: M5 Platform & Access (web)
- Developer: Fazreen Fathima
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-09

## 2. Objective
Walk a user through creating a project at `/orgs/[orgSlug]/projects/new`: details, repository, pipeline, team, review. Submit sends one Idempotency-Key and a double click creates one project.

## 3. Implemented
- Five steps and the guided stepper from the Figma frames, inside the organization shell (a layout wrapping `OrgShell`, because the route sits outside the `(org)` group).
- Pure rules in `wizard.ts`: step validation, create body, repository list parser, idempotency attempt guard.
- Create call `POST /orgs/{slug}/projects` with one `Idempotency-Key`; key reused for a retry of an unchanged draft, renewed on any edit; one request in flight.
- Repository picker from M1 `GET /orgs/{orgId}/github/repositories` (linked repositories and ones without `main` are disabled).
- Optional Sepolia RPC URL (password input), sent to M1 `POST .../environments` after the project exists; never rendered back; cleared from state; failure keeps the project and links to the environments page.
- Team step rendered, list not sent ("Not sent yet").
- Members of an org without create rights see a denied state (ADR-027 r5).
- Import alias `#m5/project-wizard` and the new specs in the web `test` script.

## 4. Changed files
```
M  apps/web/package.json
A  apps/web/src/app/orgs/[orgSlug]/projects/new/layout.tsx
M  apps/web/src/app/orgs/[orgSlug]/projects/new/page.tsx
A  apps/web/src/features/m5-platform/project-wizard/index.ts
A  apps/web/src/features/m5-platform/project-wizard/project-wizard.tsx
A  apps/web/src/features/m5-platform/project-wizard/use-project-wizard.ts
A  apps/web/src/features/m5-platform/project-wizard/wizard-api.ts
A  apps/web/src/features/m5-platform/project-wizard/wizard-screens.spec.mjs
A  apps/web/src/features/m5-platform/project-wizard/wizard-steps.tsx
A  apps/web/src/features/m5-platform/project-wizard/wizard.module.css
A  apps/web/src/features/m5-platform/project-wizard/wizard.spec.mjs
A  apps/web/src/features/m5-platform/project-wizard/wizard.ts
```

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md - rule 6 (wizard steps are reads; one create command; requestKey)
- docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md - api-client only, thin route files
- packages/contracts/src/m5/project-commands.ts - `CreateProjectInput` shape; `apps/api/src/modules/m5-platform/http/projects.schema.ts` - actual HTTP body
- docs/requirements/02-Modules/M5-Platform-and-Access/UI-Specification.md - wizard frames 5266:41447, 5266:42006, 5266:42048, 5266:41488, 6052:23580
- Requirements: M5.4.F01, M1.1.F02, M1.6.F01
- Not approved / open: the developer's scope calls (RPC URL after create, team list not sent) are not in an ADR; see section 8.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Match the Figma project wizard frames | Not verified | Built from the five frames; not compared in a running browser. Render tests only (`wizard-screens.spec.mjs`) |
| Submit sends one Idempotency-Key; double click creates one project | Partially met | `wizard.spec.mjs`: "a double click sends one request with one Idempotency-Key", "a retry of an unchanged draft reuses the key". The component wiring is not exercised by a click test |
| Sepolia RPC URL field, never echoed back | Partially met | `wizard.spec.mjs` "the create body has no RPC URL"; `wizard-screens.spec.mjs` "password input with no autofill". The value sits in the controlled input while typed |
| Repository picker from M1 | Partially met | Parser and disabled rules tested; real M1 response lacks `repositoryId` (section 8) |
| Members step | Partially met | Rendered, not sent (section 8) |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` (apps/web) | tokens check + eslint | PASS | |
| `pnpm typecheck` (apps/web) | tsc | PASS | also ran in the commit hook (turbo) |
| `node --test .../wizard.spec.mjs` | rules, guard | PASS | 12 tests |
| `node --import ./src/components/register-test-modules.mjs --test .../wizard-screens.spec.mjs` | screens | PASS | 6 tests |
| `pnpm test` (apps/web) | all web unit tests | FAIL (1) | `[#91] drift check detects edited output...` fails with `Cannot find module 'C:\C:\Users\...'` in `src/styles/tokens.spec.mjs` (Windows path). Files not touched by this PR. Not re-run on `main` |
- Coverage: UNAVAILABLE - the runner does not print coverage
- Not run, and why: browser check against Figma and e2e (stack not started); integration tests (web only change)
- Test limitations: static render only, no click or state tests; M1 repository list is a mock

## 8. Known limitations and unfinished items
- OPEN (M1): `GET /orgs/{orgId}/github/repositories` returns `githubRepoId`, not the `repositoryId` the create command takes. `parseRepositories` refuses the real response, so the repository step shows its error state against a real API. Needs M1 to add the field (contract/route change, not done here).
- ASSUMPTION: RPC URL is sent in a second call after create (project kept if it fails). Differs from the ticket's "environments" step and from ADR-024 rule 6 atomicity because the create command has no environment field. If the owners prefer atomic, the command needs a contract change.
- ASSUMPTION: team list not sent; `invitations` is refused by `projects.schema.ts` until the invitations ticket.
- ASSUMPTION: no Root directory field (not in `PipelineConfigDraft`); framework fixed to Hardhat (no framework field in the command).
- Deviation: Node version options 22/24/26 (contract) instead of Figma "20 LTS"; stepper colours use existing semantic tokens (Figma `create-project-*` tokens absent from `tokens.css`); "Compare role permissions" link omitted (no destination).
- Not done: screenshots in the PR.
- Open questions for owners: M1 `repositoryId` (above); whether to keep the post-create RPC call or extend the command.

## 9. Git
- Base branch: main
- Base commit SHA: 17bed3d42dc3845b702beb09b533aab01ff9ffcd
- Implementation branch: 185-project-wizard-screens
- Reviewed implementation commit SHA: 1b3906fd45f055f72ff9eccd6fe34e7d3d0bf8ae
- Pushed to origin: yes
- Working tree at handoff: clean (before this file)
- PR: https://github.com/intelli-collective/ChainOps/pull/402 (draft)

## 10. Instructions for Claude's review
- Review range: `17bed3d42dc3845b702beb09b533aab01ff9ffcd...1b3906fd45f055f72ff9eccd6fe34e7d3d0bf8ae`
- Focus first on: `wizard-api.ts` and `use-project-wizard.ts` (RPC URL path, idempotency header); `project-wizard.tsx` submit flow (`attempt` guard, state cleared after send); `wizard.ts` `toCreateProjectBody`
- Security surfaces touched (A-K): secrets / RPC URL handling and idempotency (letters not looked up); no routes, permissions or contracts changed
- Documentation consistency check needed: yes - ticket scope (environments, members) vs Figma (five steps) vs `projects.schema.ts`
- Commands to re-run: the two `node --test` commands above, `pnpm lint`, `pnpm typecheck`
- Out of scope, don't review: the `[#91]` token spec failure; other features under `apps/web/src/features/m5-platform/orgs`

## Fix round 1
- New reviewed commit SHA: 5edd236456e0deccd24fb25d0f540711a7a1e6b3; previous reviewed SHA: 1b3906fd45f055f72ff9eccd6fe34e7d3d0bf8ae.
- Rebased: the fixup was squashed with `git rebase -i --autosquash origin/main`. Base is unchanged (17bed3d42dc3845b702beb09b533aab01ff9ffcd). Old pair `17bed3d..617ffa3`, new pair `17bed3d..faf64ae`; use `git range-diff 17bed3d..617ffa3 17bed3d..faf64ae`. Not yet force-pushed (see section 9 of this round).

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R185-01 (partial) | Unreadable repository list now shows an accurate message and a Try again button. The M1 `repositoryId` gap is NOT fixed; it needs the M1 owner. | wizard-steps.tsx | none (needs a DOM test) |
| R185-02 (partial) | Submit wiring moved into `startSubmit(guard, send)` in wizard.ts; the screen calls it. | wizard.ts, project-wizard.tsx, wizard.spec.mjs | `[AC-M5.4.F01] startSubmit sends once for a double click and reuses the key on retry` PASS. A click-level test needs a DOM test library (new dependency, AGENTS.md section 8.7), not added |
| R185-03 | Back and Create stay disabled after a successful create. | project-wizard.tsx | none (needs a DOM test) |
| R185-04 | A successful create also invalidates the repository list. | use-project-wizard.ts | none (needs a DOM test) |
| R185-05, -06, -07 | Not fixed, not part of this round. | - | - |

- Commands re-run on the new tree: wizard.spec.mjs PASS (13); wizard-screens.spec.mjs PASS (6); `pnpm typecheck` PASS; `pnpm lint` PASS. `pnpm test` not re-run.
- Pushed to origin: no. Working tree: clean after the docs commits.

## Fix round 2
- New reviewed commit SHA: c56eb81 (last code commit; docs commits follow it). Previous reviewed SHA: 5edd236456e0deccd24fb25d0f540711a7a1e6b3, which no longer exists after the autosquash rebases. Base unchanged: 17bed3d42dc3845b702beb09b533aab01ff9ffcd. Use `git range-diff 17bed3d..5edd236 17bed3d..c63cf8b` for the screens commit; the rest is new commits 0cfeaee (deps) and c56eb81 (tests).
- New dependencies, approved by the developer on 2026-12-09 (AGENTS.md section 8.7), exact versions, `apps/web` devDependencies only: `jsdom` 31.0.1, `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2, `@testing-library/user-event` 14.6.14. `pnpm-lock.yaml` is a lead path (CODEOWNERS); it also re-keys the api's `vitest@5.1.2` snapshot with `jsdom` as an optional peer (the api does not use a jsdom environment).
- New files: `src/components/dom-env.mjs` (test-only jsdom globals), `project-wizard/test-api-stub.mjs` (stub for `#api/client`), `project-wizard/wizard-dom.spec.mjs`; `orgs/test-stubs.mjs` now records `router.push` calls.

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R185-02 | Create flow extracted to `createWithEnvironment` (pure) and tested; click-level tests drive the real screen | wizard.ts, use-project-wizard.ts, wizard.spec.mjs, wizard-dom.spec.mjs | 7 DOM tests PASS; rules tests PASS (18). Mutation check: removing the `startSubmit` guard and the disabled button fails the double-click test |
| R185-03 | Verified | - | DOM test 1 asserts Create stays disabled after success |
| R185-04 | Now tested | wizard-dom.spec.mjs | "a successful create invalidates the repository list ..." fails when the invalidation is removed |
| R185-05 | `autoComplete="new-password"`; outcome copied to local state, mutation reset after success | wizard-steps.tsx, project-wizard.tsx | wizard-screens.spec.mjs checks the RPC input itself |
| R185-11 (new) | `gcTime: 0` on the create mutation so the draft (with the RPC URL) leaves React Query's cache | use-project-wizard.ts | Same DOM test asserts the mutation cache is empty; fails without `gcTime: 0` |
| R185-09 (new) | Test names fixed; added "editing the draft after a failed create renews the Idempotency-Key"; the invalid-step test now asserts the error text "Choose a repository." | wizard-dom.spec.mjs | PASS |
| R185-01, -06, -07 | Not fixed | - | - |
| R185-08, R185-10 | This section and the dependency list above | handoff.md | - |

- Commands re-run on the new tree: `node --test .../wizard.spec.mjs` PASS (18); second `pnpm test` group run directly PASS (78, includes wizard-dom 7 and wizard-screens 6); `pnpm typecheck` PASS; `npx eslint .` PASS (apps/web). `pnpm test` as one command still stops at the `[#91]` Windows path failure before the second group.
- Pushed to origin: yes, after this section. Working tree: clean.

## Fix round 3
- New reviewed commit SHA: d29c595 (last code commit). Previous reviewed SHA: c56eb81 (squashed into the earlier commits since; base unchanged 17bed3d42dc3845b702beb09b533aab01ff9ffcd). The delta is one commit, d29c595.

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R185-06 (partial) | A 400 from the create route returns the user to the earliest step that owns a refused field, with the message under the field. Nested `pipelineConfig.*` paths are registered. The Node version select now shows its errors. The M1 validate call at the pipeline step is NOT added: M1 exposes no HTTP validate route (not in `openapi.json`) | wizard.ts, project-wizard.tsx, wizard-steps.tsx | `placeServerErrors` rules test PASS (19 in wizard.spec.mjs); DOM test "a refused pipeline field sends the user back to the pipeline step with the message" PASS |
| R185-10 | PR #402 body now names the four dev dependencies, the approval and the lockfile note | PR body | - |
| R185-07 | Not changed: moving the page into `(org)` changes the ticket's expected file path (`projects/new/**`); needs the lead's decision | - | - |
| R185-01 | Not changed: needs the M1 owner or the lead (contract/route change) | - | - |

- Commands re-run: `node --test .../wizard.spec.mjs` PASS (19); `wizard-dom.spec.mjs` + `wizard-screens.spec.mjs` PASS (14); `pnpm typecheck` PASS; `npx eslint .` PASS (apps/web).
- Pushed to origin: after this section.
