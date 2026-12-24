# Claude Review - #525 refactor(web): add error screens and clean up UI code

## 1. Phase and reviewed revision
- Handoff: docs/reviews/525/handoff.md
- Module / developer / tool: cross-module web + platform / Dulmina / not recorded
- Review range: 3e417181f21163be17a2b1f0233e5ad067c592e3...c578da2604d32151a83b2ad21e4ed4b8171bed81 (branch 525-web-error-screens-cleanup, PR #529)
- Revision check: handoff matches the code
- Reviewer: Claude (Sonnet 5.6), 2026-12-24
- Independence: **limited.** The same Claude session resolved the rebase conflicts, added four page titles, fixed one import and wrote the handoff. A human reviewer should check those parts.
- Skills applied: code-review

## 2. Overall decision
**PASS WITH WARNINGS** - no Critical or High finding; the ticket's test steps are supported by code and CI, but no one other than the developer has run them.
Blocking items: none from this review. Merge still needs owner approval and the non-author test.

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R525-01 | Medium | apps/api/src/modules/m5-platform, apps/api/src/platform/context/correlation-id.ts | The ticket asks for one shared UUID check; only the two M2 copies were replaced. Two M5 copies are case-sensitive, so swapping them changes behaviour. | Lead accepts partial delivery (`Refs #525`), or follow up. Owner: lead. | CONFIRMED | Open |
| R525-02 | Medium | apps/web/src/features/m5-platform (for example auth/auth-shell.tsx:51, audit/audit-screen.tsx:33) | The same unwrapping `problemOf` does is still written inline. | Use the shared `problemOf`, or follow up. Owner: developer. | CONFIRMED | Open |
| R525-03 | Low | apps/web/src/app/(auth)/setup/page.tsx, apps/web/src/app/dev/ui/page.tsx | With the title template these read "Set up ChainOps · ChainOps" and "ChainOps UI foundation · ChainOps". | Drop "ChainOps" from the page title, or use `title.absolute`. | CONFIRMED | Open |
| R525-04 | Low | apps/web/src/features/{m1-pipeline,m2-deployment,m3-monitoring,m5-platform}/AGENTS.md | Blank lines added to agent files: unrelated to the ticket, and these are lead-path files. | Revert them. | CONFIRMED | Open |
| R525-05 | Low | apps/web/src/app/error.tsx, loading.tsx | No automated test for the new screens. | Add a render test for the error screen. | CONFIRMED | Open |
| R525-06 | Low | apps/web/src/app/error.tsx | No `global-error.tsx`, so an error in the root layout shows the Next.js default screen. | Add one if the ticket owner wants full coverage. | CONFIRMED | Open |

## 6. Requirements compliance
| AC | Handoff status | Review result | Evidence |
|---|---|---|---|
| Forced render error shows the ChainOps screen | Met | Met (code inspection, not run) | `app/error.tsx` follows the Next.js file convention; CI build passes. It shows only the digest, no message or stack. |
| Unknown URL shows the not-found screen | Met | Met (code inspection, not run) | `app/not-found.tsx` is unchanged. |
| Deploy wizard behaves as before | PARTIAL | Met (tests and diff, Review step not run by hand) | Hook body matches the old component body; markup differs only by placement and formatting; wizard tests pass. |

## 7. Security observations
M2 cursor id check: the shared pattern is identical to the two removed ones, including case-insensitivity. The error screen leaks no error text. No auth, permission, approval, signer, webhook or sandbox code changed.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm typecheck` | PASS | PASS |
| `pnpm test` | PASS | PASS |
| `pnpm exec turbo run lint --continue` | PASS | PASS |
| `gh pr checks 529` | PASS | PASS (seen in CI) |
- New tests cover `isUuid` and `problemOf`; wizard behaviour relies on the existing tests.
- Missing tests: error and loading screens, page titles.

## 9. Unverified items
- The three manual test steps on `c578da26` (a non-author must run them, including the wizard's Review step).
- The four titles added during the rebase are new wording; the M3 owner should confirm it.
- The 93-file diff was reviewed by area; the repeated title-only page changes were checked by search, not read one by one.

## Review round 2 - 2026-12-24
- Previous reviewed SHA: c578da26; new reviewed SHA: de2737f5; delta: autosquashed title and `AGENTS.md` changes only (same base 3e417181).
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R525-03 | Open | Fixed and verified | Both pages set `title.absolute`; typecheck passes. |
| R525-04 | Open | Fixed and verified | No `AGENTS.md` file in `git diff origin/main...de2737f5`. |
- Still open: R525-01, R525-02 (Medium), R525-05, R525-06 (Low).
- New findings: none
- Decision: **PASS WITH WARNINGS** - unchanged; the non-author test is still to be done.
