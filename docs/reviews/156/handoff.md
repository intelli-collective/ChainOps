# Review Handoff - #156 create a project from a real repository

## 1. Phase
- Ticket: #156 / C-04 - create a project from a real repository (TM3, size M)
- Module: M1 Pipeline & Execution (the wizard screen is M5 code)
- Developer: Trishan
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-13

## 2. Objective
An Org Owner or Admin finishes the wizard with a real GitHub repository and gets a project with Run #1 queued, or nothing at all.

## 3. Implemented
- Real `ProjectSetupService` (C-031) replaces the stand-in: list, check `main`, validate, link, config v1, first run.
- `pipeline.granted_repositories` (M1-private, migration 0027) gives a repository its ID before a project exists. Linking keeps the ID.
- Listing and linking lock the installation row. Without it, a listing during a creation gave the repository a new ID and a misleading 404.
- `main` is checked on GitHub even when it is the default branch, so an empty repository is refused (LATER-M1-019).
- New error code `M1_REPOSITORY_ALREADY_LINKED` (409).
- Only connected rows count as linked in the repository list (T-14).
- Wizard: GitHub connection box, not-connected state, root directory field, repository refusals return to their step, the project opens on its runs page.

## 4. Changed files
- A `apps/api/db/migrations/0027_m1_add_granted_repositories.sql`
- A `apps/api/db/migrations/meta/0027_snapshot.json`
- M `apps/api/db/migrations/meta/_journal.json`
- A `apps/api/src/create-project.int.spec.ts`
- M `apps/api/src/modules/m1-pipeline/application/pipeline-config.service.ts`
- A `apps/api/src/modules/m1-pipeline/application/project-setup.service.ts`
- M `apps/api/src/modules/m1-pipeline/application/repositories.service.spec.ts`
- M `apps/api/src/modules/m1-pipeline/application/repositories.service.ts`
- M `apps/api/src/modules/m1-pipeline/application/temp-stand-in.providers.spec.ts`
- M `apps/api/src/modules/m1-pipeline/application/temp-stand-in.providers.ts`
- M `apps/api/src/modules/m1-pipeline/http/github-repositories.controller.int.spec.ts`
- M `apps/api/src/modules/m1-pipeline/infra/github-repositories.repository.ts`
- M `apps/api/src/modules/m1-pipeline/infra/runs.repository.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/granted-repositories.table.ts`
- M `apps/api/src/modules/m1-pipeline/pipeline.http.module.ts`
- M `apps/api/src/modules/m1-pipeline/pipeline.module.ts`
- M `apps/api/src/modules/m1-pipeline/public/project-setup.int.spec.ts`
- M `apps/web/src/features/m1-pipeline/github/index.ts`
- M `apps/web/src/features/m1-pipeline/github/integrations-screen.tsx`
- A `apps/web/src/features/m1-pipeline/github/use-github-connection.ts`
- M `apps/web/src/features/m5-platform/project-wizard/project-wizard.tsx`
- M `apps/web/src/features/m5-platform/project-wizard/wizard-dom.spec.mjs`
- M `apps/web/src/features/m5-platform/project-wizard/wizard-screens.spec.mjs`
- M `apps/web/src/features/m5-platform/project-wizard/wizard-steps.tsx`
- M `apps/web/src/features/m5-platform/project-wizard/wizard.module.css`
- M `apps/web/src/features/m5-platform/project-wizard/wizard.spec.mjs`
- M `apps/web/src/features/m5-platform/project-wizard/wizard.ts`
- M `docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md`
- M `docs/predev/04-Contracts/Contract-Catalogue.md`
- M `docs/predev/04-Contracts/Error-Codes.md`
- M `docs/predev/04-Contracts/contracts.d.ts`
- M `docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md`
- M `packages/contracts/src/errors/error-codes.ts`
- M `packages/contracts/src/m1/project-setup.ts`
- M `packages/contracts/src/rule0-names.spec.ts`

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-024-project-and-org-lifecycle.md` - rule 6; rule 6.1 amended in this PR
- `docs/predev/04-Contracts/Contract-Catalogue.md` - C-031; `Error-Codes.md`; `Jobs-and-Events.md` (`m1.execute-run`, audit 4 and 33)
- `docs/predev/03-Shared-Data/Shared-Tables.md` - T-14, T-16, T-17
- `docs/predev/07-Development-Plan/Deferred-Decisions/M1.md` - LATER-M1-001, LATER-M1-019 (recommended options)
- Figma page `6290:39578`: `6290:40083`, `6290:40609`, `6290:45929`, `6290:40652`, `6290:40172`, `6290:45972`
- Lead decisions in the development session, 2026-12-13: the private table and its migration; the new error code.
- Not approved / open: the assumptions in section 8

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Run the wizard with the sample repo | Met | Run by the developer in the browser on 2026-12-13 with the sample repository and a real GitHub installation; the local database shows the project, its linked repository and config v1. Automated with GitHub stubbed: `create-project.int.spec.ts`, `wizard-dom.spec.mjs` |
| Run #1 is listed | Partially met | `GET /projects/{id}/runs` returns it (`create-project.int.spec.ts`). In the developer's run the database shows Run #1: manual, `main`, finished as `execution_error` ("Stage unavailable"), because the stages are later tickets. The runs screen is #449, still a draft; the page is a placeholder until then |
| A repo without `main` is refused | Met | `create-project.int.spec.ts`, `repositories.service.spec.ts` (GitHub stubbed) |
| Force a failure: no half-made project remains | Met | `create-project.int.spec.ts`: the last step fails after Run #1; nine row counts unchanged, including policy and job |
| [#156] Contract suite passes | Met | `project-setup.int.spec.ts`, real and stand-in |
| [#156] Failure in any step throws so M5 rolls back | Met | Same tests; M5's per-step tests in `projects.int.spec.ts` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck`, `pnpm lint` | all workspaces | PASS | |
| `drizzle-kit check` | migrations | PASS | No new migration on `main` at the base commit |
| `vitest run --project unit` | API | PASS, 535 | |
| `vitest run --project integration` | API | FAIL: 621 passed, 3 failed, 1 skipped | 3 process-start tests in `database.int.spec.ts` hit the 5 s limit. The same 3 fail on plain `origin/main` on this laptop; all 17 in the file pass when run alone |
| `pnpm --filter @chainops/web test` | web | FAIL: 58 passed, 1 failed | `tokens.spec.mjs` #91 fails when the repository path has spaces (known, see #153). It stops the script, so the second half was run separately: PASS, 114 |
| `pnpm --filter @chainops/contracts test` | contracts | PASS, 613 | Run before the rebase; the package did not change after it |
| `pnpm openapi:generate` | API client | PASS, no change | Run before the rebase |
- Coverage: UNAVAILABLE - not measured
- Not run, and why: E2E; a side-by-side comparison with Figma; the test steps by a non-author (DoD A19)
- Test limitations: GitHub is stubbed in every automated test

