# Review handoff — #180 (P-15: clear messages for an empty repository and a cancelled install)

## Metadata

- **Issue:** #180 (`P-15`)
- **Branch:** `180-clear-install-and-empty-repo-messages`
- **Base SHA:** `3bf2bc0db8e005bd5f73004f3632895c7f4ad0d8`
- **Reviewed SHA:** `1d4cd7a271b5d741d96a3203f27d0bc944a7283a`
- **Commits:**
  - `cae7b02` `fix(m1): polish cancelled, unmatched and failed install messages`
  - `1d4cd7a` `fix(m1): clarify empty repository refusal message on project create`

## Changed files

- `apps/web/src/features/m1-pipeline/github/github.ts`
- `apps/web/src/features/m1-pipeline/github/setup-screen.tsx`
- `apps/web/src/features/m1-pipeline/github/github.spec.mjs`
- `apps/web/src/features/m1-pipeline/github/github-dom.spec.mjs`
- `apps/web/src/features/m5-platform/project-wizard/wizard.ts`
- `apps/web/src/features/m5-platform/project-wizard/wizard.spec.mjs`

## Summary of changes

- **Cancelled install (`github.ts`, `setup-screen.tsx`):**
  - `readSetupIntent` now returns `{ kind: "install-stopped", reason: "cancelled", orgSlug }` whenever `query.error` is set, even if `pending` is absent or does not match `state`.
  - `STOPPED.cancelled` states clearly that the GitHub install was cancelled and offers a `"Try again"` link (to `links.orgIntegrations(orgSlug)` when `orgSlug` is present, or `/setup` when null).
- **Unmatched / failed install (`setup-screen.tsx`):**
  - `STOPPED.unmatched` and `phase.kind === "failed"` show clear next steps (`"Return to Integrations and try again."` / `"Check your GitHub permissions and try again."`) with `"Try again"` / `"Back to Integrations"` / `"Start setup again"` links.
- **Empty repository (`wizard.ts`):**
  - Updated `REPOSITORY_REFUSALS.M1_RELEASE_BRANCH_MISSING` to `"This repository has no main branch yet. Add a first commit on main and try again"`.

## Acceptance criteria & tests

- **Cancelled install says so and offers Try again:**
  - Unit: `[AC-M1.1.F01] cancelling on GitHub says so` (`github.spec.mjs`)
  - DOM: `[AC-#180] cancelled install says it was cancelled and offers Try again` (`github-dom.spec.mjs`)
- **Unmatched / failed install shows clear message and next step:**
  - DOM: `[AC-#180] unmatched or failed install shows a clear message and next step` (`github-dom.spec.mjs`)
- **Empty repository Create refusal shows clear reason:**
  - Unit: `[#156] M1 refusals go to the step that can fix them` (`wizard.spec.mjs`)

## Verification

- `pnpm --filter @chainops/web lint`: PASS
- `pnpm typecheck`: PASS (`7 successful, 7 total`)
- `pnpm --filter @chainops/web test`: PASS (72 pure unit tests + 185 DOM/component tests = 257 passed, 0 failed)
- **Not run:** `pnpm test:int`, `pnpm test:e2e`, `pnpm --filter @chainops/web build` (message-polish-only web change; no API/DB changes).

## Assumptions & open questions

- **ASSUMPTION (LATER-M1-019, #156):** An empty repository has no `main`, so creating the project is refused with `M1_RELEASE_BRANCH_MISSING` and no project or run is saved. This satisfies "the first run ends with a clear reason" at Create. If wrong, Trishan decides a run outcome later.
- **OPEN:** Tunnel (`smee.io`) setup note from the legacy `T-M1-046` scope: `setup-screen.tsx` already shows the `CHAINOPS_WEBHOOK_PROXY_URL` prompt when `needsTunnel` is true, and no dedicated end-user tunnel docs page exists in `docs/`. Left out of docs pending a decision on where user-facing setup docs live.

## Fix round 1

- **Previous reviewed SHA:** `1d4cd7a271b5d741d96a3203f27d0bc944a7283a`
- **New reviewed SHA:** `770841224df3568d1375d0a6e611d29188251a97`
- **Commit:** `7708412` `fix(m1): tidy install failure and empty repo messages` (`Refs #180`)
- **Changes:**
  - `wizard.ts` / `wizard.spec.mjs`: added trailing full stop to `REPOSITORY_REFUSALS.M1_RELEASE_BRANCH_MISSING`.
  - `setup-screen.tsx` / `github-dom.spec.mjs`: show `"Check your GitHub permissions and try again."` only when the problem code is `M1_INSTALLATION_NOT_ACCESSIBLE`, and `"Try again in a moment."` for other failures (verified with `problem(500, "PLATFORM_INTERNAL_ERROR")`).
- **Verification:** `pnpm --filter @chainops/web lint` (PASS), `pnpm typecheck` (PASS, 7/7), `pnpm --filter @chainops/web test` (PASS, 72 pure unit + 185 DOM/component = 257 tests).

