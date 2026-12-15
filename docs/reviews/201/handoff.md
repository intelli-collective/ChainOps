# Review Handoff - #201 feat(m1): edit an environment and test its connection

## 1. Phase
- Ticket: #201 / P-40 (T-M1-042) - edit an environment and test its connection
- Module: M1 Pipeline & Execution (ticket owner M2 Dulmina; M1 owner reviews)
- Developer: Dulmina
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-15

## 2. Objective
The PM can edit an environment, run Test connection with a time limit, and refresh the deployer balance. The saved RPC URL is never shown.

## 3. Implemented
- API: `PATCH …/environments/:id`, `POST …/:id/test-connection`, `GET …/:id/balance`. No migration, no contract change.
- Audit `m1.environment.changed` (field names only), same transaction as the update (R11). No-op edits write nothing.
- Web: edit screen at `…/environments/:id/edit`; list cards get Edit, Test connection (one line per check) and balance with Refresh.
- LATER-M1-013/014/015 recorded as PROPOSED in `Deferred-Decisions/M1.md`.

## 4. Changed files
`git diff --name-status f48eaac...ae2508e` (21 files): api `m1-pipeline` application/http/infra + `pipeline.http.module.ts`; web `features/m1-pipeline/environments/*` + one new page; regenerated `openapi.json` and `packages/api-client/src/schema.ts`; `docs/predev/…/M1.md`.

## 5. Approved references
- ADR-016 (RPC URL encrypted, write-only), ADR-021 r6 (SSRF/transport), ADR-026 r11 (chain-ID check), Permission-Catalogue row 13 `environment.edit`, Jobs-and-Events audit #7, Error-Codes M1_ENVIRONMENT_* / M1_RPC_*.
- Not approved / open: LATER-M1-013/014/015 decisions (PROPOSED, need Trishan); Figma has no separate edit-form frame.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Change the RPC URL and test it: success shows | Met | `[AC-201-01]`, `[AC-201-04]` (api int); `[AC-201-04]` (web) |
| Dead URL: clear error within the time limit | Met (fake RPC; real 5 s timeout not exercised) | `[AC-201-05]` (api int, asserts < 10 s and `M1_RPC_UNREACHABLE`) |
| Saved RPC URL never shown | Met | `[AC-201-01]`, `[AC-177-01]` (api); `[AC-201-01]` (web) |
| Decisions recorded for the three LATER items | Partially met | PROPOSED, not yet DECIDED by M1 owner |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `vitest run --project integration` environments.controller + environments.service int specs | api | PASS (20 tests) | Testcontainers Postgres |
| `pnpm test` (apps/api) | api unit | PASS (665) | |
| `pnpm test` (apps/web) | web | PASS (72 + 189) | |
| `pnpm typecheck` (commit hook) | all | PASS | |
| `pnpm lint` | all | FAIL on `//#lint:root` only | prettier warns on `.github/modernize/.runtime/…/guardModernizeDelegation.mjs`, a git-ignored local file, not in this diff. api, web, contracts, config, api-client lint PASS |
- Not run: `pnpm test:e2e`, browser check of the screen, the rest of `test:int`.
- Limitations: Sepolia RPC is faked (probe/inspector); Local uses a tiny in-test JSON-RPC server. The archived-project refusal is M5's `assertCan`; the stand-in does not model it, so there is no archived test here.

## 8. Known limitations and unfinished items
- Deletion is not built (needs C-022 answer from M2). Replace key is another ticket.
- Balance sits in the card footer, not inside the "Deployer account" block as in Figma (the card is a shared view). Visual pass needed.
- ASSUMPTION: a test connection writes no audit event; stored status is updated.
- ASSUMPTION: `environmentId` path param accepts any UUID version because create uses `randomUUID()` (v4).
- ASSUMPTION: Test connection total worst case about 10 s (two 5 s steps).
- Open for owners: should the status update on test be audited? Confirm the three PROPOSED decisions.

## 9. Git
- Base branch: main
- Base commit SHA: f48eaac74a604be2fe6de2f3b82abaa4c0bb9646
- Implementation branch: 201-edit-environment-test-connection
- Reviewed implementation commit SHA: ae2508e (latest code commit; docs commit 9dbe49d follows)
- Pushed to origin: no
- Working tree at handoff: untracked `docs/reviews/209/`, `docs/reviews/98/figma/` (not mine)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `f48eaac...9dbe49d`
- Focus first on: `environments.service.ts` (`updateEnvironment`, `testConnection`, `resolveRpcUrl`), `environment-balance.service.ts` (permission before the facade), no URL in any response/audit, test-connection SSRF re-check.
- Security surfaces touched: secrets/RPC URL handling, SSRF guard, permissions (A–K letters: UNAVAILABLE - invariants file not opened)
- Documentation consistency check needed: yes, Error-Codes `M1_RPC_TIMEOUT` says 10 s while test uses 5 s (LATER-M1-013).
- Commands to re-run: the two api int specs, `pnpm test` in apps/web.
- Out of scope: `docs/reviews/209`, `docs/reviews/98`.

## Fix round 1
- New reviewed commit SHA: ca44aea. Previous reviewed SHA: ae2508e.
| Finding | What changed | Path | Evidence |
|---|---|---|---|
| R201-01 | Added service-level tests for developer role and archived project on update and test connection | apps/api/src/modules/m1-pipeline/application/environments.service.int.spec.ts | `[AC-201-08]`, int spec 10/10 PASS |
- R201-02/03/04 are Low and tracked, not fixed here.