## 8. Known limitations and unfinished items
- ASSUMPTION: runs disabled, or the daily quota used up, refuses the project creation. Otherwise a project without a run would need a C-031 change.
- ASSUMPTION: commands at most 500 characters on one line; root directory a relative path of plain folder names, at most 200 characters.
- `GET /orgs/{orgId}/github/repositories` now writes to the private table. Any `org.view` member can call it.
- Figma differences: triggers are text, because nothing stores a choice; Node versions come from the contract, not "20 LTS"; "Install GitHub App" opens Integrations; invitations are still not sent.
- More than 100 granted repositories are not paged (existing ASSUMPTION).
- An existing database needs migration 0027 first; without it the repository list answers 503.
- Open questions for owners: the first two assumptions (lead)

## 9. Git
- Base branch: main
- Base commit SHA: 40397386513b24ccf65a504068ec20956a97feab
- Implementation branch: 156-create-project-real-repo
- Reviewed implementation commit SHA: 5a18c4075633a68d1b6a72cfcd1d382ce70ce6cb
- Pushed to origin: yes
- Working tree at handoff: `infra/compose/compose.dev.yaml` (the developer's local Postgres port, not part of this ticket)
- PR: UNAVAILABLE - the draft is opened right after this commit; find it from the branch name

## 10. Instructions for Claude's review
- Review range: `40397386513b24ccf65a504068ec20956a97feab...5a18c4075633a68d1b6a72cfcd1d382ce70ce6cb`
- Focus first on: `github-repositories.repository.ts` (installation lock, `linkGrantedInTx`, organization scope of `findForOrgInTx`); `project-setup.service.ts`
- Security surfaces touched (A-K): UNAVAILABLE - letters not mapped; the surfaces are organization scoping of repositories, command and path validation, and the first-run job
- Documentation consistency check needed: yes, ADR-024 rule 6.1, C-031 and Error-Codes against the code
- Commands to re-run: the two new integration specs (`create-project`, `project-setup`) and the wizard specs
- Owners to approve: lead (contracts, migration, `docs/predev`); Fazreen (M5 wizard)
- Out of scope, don't review: `infra/compose/compose.dev.yaml`

## Fix round 1
- Date: 2026-12-13
- New reviewed implementation commit SHA: 03286eaca293b14de317748fcefdfa22a2f76fa7
- Previous reviewed SHA: 5a18c4075633a68d1b6a72cfcd1d382ce70ce6cb
- The branch was rebased onto `main` after #449 merged, without conflicts. New base: 8d90de900fe9cbecbc675f2a2b5911a0f8eab277
- Old base and head: `40397386513b24ccf65a504068ec20956a97feab..4c354f5d830f5706b3d784545e42d2b61d85a11e`. Rebased copy of that head: `54e922fc2c9e787a035bd5008952e9a10268066f`
- Range-diff: `git range-diff 40397386..4c354f5d 8d90de90..54e922fc` (all eight commits unchanged)
- New code and docs to review: `git diff 54e922fc..03286eac`

| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R156-01 | #449 is merged, so the wizard opens a real runs list | none in this PR | Developer's browser run, below |
| R156-02 | Each command field names the default an empty field uses | `wizard-steps.tsx` | `wizard-screens.spec.mjs`, "each command field names the default" |
| R156-03 | Not changed. Accepted by Trishan (lead, M1 owner), 2026-12-13: nothing wrong is saved and the behaviour is older than this PR | none | Recorded under LATER-M1-019 |
| R156-04 | Continue is also disabled when reading the list again fails | `project-wizard.tsx` | `wizard-dom.spec.mjs`, "GitHub disconnected after the list loaded" |
| R156-05 | LATER-M1-001 and LATER-M1-019 marked DECIDED | `Deferred-Decisions/M1.md` | The file |
| R156-06 | Comment corrected; the bound of 1000 is unchanged | `projects.schema.ts` | The file |
| R156-07 | Decided by Trishan (lead), 2026-12-13: creation is refused when runs are disabled or the quota is used up. Both codes added to `createFirstRunInTx` | `contracts.d.ts`; comments in `project-setup.service.ts` | `project-setup.int.spec.ts` covers both refusals |

The two assumptions in section 8 that were open for the lead are now decided (R156-05, R156-07).

Developer's browser run, 2026-12-13, real GitHub installation, on these changes before they were committed:
- The wizard created a project from a second repository. The local database shows the project, its linked repository, config v1 and Run #1 (manual, `main`, `execution_error`, "Stage unavailable").
- The API log shows the browser on the new project's Build page requesting the runs list, then on the Run #1 page.

| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint`, `pnpm typecheck` | all workspaces | PASS | |
| `vitest run --project unit` | API | PASS, 539 | |
| `vitest run --project integration` on `create-project`, `project-setup`, `github-repositories.controller`, `projects` | API | PASS, 41 | Full integration suite NOT RUN locally |
| `pnpm --filter @chainops/contracts test` | contracts | PASS, 613 | |
| Web test script, first half | web | FAIL: 66 passed, 1 failed | `tokens.spec.mjs` #91, the known failure when the repository path has spaces |
| Web test script, second half, run separately | web | PASS, 157 | |

- Not run: E2E; a side-by-side comparison with Figma; the test steps by a non-author (DoD A19)
- Still open: Fazreen's approval (M5 wizard, C-031); screenshots in the PR
