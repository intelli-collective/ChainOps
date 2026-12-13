# Claude Review - #156 create a project from a real repository

## 1. Phase and reviewed revision
- Handoff: docs/reviews/156/handoff.md (on the ticket branch)
- Module / developer / tool: M1 (wizard screen: M5) / Trishan / Claude Code
- Review range: 40397386513b24ccf65a504068ec20956a97feab...5a18c4075633a68d1b6a72cfcd1d382ce70ce6cb (branch 156-create-project-real-repo, PR #455, draft)
- Revision check: handoff matches the code. Merge base and the 35 changed files agree; the two commits after the reviewed SHA change only the handoff. The branch merges into `origin/main` (b4b684ff) without conflicts.
- Reviewer: Claude (Opus 5.5), 2026-12-13
- Skills applied: code-review + security-deployment-review (B, G input only, H, K) + documentation-consistency

## 2. Overall decision
**FAIL** - the server side is correct and well tested, but the ticket's visible result is missing: the wizard opens a placeholder page, so Run #1 is not listed on any screen.
Blocking items: R156-01

## 3. Critical findings
None

## 4. High findings
### R156-01 The project opens on a placeholder, not on a list with Run #1
- File: `apps/web/src/features/m5-platform/project-wizard/project-wizard.tsx:177` (navigation); `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/build/page.tsx:5` (target)
- Evidence: on success the wizard pushes `links.builds(...)`, whose page returns `<PlaceholderPage title="Build (CI) Pipeline" />`. `origin/main` has the same placeholder. The real list is in PR #449 (C-05, #175), which is open and still a draft. The handoff itself marks this criterion "Partially met".
- Impact: the visible result ("the project opens with Run #1 in its list") and test step 2 fail on the running app. DoD A23 needs screen, API and data together. A non-author can't pass the test steps without calling the API by hand.
- Recommended fix: merge #449 first, rebase this branch, then show Run #1 in the list after a real wizard run. No change to the M1 code is needed. If the lead wants this merged before #449, the ticket text has to change first.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R156-02 | Low | `apps/api/src/modules/m1-pipeline/application/project-setup.service.ts:181-183`; `project-wizard.tsx` review step | A command the user clears is silently replaced by the Hardhat default (`npm ci`, ...). Neither the pipeline step nor the review step says so, and the review step shows no commands. | Say "Empty uses the default" on the fields, or show the final commands in the review step. | CONFIRMED | Open (Trishan, Fazreen) |
| R156-03 | Low | `apps/api/src/modules/m1-pipeline/application/repositories.service.ts`, `listForOrganization` | The list treats `main` as present when it is the default branch, so an empty repository can be chosen and is refused only at the final Create. The end result is correct (`checkReleaseBranch` asks GitHub). The shortcut is older than this PR (same line at the base commit). | Accept, or check `main` when the repository is chosen (ADR-024 rule 6.1 describes it as step validation). | CONFIRMED | Open (Trishan) |
| R156-04 | Low | `project-wizard.tsx`, Continue button (`!repositories.data`) | If GitHub is disconnected after the list has loaded, a refresh shows "Not connected" but the old data stays cached. Continue stays enabled and an earlier choice can go forward. The server still refuses the creation. | Also disable Continue when `repositories.error` is set. | CONFIRMED by tracing, not reproduced in a browser | Open (Trishan, Fazreen) |
| R156-05 | Low | `docs/predev/07-Development-Plan/Deferred-Decisions/M1.md:100,108` | This ticket decides LATER-M1-001 and LATER-M1-019, but the file still lists them as open. Its own rule is to record `DECIDED (date, #issue)` there. | Record both decisions in this PR. | CONFIRMED | Open (Trishan) |
| R156-06 | Low | `apps/api/src/modules/m5-platform/http/projects.schema.ts:9` | The comment still says "1000 characters per command until M1 sets limits". M1 now sets 500. Behaviour is correct, because M1 checks again. | Update the comment, and the bound if M5 agrees. | CONFIRMED | Open (Fazreen) |
| R156-07 | Low | `docs/predev/04-Contracts/contracts.d.ts`, `createFirstRunInTx`; `packages/contracts/src/m1/project-setup.ts:72`; `Contract-Catalogue.md` C-031 | The package comment and the catalogue now list `M1_RUNS_DISABLED` and `M1_QUOTA_EXCEEDED` for the first run, but `contracts.d.ts` (a Rule-0 file) does not. The catalogue states as fact what the handoff still calls an ASSUMPTION for the lead. | Record the lead's decision, then add the same error line to `contracts.d.ts`. | CONFIRMED | Open (Trishan) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Visible result: the project opens with Run #1 in its list | not listed separately | Not met | R156-01 |
| Run the wizard with the sample repo | Met | Met | Re-run `create-project.int.spec.ts` (real M1, M4, M5; GitHub stubbed) and `wizard-dom.spec.mjs`. The developer's run against real GitHub is reported only. |
| Run #1 is listed | Partially met | Not met on screen | The API lists it (`GET /projects/{id}/runs`, re-run); the page is a placeholder. R156-01 |
| A repo without `main` is refused | Met | Met | 409 `M1_RELEASE_BRANCH_MISSING` with unchanged row counts, re-run |
| Force a failure: no half-made project remains | Met | Met | The last step fails after Run #1; nine row counts unchanged, and a retry succeeds, re-run |
| [#156] Contract suite passes | Met | Met | `project-setup.int.spec.ts`, stand-in and real, re-run |
| [#156] Failure in any step throws so M5 rolls back | Met | Met | `CreateProjectService.step()` throws inside the transaction; `projects.int.spec.ts` re-run |
| DoD A19: run by a non-author | open | Not verified | No record on the issue or PR yet |

Not counted as requirements (proposals or open questions): refusing creation when runs are disabled or the quota is used up (ASSUMPTION, lead to confirm); the character limits (LATER-M1-001 recommended option).

## 7. Security observations
Surfaces checked: B, G (input only), H (GitHub App token use), K. No security finding.
- **B1/B2:** `project.create` is checked before any M1 step. `createProject` also looks the repository up in a fresh GitHub list for the caller's organization, so an old `granted_repositories` row can't be linked. `findForOrgInTx` and `linkGrantedInTx` are scoped by organization; the cross-organization refusal is tested.
- **G input:** the root directory refuses `..`, absolute paths, spaces, shell characters and a leading `-`. Commands are one line of at most 500 characters. Nothing in this change starts a container.
- **H:** the installation token is not stored or logged, and no GitHub call runs inside a transaction (BE-12).
- **K2:** the run, its audit event and `m1.execute-run` are written in one transaction. Two creations for one repository give one 201 and one 409.
- `GET /orgs/{orgId}/github/repositories` now writes to a private table for any `org.view` member. It stores only repository ID, name and default branch, and ADR-024 rule 6.1 is amended to say so.

Decisions needed: lead - confirm that a disabled runner or a used-up quota refuses the project creation.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| API integration: `create-project`, `project-setup`, `github-repositories.controller`, `projects` | included in the full run | PASS, 41 |
| API unit: M1 module and `create-project.service.spec.ts` | PASS (535, full suite) | PASS, 91 (subset) |
| `wizard.spec.mjs` | PASS | PASS, 21 |
| Web, second half of the test script (includes `wizard-screens` and `wizard-dom`) | PASS, 114 | PASS, 114 |
| `pnpm typecheck` (api, web) | PASS | PASS |
| Full API integration suite | FAIL locally, 3 process-start timeouts, disclosed | not re-run; CI `test-integration` passes |
| `tokens.spec.mjs` with spaces in the path | FAIL locally, disclosed | not re-run; CI `test-unit` passes |
| lint, contracts, migrations, OpenAPI drift, e2e | PASS (e2e not run) | not re-run; all 14 CI checks on PR #455 pass at 9aef4b45 |
- Coverage and the quality of the tests: strong. The main spec uses the real modules, counts every table a creation writes, forces the failure at the last step, and checks that the worker's permission check accepts the queued job.
- Missing tests: a browser test from the wizard to the listed Run #1 (possible once #449 is merged).

## 9. Unverified items
- Non-author run of the test steps (DoD A19): someone other than Trishan runs them after R156-01 is fixed.
- The developer's run with a real GitHub installation: reported only; the A19 run would confirm it.
- Match with the six Figma frames: not compared side by side here or in the handoff. The PR body leaves out `6290:45972`, and no code comment mentions it. Screenshots are still missing from the PR.
- Approvals for the C-031 change (new error code): the handoff records the lead's decision; M5's approval (Fazreen) is not on the PR yet.

## Review round 2
- Reviewer: Claude (Opus 5.5), 2026-12-13
- New reviewed SHA: 03286eaca293b14de317748fcefdfa22a2f76fa7 (previous: 5a18c4075633a68d1b6a72cfcd1d382ce70ce6cb)
- Range reviewed: `54e922fc..03286eac`, 8 files
- Revision check: matches the handoff. The merge base with `origin/main` is 8d90de90. `git range-diff` shows all eight earlier commits unchanged by the rebase. The only commit after the reviewed SHA changes the handoff. No AI trailers.

### Decision
**PASS WITH WARNINGS** - every acceptance criterion is met and no Critical or High finding is open. This does not replace the non-author run of the test steps (DoD A19), which is still needed before the ticket is done.

### Earlier findings
| ID | Severity | Outcome | Evidence |
|---|---|---|---|
| R156-01 | High | Fixed and verified | #449 is merged; `build/page.tsx` now renders `RunsScreen`. The local API log shows the wizard's `POST .../projects` (201), then the new project's Build page reading `/runs?limit=10` (200), then the Run #1 page. The database row is Run #1, manual, `main`, `execution_error`, no commit. `parseRunsPage` and the table accept those values, including the empty commit. |
| R156-02 | Low | Fixed and verified | The three fields name the default; the texts equal the server defaults in `pipeline-config.service.ts:41-43`. New test re-run. |
| R156-03 | Low | Accepted by Trishan (lead, M1 owner), 2026-12-13 | Recorded under LATER-M1-019. The server still refuses the creation. |
| R156-04 | Low | Fixed and verified | Continue also checks `repositories.isError`. The new DOM test covers a disconnect after a repository was chosen; re-run. |
| R156-05 | Low | Fixed and verified | Both items are marked DECIDED in `Deferred-Decisions/M1.md`, and the text matches the code. |
| R156-06 | Low | Fixed and verified | The comment is corrected. The bound stays 1000, and M1 refuses more than 500. |
| R156-07 | Low | Fixed and verified | Lead decision recorded. `contracts.d.ts`, the contracts package and the catalogue now list the same two errors. |

### New findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R156-08 | Low | commits `0e080d29`, `03286eac`; PR #455 body | ADR-030 rule 2.4 asks for review fixes as `--fixup` commits, squashed before review is requested again. These two are separate commits that correct code added earlier in the same PR, while the PR body ticks "fix-ups squashed". Both messages are valid and describe coherent steps. | Squash them into the commits they correct, or accept them and correct the PR checkbox. After a squash, record the new SHA and a range-diff in the handoff. | CONFIRMED | Open (Trishan) |

### Acceptance criteria that changed
| AC | Round 1 | Round 2 |
|---|---|---|
| Visible result: the project opens with Run #1 in its list | Not met | Met; rendering traced in the code, not seen (R156-01) |
| Run #1 is listed | Not met on screen | Met (R156-01) |

The other criteria stay Met; their specs were re-run on the rebased code.

### Security
The delta changes no permission check, query, validation rule or job. No new finding.

### Tests
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| API integration: `create-project`, `project-setup`, `github-repositories.controller`, `projects` | PASS, 41 | PASS, 41 |
| API unit: M1 and M5 modules | PASS (539, full suite) | PASS, 374 (subset) |
| `wizard.spec.mjs` | in the first half | PASS, 21 |
| Web test script, second half | PASS, 157 | PASS, 157 |
| `tsc --noEmit` in `apps/api` and `apps/web` | PASS | PASS |
| Full integration suite | not run locally | not re-run; CI `test-integration` passes |
| `tokens.spec.mjs` with spaces in the path | FAIL, disclosed | not re-run; CI `test-unit` passes |
- All 14 CI checks on PR #455 pass at 7c634a92, including `e2e`.

### Still unverified or open before merge
- DoD A19: someone other than Trishan runs the test steps; no record yet (Trishan to arrange). The round 1 "Not verified" row carries forward. It is a Definition of Done gate, not one of the ticket's acceptance criteria, so it does not decide this review's outcome.
- I did not see the runs list in a browser: the Chrome extension was not connected. R156-01 rests on the code, the request log and the database row. The A19 run closes this gap.
- Figma: no side-by-side comparison. The PR body still leaves out `6290:45972`, and its screenshots are missing (Trishan).
- Fazreen's approval (M5 wizard, C-031) is not on the PR, which is still a draft with no reviewer requested.
