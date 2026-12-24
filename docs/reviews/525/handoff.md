# Review Handoff - #525 refactor(web): add error screens and clean up UI code

## 1. Phase
- Ticket: #525 - size L
- Module: cross-module web cleanup (M1, M2, M3, M5 web folders, `apps/web/src/app`), plus `apps/api/src/platform`
- Developer: Dulmina (@Dulmina03)
- Development tool: UNAVAILABLE - not recorded for the implementation; rebase onto main and merge fixes by Claude Code (Sonnet 5.6)
- Date: 2026-12-24 (written after the implementation, from the diff and the PR)

## 2. Objective
The web app shows its own error and loading screens, and the UI code is easier to change.

## 3. Implemented
- `app/error.tsx`, `app/loading.tsx`; existing `not-found.tsx` unchanged; title template `%s · ChainOps` and a title per page.
- `problemOf` moved to `#api/error-display`; six local copies replaced.
- `isUuid` in `apps/api/src/platform/validation/uuid.ts`; two M2 copies replaced.
- M3 alert and watcher view types derived from `@chainops/api-client`.
- `deploy-wizard.tsx` split into `use-wizard-state.ts`, `wizard-header.tsx`, `choose-artifact-step.tsx`, `environment-step.tsx`.
- During the rebase: kept main's Overview and Team screens and alert fields, added titles to four new M3 pages, pointed `team-screen.tsx` at the shared `problemOf`.

## 4. Changed files
`git diff --name-status 3e417181f21163be17a2b1f0233e5ad067c592e3...c578da2604d32151a83b2ad21e4ed4b8171bed81` (93 files).

## 5. Approved references
Ticket #525; AGENTS.md sections 3, 6 and 7; `.github/CODEOWNERS`.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| A forced render error shows the ChainOps error screen | Met (developer) | Manual check before the rebase; no automated test |
| An unknown URL shows the ChainOps not-found screen | Met (developer) | Manual check before the rebase; `not-found.tsx` unchanged |
| The deploy wizard behaves as before | PARTIAL | Wizard tests pass; the Review step was not reached by hand |

## 7. Verification
| Command | Result on `c578da26` |
|---|---|
| `pnpm typecheck` | PASS |
| `pnpm test` | PASS |
| `pnpm exec turbo run lint --continue` | PASS (packages) |
| `pnpm lint` | FAIL locally only, on an uncommitted `.vscode/launch.json` and a git-ignored tool file |
| `gh pr checks 529` | all 14 PASS, including integration and e2e |
- Not run: the manual test steps after the rebase; the non-author run.

## 8. Known limitations
- M5 and `platform/context/correlation-id.ts` keep their own UUID patterns.
- Some M5 files still unwrap `ApiResponseError` inline.

## 9. Git
- Base branch: main; base SHA: 3e417181f21163be17a2b1f0233e5ad067c592e3
- Branch: 525-web-error-screens-cleanup; reviewed SHA: c578da2604d32151a83b2ad21e4ed4b8171bed81; PR #529
- Working tree at handoff: an unrelated uncommitted `.vscode/launch.json`

## 10. Instructions for Claude's review
- Focus: the wizard split, the generated M3 types, the error screen (no stack or message shown), the shared UUID check.
- Security surfaces touched: cursor id validation in M2 (same pattern, moved). No auth, permission, signer or sandbox change.

## 11. Fix round 1 (after docs/reviews/525/review.md)
- New reviewed SHA: de2737f5 (rebased with autosquash; range-diff 3e417181..c578da26 against 3e417181..de2737f5)
- R525-03 fixed: `/setup` and `/dev/ui` use `title.absolute`.
- R525-04 fixed: the four web `AGENTS.md` files match `main` again.
- Re-run: `pnpm typecheck`, web tests and `pnpm exec turbo run lint --continue` PASS.
