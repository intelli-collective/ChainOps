# Review Handoff - #153 connect GitHub to an organization

## 1. Phase
- Ticket: #153 / C-03 - connect GitHub to an organization (TM3, size S)
- Module: M1 Pipeline & Execution
- Developer: Trishan
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-12

## 2. Objective
An Org Owner or Admin can connect GitHub and see the connection status. A handoff is written although the size is S, because the install callback is a security surface.

## 3. Implemented
- Connect starts at GitHub's authorize page. The callback links the installation that GitHub lists for the user, or sends the user to the install page, or asks which account to use.
- `GET /orgs/:orgId/github/installation` (`org.view`): stored status plus a live answer from GitHub. It stores nothing.
- Integrations screen: not connected, connected, removed, suspended, disconnected, GitHub unreachable.
- `/setup` screen: create the App (manifest flow) and handle both returns from GitHub.
- Web API client: a 401 from `/api/v1/setup/*` (wrong setup token) no longer redirects to sign-in.

## 4. Changed files
- M `apps/api/openapi.json`
- A `apps/api/src/modules/m1-pipeline/application/installation-status.service.ts`
- A `apps/api/src/modules/m1-pipeline/application/installation-status.spec.ts`
- M `apps/api/src/modules/m1-pipeline/application/installation.int.spec.ts`
- M `apps/api/src/modules/m1-pipeline/application/installation.service.ts`
- M `apps/api/src/modules/m1-pipeline/http/github-install.controller.int.spec.ts`
- M `apps/api/src/modules/m1-pipeline/http/github-install.controller.ts`
- M `apps/api/src/modules/m1-pipeline/http/github-install.schema.ts`
- A `apps/api/src/modules/m1-pipeline/http/github-installation.controller.int.spec.ts`
- A `apps/api/src/modules/m1-pipeline/http/github-installation.controller.ts`
- M `apps/api/src/modules/m1-pipeline/pipeline.http.module.ts`
- M `apps/web/package.json`
- M `apps/web/src/app/(auth)/setup/page.tsx`
- M `apps/web/src/app/orgs/[orgSlug]/(org)/integrations/page.tsx`
- A `apps/web/src/features/m1-pipeline/github/browser.ts`
- A `apps/web/src/features/m1-pipeline/github/connect.ts`
- A `apps/web/src/features/m1-pipeline/github/github-api.ts`
- A `apps/web/src/features/m1-pipeline/github/github-dom.spec.mjs`
- A `apps/web/src/features/m1-pipeline/github/github.module.css`
- A `apps/web/src/features/m1-pipeline/github/github.spec.mjs`
- A `apps/web/src/features/m1-pipeline/github/github.ts`
- A `apps/web/src/features/m1-pipeline/github/index.ts`
- A `apps/web/src/features/m1-pipeline/github/integrations-screen.tsx`
- A `apps/web/src/features/m1-pipeline/github/problem-notice.tsx`
- A `apps/web/src/features/m1-pipeline/github/setup-screen.tsx`
- A `apps/web/src/features/m1-pipeline/github/test-stubs.mjs`
- M `apps/web/src/lib/api/api.spec.mjs`
- M `apps/web/src/lib/api/client.ts`
- M `docs/predev/01-Decisions/ADR/ADR-018-github-integration-security.md`
- M `docs/predev/02-Platform/Local-Setup-and-CI-Outline.md`
- M `packages/api-client/src/schema.ts`

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-018-github-integration-security.md` - rules 1.1 to 1.5. Rule 1.1 amended in this PR with the lead's approval, 2026-12-12.
- `docs/predev/01-Decisions/ADR/ADR-016-secrets-and-keys.md` - rule 6
- `docs/predev/01-Decisions/ADR/ADR-026-*.md` - rules 11.1, 11.4; `ADR-027-*.md` - rule 5
- `docs/predev/04-Contracts/Permission-Catalogue.md` - rows 1 and 3
- Figma page `6290:39578`: `6290:43516`, `6290:46202`
- Lead decisions in the development session, 2026-12-12: `org.view` for the status read; live check without changing the stored status; `/setup` stays the return page.
- Requirements: FR-M1-001, FR-M1-003, FR-M1-004, FR-M1-005
- Not approved / open: `/setup` design (no Figma frame, Kaveesha checks it)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Run /setup with the shared test app | Partially met | "Already set up" state: `github-dom.spec.mjs`. Creating a new App on real GitHub: not verified |
| Integrations page shows Connected | Met | Real GitHub on the lead's laptop, 2026-12-12; `github-installation.controller.int.spec.ts` |
| An org member without rights sees read-only | Partially met | Automated (API and web); not yet checked in a browser by a person |
| Remove access on GitHub: the page shows the problem | Partially met | Automated with a stubbed GitHub; not checked on real GitHub |
| [#153] Match the Figma Integrations frame | Met | Compared at 1440 px; the shared badge has no dot |
| [#153] Members without rights see read-only state | Met | `github-dom.spec.mjs`, `github-installation.controller.int.spec.ts` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck` | all workspaces | PASS | pre-commit hook, every commit |
| `eslint` | api, web | PASS | |
| `prettier --check .` | repository | PASS | |
| `pnpm --filter @chainops/api test` | API unit | PASS, 486 | An earlier full run had 1 failed test and 2 failed files; not identified, passed on every later run |
| `vitest --project integration` (GitHub routes, installation service, app wiring) | API integration | PASS, 24 | |
| `node --test` (GitHub rules; components, GitHub, orgs, wizard and API client specs) | web | PASS, 12 + 84 | |
- Coverage: UNAVAILABLE - not measured
- Not run, and why: the full integration suite and E2E (left to CI); `pnpm --filter @chainops/web test` as one command, because the existing `tokens.spec.mjs` drift test fails when the repository path contains spaces
- Test limitations: GitHub is stubbed in all automated tests

## 8. Known limitations and unfinished items
- The live check finds an uninstalled or suspended App, not the loss of a single repository. Webhook-driven status changes are #159.
- ASSUMPTION: apps created through `/setup` are private to the GitHub account that owns them (`public: false`).
- ASSUMPTION: GitHub returns to the App's first callback URL, because no `redirect_uri` is sent.
- `/user/installations` is read without pagination (first 100), as before.
- Open questions for owners: none

## 9. Git
- Base branch: main
- Base commit SHA: 7b00207ec79161eaaa22e56017eafbc85c40ac28
- Implementation branch: 153-connect-github-org
- Reviewed implementation commit SHA: edebc9a54507d8760ed8c48e6d98ab4e1a555b4d
- Pushed to origin: yes, together with this handoff
- Working tree at handoff: `infra/compose/compose.dev.yaml` (the developer's local Postgres port, not part of this ticket)
- PR: UNAVAILABLE - opened right after this commit, from this branch

## 10. Instructions for Claude's review
- Review range: `7b00207ec79161eaaa22e56017eafbc85c40ac28...edebc9a54507d8760ed8c48e6d98ab4e1a555b4d`
- Focus first on: `installation.service.ts` `handleCallback` (which installation is linked, single-use state, the new state for the install page); `readSetupIntent` in `github.ts`; the permission split in `installation-status.service.ts`
- Security surfaces touched (A-K): UNAVAILABLE - letters not mapped; the surfaces are the GitHub install callback, App setup, and permission-dependent fields
- Documentation consistency check needed: yes, ADR-018 rule 1.1 against the code
- Commands to re-run: the API integration and web commands in section 7
- Out of scope, don't review: `infra/compose/compose.dev.yaml`
