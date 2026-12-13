# Claude Review - #203 feat(m2): deployments list and detail

## 1. Phase and reviewed revision
- Handoff: docs/reviews/203/handoff.md
- Module / developer / tool: M2 / Dulmina03 / Claude Code
- Review range: `4039738...87bf050` (branch `203-deployments-list-and-detail`, head `89c1160`, PR #450). `87bf050..89c1160` changes only the handoff.
- Revision check: mismatch in the SHAs, see R203-01. The changed-file list matches.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-13
- **Not an independent review:** the same Claude Code chat that wrote this code wrote this report. The module owner should treat it as a self-review.
- Skills applied: code-review + security-deployment-review (surfaces F, J). Requirements compared by hand with M2.2.F02 and M2.3.F01.

## 2. Overall decision
**FAIL** - the handoff names a base and reviewed SHA that are not on the branch. The code itself has no Critical or High defect.
Blocking items: R203-01 (documentation only). With it fixed and no code change, the result would be PASS WITH WARNINGS.

## 3. Critical findings
None.

## 4. High findings
### R203-01 The handoff does not match the code
- File: docs/reviews/203/handoff.md:8
- Evidence: the handoff says base `2f240ae`, reviewed code head `994f9eb`. After two rebases the merge base is `4039738` and the same work ends at `87bf050`; `994f9eb` is not in the branch. §7 still says no non-author has run the test steps (Fazreen did, at `f1785aa`, recorded on the PR).
- Impact: a reader cannot pin down what was reviewed or tested.
- Recommended fix: update §1 to `4039738` / `87bf050`, and §7 to record the non-author run.
- Note: `git range-diff 2f240ae..994f9eb 4039738..89c1160` shows six of the seven commits unchanged; one differs by the `apps/web/package.json` conflict resolution.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R203-02 | Medium | apps/web/src/features/m2-deployment/deployments/deployments.ts:40 | The API returns `constructorArgs`, `runId`, `artifactSha256` and `requestedByUserId`, but the screen parses and shows none of them. M2.3.F01 §11 step 3 asks for saved constructor values, run, artifact and deployer on inspection; §24 asks for all §6.4 evidence when available. The handoff §10 does not mention constructor values. | Owner decides: show constructor values (and run/artifact reference) in this ticket, or open a follow-up and list it in §10. | CONFIRMED | Open - owner: Dulmina |
| R203-03 | Medium | apps/web/src/features/m2-deployment/deployments/deployment-detail-screen.tsx:171 | A confirmed deployment shows no contract address (M2.2.F02 §16). The deployments API does not return it; it is in the Registry. Listed in handoff §10. | Follow-up ticket: add the address to the detail read, or rely on the Registry screen and record that. | CONFIRMED | Open - owner: Dulmina |
| R203-04 | Low | apps/web/src/features/m2-deployment/deployments/deployments-list-screen.tsx:38 | If page 2 or later fails to load, the whole screen becomes the error panel. "Try again" is the only way back; there is no Previous button. | Keep the pagination controls on error. | CONFIRMED | Open - owner: Dulmina |
| R203-05 | Low | apps/web/src/features/m2-deployment/deployments/deployments.ts:197 | `confirmed` with `sync_failed` counts as final, so a later Registry sync retry does not appear until the page is reloaded. | Revisit when the sync retry is built. | CONFIRMED | Open - owner: Dulmina |
| R203-06 | Low | apps/api/test/support/m2/demo-deployments.ts:131 | The seed reports "conflict" unless exactly one Registry entry exists for the demo attempts. If a later job confirms the demo pending or unknown attempt and registers it, re-seeding fails, although the comment says attempts may move on. | Require at least the seeded entry rather than exactly one. | POSSIBLE - confirm once a confirmation job exists | Open - owner: Dulmina |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| C-07: seeded deployments show each status | Done | Met | `[AC-M2.3.F01-01]`, `[AC-M2.3.F01-06]`; non-author run on the PR |
| C-07: Unknown shows the reconciliation note | Done | Met | `[AC-M2.2.F02-01]`; non-author run |
| C-07: an outsider gets not found | Done | Met | `[AC-M2.3.F01-03]`, `[-07]`; non-author run |
| [#203] Match the Figma deployments frames | Done, differences in §10 | Met with the listed differences (not yet accepted by a human owner) | Non-author comparison; not re-compared by this review |
| M2.2.F02: exact pending stage, 1 / 2 confirmations, failure reason | Done | Met | `[AC-M2.2.F02-02..05]` |
| M2.3.F01: full evidence in detail | Partly | Not a C-07 acceptance line; gap tracked | R203-02, R203-03 |

Not counted as requirements (proposals or open questions): filters, sort and page size (M2.3.F01 §25); how Unknown is worded for users (M2.2.F02 §10/§16 call it internal; ADR-025 3.1 and the ticket show it - handoff §9).

## 7. Security observations
- F: the screens only read. The two "refresh" buttons call `refetch`; nothing sends or retries a transaction. Seeded history has no job and no signing.
- J: a pattern scan of the diff for keys, tokens and 32-byte hex literals found nothing. Seed wallets are address only, with no key and no RPC URL.
- Access: reads go through the existing `project.view` check, which answers not found. The screen hides cached data on 401, 403 and 404 (tested). `errorMessage` is rendered as text, not HTML (tested).
- The seed accepts only database `chainops` with role `chainops_app` (provision.ts).

**Decisions needed** (from handoff §9, unchanged): lead - side effects of the demo rows on ChainVault (permanent Unknown and pending attempts block archive; confirmed Sepolia row without approval or audit events). M1 owner - the M1 fixture rows in `test/support/m1/demo-release.ts`.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/web test` | 45 + 89 passed | PASS at `89c1160` (57 + 122; `main` added tests) |
| `vitest run test/demo-seed deployments.controller` | demo-seed: 60 passed | PASS (4 files, 62 tests) |
| `pnpm typecheck`, `pnpm test`, `pnpm build` | PASS | PASS at `89c1160` |
| `pnpm lint` | root fails on a git-ignored local file | Same result on the first rebase; CI `lint` passes |
| `pnpm test:int`, `pnpm test:e2e` | not run locally | PASS in CI on `89c1160` |
- Coverage and the quality of the tests: the three "How to test" steps have automated tests, including the outsider case against PostgreSQL. Screen tests render static markup.
- Missing tests: list pagination (cursor history, next and previous); the polling hooks wired into the screens.

## 9. Unverified items
- Figma match: relies on the author's comparison and the non-author run.
- CSS (`deployments.module.css`) was not reviewed line by line.
- Buttons and pagination in a browser: the non-author report lists them as not tested.
- Size: about 1,700 added lines against the ~600 aim (ADR-030), so one pass may have missed detail.

---

## Review round 2 - 2026-12-13
- Previous reviewed SHA: `87bf050`; new reviewed SHA: `87bf050` (unchanged). Delta: `docs/reviews/203/handoff.md` only, no code.
- Same self-review limit as round 1.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R203-01 | Open (High) | Fixed and verified | handoff §1 names `4039738` / `87bf050`, which match `git merge-base origin/main HEAD` and the last code commit; §7 records the non-author run |
| R203-02, R203-03 | Open (Medium) | Not fixed; kept as warnings, owner Dulmina | no code change |
| R203-04, R203-05, R203-06 | Open (Low) | Not fixed; kept as warnings, owner Dulmina | no code change |

- Figma differences (handoff §10): accepted by Dulmina (M2 module owner, also the author), 2026-12-13.
- New findings: none
- Decision: **PASS WITH WARNINGS** - no open Critical or High finding and the C-07 acceptance lines are met; R203-02 to R203-06 remain.
