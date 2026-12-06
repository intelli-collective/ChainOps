# Review Handoff - #124 Record SP-10 pg-boss per-wallet serialization result

## 1. Phase
- Ticket: #124 / T-SP-10 - Record SP-10 pg-boss per-wallet serialization result
- Module: M2 Deployment & Registry
- Developer: Member 2 (UNAVAILABLE - local git author used)
- Development tool: Antigravity (Gemini 4 Hydrogen)
- Date: 2026-12-06

## 2. Objective
Verify `pg-boss` `key_strict_fifo` serialization per `<chainId>:<wallet>` key against PostgreSQL 18 (sequential within a key, parallel across keys, `retryLimit: 0` failure/block-clearing behaviour, and non-blocking business refusals), and record the measured results and unblock rule for `T-M2-006` (`#213`) in `docs/predev/07-Development-Plan/Spike-Results/SP-10.md`.

## 3. Implemented
- Executed the SP-10 scratch spike against disposable Testcontainers PostgreSQL 18.7 and `pg-boss@12.40.1` on scratch branch `spike/124-sp10-pgboss` (never merged).
- Recorded PASS result, measured execution windows/states, `deleteJob` block-clearing behaviour, and `T-M2-006` (`#213`) unblock rules in `docs/predev/07-Development-Plan/Spike-Results/SP-10.md`.

## 4. Changed files
A	docs/predev/07-Development-Plan/Spike-Results/SP-10.md

## 5. Approved references
- `AGENTS.md` - root rules (R1-R11, Git workflow, token budget)
- `docs/predev/06-AI-Dev-Kit/modules/M2/AGENTS.md` - M2 scope, `m2.submit-deployment`, `<chainId>:<wallet>` key, business refusal completion rule
- `docs/predev/07-Development-Plan/Spikes.md` - section SP-10 (T-SP-10) steps, pass/fail criteria
- `docs/predev/05-Security/Risk-List.md` - R-12 (nonce collision / `key_strict_fifo` / C-3)
- `docs/predev/07-Development-Plan/Spike-Results/SP-07.md` - spike result note format
- Requirements: `T-SP-10` (ADR-017 rule 4, ADR-025 rule 4, ADR-029 R-16)
- Not approved / open: none

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| SP-10 step 1: same key strictly ordered, different keys parallel | Met | `node apps/api/sp10-spike.mjs` on `spike/124-sp10-pgboss`; recorded in `docs/predev/07-Development-Plan/Spike-Results/SP-10.md` |
| SP-10 step 2: `retryLimit: 0` failure behaviour & block clearing | Met | `node apps/api/sp10-spike.mjs` on `spike/124-sp10-pgboss`; `getBlockedKeys` + `deleteJob` recorded in `SP-10.md` |
| SP-10 step 3: business refusal completing job does not block next job | Met | `node apps/api/sp10-spike.mjs` on `spike/124-sp10-pgboss`; recorded in `SP-10.md` |
| Record `SP-10.md` with pass/fail, measured values, and `T-M2-006` (#213) unblock rule; spike code stays on scratch branch | Met | `docs/predev/07-Development-Plan/Spike-Results/SP-10.md`; spike script committed only on `spike/124-sp10-pgboss` |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `node apps/api/sp10-spike.mjs` | Scratch SP-10 spike on `spike/124-sp10-pgboss` | PASS | PostgreSQL 18.7 (`postgres:18-alpine`), `pg-boss@12.40.1` |
| `turbo run typecheck` (pre-commit hook) | Monorepo typecheck on commit `94b3e43` | PASS | 6/6 tasks successful (cached) |
| `prettier --write` (lint-staged hook) | `SP-10.md` formatting | PASS | Ran on commit `94b3e43` |
- Coverage: UNAVAILABLE - documentation spike ticket (no production code changed)
- Not run, and why: `pnpm test` / `pnpm test:int` / `pnpm test:e2e` — no application code changed on ticket branch
- Test limitations: Spike executed against a single-worker `localConcurrency: 4` Testcontainers PostgreSQL 18.7 instance on `spike/124-sp10-pgboss`

## 8. Known limitations and unfinished items
- Operational/UI handling for clearing `failed` jobs via `deleteJob` / `retry` when `getBlockedKeys('m2.submit-deployment')` is non-empty moves to `T-M2-006` (`#213`).
- Open questions for owners: none

## 9. Git
- Base branch: main
- Base commit SHA: 6fe4aaae64ca6d4e8b222d5d84560feb51efbe68
- Implementation branch: 124-record-sp10-pgboss-serialization
- Reviewed implementation commit SHA: 94b3e4369db0dd7ef21fe7319ab64b679cc454d5
- Pushed to origin: no
- Working tree at handoff: clean
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `6fe4aaae64ca6d4e8b222d5d84560feb51efbe68...94b3e4369db0dd7ef21fe7319ab64b679cc454d5`
- Focus first on: `docs/predev/07-Development-Plan/Spike-Results/SP-10.md` (accuracy of `pg-boss` `key_strict_fifo` claims and `T-M2-006` unblock rule)
- Security surfaces touched (A-K from the security invariants): none
- Documentation consistency check needed: yes, verify `SP-10.md` against `docs/predev/07-Development-Plan/Spikes.md` (SP-10) and `docs/predev/05-Security/Risk-List.md` (R-12)
- Commands to re-run: none (docs-only PR; optional: `pnpm lint`)
- Out of scope, don't review: `spike/124-sp10-pgboss` scratch branch

## Fix round 1
- Previous reviewed SHA: 94b3e4369db0dd7ef21fe7319ab64b679cc454d5
- New reviewed SHA: 529db67ddc8104d36c8d238708022bf539f1fd0e
- Base SHA: 6fe4aaae64ca6d4e8b222d5d84560feb51efbe68 (unchanged; the fixup was autosquashed onto the same base, so compare with `git range-diff 6fe4aaa..94b3e43 6fe4aaa..529db67`)
- PR: #345

| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R124-01 | The unblock rule now requires `${chainId}:${walletAddress.toLowerCase()}`, citing `Jobs-and-Events.md`, and explains the plain-text key comparison | `docs/predev/07-Development-Plan/Spike-Results/SP-10.md` | range-diff above |
| R124-02 | `retry` removed. A `failed` job is deleted only after `m2.reconcile-deployment` has settled the attempt. The block is described as intended by BR-019 | same | range-diff above |
| R124-03 | The code span now uses a double-backtick delimiter | same | range-diff above |
| R124-04 | The results line now says `B1`–`B2` ran sequentially, in parallel with the `A` jobs | same | range-diff above |

- Commands re-run: `pnpm exec prettier --check docs/predev/07-Development-Plan/Spike-Results/SP-10.md` PASS; pre-commit typecheck hook PASS.
- Not fixed: none. The dead-letter (`.dead`) case stays an unverified item for `T-M2-006` (#213).
