# Claude Review - #180 P-15 clear messages for empty repository and cancelled install

## 1. Phase and reviewed revision
- Handoff: docs/reviews/180/handoff.md
- Module / developer / tool: M1 (+ one M5 wizard string) / Dulmina / Antigravity
- Review range: 3bf2bc0...1d4cd7a (branch 180-clear-install-and-empty-repo-messages, PR none)
- Revision check: handoff matches the code (base = merge-base, 6 files match, only the handoff doc after the reviewed SHA, all commits have `Refs #180`, no AI trailers)
- Reviewer: Claude (Sonnet 5.5), 2026-12-15
- Skills applied: code-review

## 2. Overall decision
**PASS WITH WARNINGS** - Acceptance met and web tests pass; only Low findings remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R180-01 | Low | apps/web/src/features/m5-platform/project-wizard/wizard.ts:342 | New refusal text has no final full stop; every sibling message ends with one. | Add "." in wizard.ts and wizard.spec.mjs. | CONFIRMED | Open |
| R180-02 | Low | apps/web/src/features/m1-pipeline/github/setup-screen.tsx:270 | "Check your GitHub permissions and try again." shows for every failed callback (network, server, expired), not only access errors. | Show it only for access codes such as M1_INSTALLATION_NOT_ACCESSIBLE, or reword generically. | CONFIRMED | Open |
| R180-03 | Low | apps/web/src/features/m1-pipeline/github/github.ts:208 | `query.error` now wins over state matching, so an unmatched `error` link shows "cancelled". Display only, no security impact. | None needed; optional comment. | CONFIRMED | Accepted-candidate |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Cancel install says so, offers try again | Met | Met | github.ts:208, setup-screen.tsx STOPPED.cancelled and Try again link; unit + DOM tests |
| Empty repo first run ends with a clear reason | Met (ASSUMPTION) | Met at Create | M1_RELEASE_BRANCH_MISSING exists in API/contracts; message mapped in wizard.ts; Trishan to confirm run outcome (LATER-M1-019) |
| [#180] documented outcome | Met | Met | Assumption recorded in handoff |
Not counted as requirements: smee tunnel docs note (OPEN in handoff).

## 7. Security observations
No security surface touched: web message text and link choice only; no permission, webhook or state check changed (state still verified before the callback is posted).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| pnpm --filter @chainops/web test | PASS (185 DOM) | PASS (185/185) |
| pnpm lint, pnpm typecheck | PASS | not re-run |
- Coverage: each AC has a test; no `.skip`/`.only`.
- Missing tests: none important.

## 9. Unverified items
- lint and typecheck not re-run; CI on the PR would confirm.
- Figma 6290:45929 not compared (ticket says no own frame).

## Review round 2
- New reviewed SHA: 770841224df3568d1375d0a6e611d29188251a97 (matches handoff Fix round 1). Delta 1d4cd7a..7708412 touches 4 web files; f853fc2 changes only the handoff. Commits carry `Refs #180`, no AI trailers.

| ID | Outcome |
|---|---|
| R180-01 | Fixed and verified: full stop added in wizard.ts and wizard.spec.mjs. |
| R180-02 | Fixed and verified: permissions hint only for `M1_INSTALLATION_NOT_ACCESSIBLE` (setup-screen.tsx), otherwise "Try again in a moment."; new 500 test asserts the permissions text is absent. |
| R180-03 | No change needed (display only). |

- New findings: none.
- Re-run by reviewer: `pnpm --filter @chainops/web test` PASS (72 + 185, 0 fail); lint PASS; typecheck PASS (cached, 7/7).
- Still open: Trishan to confirm the empty-repo outcome (LATER-M1-019); smee tunnel docs note (OPEN in handoff, not a requirement).

**Overall decision: PASS** - all acceptance criteria met and verified, no open findings above Low.
