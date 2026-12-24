# Review Handoff - #194 test(platform): full core flow, demo script and v0.1.0 (PR 1: stand-in guard)

## 1. Phase
- Ticket: #194 / F-17 (TM9), absorbs #281
- Module: platform
- Developer: trishan-dev
- Development tool: Claude Code (Sonnet 5.6)
- Date: 2026-12-24

## 2. Objective
CI fails when app code holds a stand-in stub that is not on a documented allow-list. Partial delivery of #194.

## 3. Implemented
- `.github/scripts/stand-in-guard.mjs`: per-method check of `notReady(...)` calls and `TEMP-STAND-IN` messages.
- `.github/stand-in-allow-list.json`: 12 stubs with contract and ticket.
- A step in the `lint` job of `ci.yml`.

## 4. Changed files
From `git diff --name-status 3e417181...a068f85b`:
- .github/scripts/stand-in-guard.mjs (A)
- .github/scripts/test/stand-in-guard.test.mjs (A)
- .github/stand-in-allow-list.json (A)
- .github/workflows/ci.yml (M)

## 5. Approved references
- #281 acceptance (quoted in #194); ChainOps-Demo-Tickets.md F-17
- Contract-Catalogue.md C-014, C-027 to C-031

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| [#281] CI fails if a core facade is still bound to a stand-in | Needs lead decision | Guard fails on unlisted stubs; C-014 and C-031 are in #194's core set and are allow-listed |
| [#281] Allow-list documented in the PR | Met | PR #543 table |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `node --test .github/scripts/test/stand-in-guard.test.mjs` | guard rules and repository | PASS | 7 tests |
| CI on PR #543 at a8efa966 | all jobs | PASS | before the allow-list contract commit |

## 8. Open points
- OPEN: lead to accept C-014 (`PolicyService.save`, #234) and C-031 (`createProject`) as allow-listed. No production caller was found for either stub.
- OPEN: no ticket removes the `createProject` stub.
- ASSUMPTION: ticket numbers are matched from titles and bodies.
- Limit: an unmarked fake is not detected.
