# Claude Review - #209 feat(m2): deploy wizard, choose run and environment

## 1. Phase and reviewed revision
- Handoff: docs/reviews/209/handoff.md
- Module / developer / tool: M2 / Dulmina / not stated in the handoff
- Review range: 6afc260fd2e6c13d012f74588b318ad836923474...1a85a12 (branch 209-deploy-wizard-run-and-environment, PR none)
- Revision check: handoff matches the code. Base equals the merge-base with origin/main, the 18 changed files match, and only the handoff follows the reviewed SHA.
- Reviewer: Claude (Sonnet 5.5), 2026-12-13
- Skills applied: code-review. Permission and gate handling were checked here; the separate security and documentation skills were not loaded.

## 2. Overall decision
**FAIL** - the ticket's deployment gate is not built, so none of the three "How to test" steps can be shown on the running app.
Blocking items: R209-01, R209-02

## 3. Critical findings
None.

## 4. High findings
### R209-01 The real deployment gate is missing, although this ticket owns it
- File: apps/api/src/modules/m4-governance/application/temp-stand-in.providers.ts:34
- Evidence: `DEPLOYMENT_GATE` is still a stand-in whose `checkRunForTarget` always rejects. F-08 "Replaces: #209 (T-M4-009), #214" and keeps #209's acceptance lines ("Table test: Approved/System allows Local only; Rejected blocks every target; non-main → NOT_RELEASE_BRANCH", "Contract suites pass"). No other ticket in the demo or post-demo plan replaces this stand-in.
- Impact: every run is blocked on `main`. The service spec sets the answers of a test stand-in and checks that M2 passes them through, so it does not test the gate rules. If F-08 closes as is, the gate has no ticket.
- Recommended fix: ask the lead and Kaveesha (M4) who builds C-013. Either add it to this ticket (change in `m4-governance`, M4 approval needed, with the real side added to `deployment-gate.int.spec.ts`) or create a named M4 ticket and record that #209's two acceptance lines moved there.
- Status: CONFIRMED - Open

### R209-02 The acceptance criteria cannot be met on the running app
- File: apps/api/src/modules/m1-pipeline/application/temp-stand-in.providers.ts:26
- Evidence: the artifact read service is also a rejecting stand-in. The "Accept after" tickets F-07 (#208), F-03a (#225) and C-06 (#177) are all open.
- Impact: no run can be selected, so steps 1 to 3 cannot be run (DoD 23: visible result on the running app). No non-author run is possible.
- Recommended fix: wait for R209-01 and the three tickets, rebase, then run the test steps with seed data.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R209-03 | Medium | apps/api/src/modules/m2-deployment/application/wizard-query.service.ts:104 | A gate failure or outage is returned as `POLICY_BLOCKED`, and the screen shows "Blocked by policy", dropping the message "Deployment gate unavailable". Users get a false reason. The handoff also says the wizard shows `ErrorDisplay` when the gate rejects; it does not. | Keep it fail-closed, but return the failure so the screen shows an error. Listed as ASSUMPTION; owner decision. | CONFIRMED | Open |
| R209-04 | Medium | apps/web/src/features/m2-deployment/wizard/wizard-api.ts:33, wizard.ts:122 | Only the latest 25 runs are loaded and then filtered in the browser. Older approved runs never appear and there is no paging; the empty state then says no eligible runs exist. | Page through runs, or filter eligible runs on the server. | CONFIRMED | Open |
| R209-05 | Medium | apps/web/src/features/m2-deployment/wizard/wizard.ts:122 | Non-main and failed runs are hidden, so the `NOT_RELEASE_BRANCH` row state (wizard.ts:148) is never reached. This conflicts with "[#214] non-eligible runs are shown disabled with the reason" and ADR-027 5.2. LATER-M2-002 recommends listing only Passed `main` runs. | Owner picks one; then show them disabled, or remove the dead branch and record the choice. | CONFIRMED | Open |
| R209-06 | Medium | apps/web/src/features/m2-deployment/wizard/deploy-wizard.tsx:97 | An error from the options request replaces the whole wizard, including the run table, so the user cannot pick another run without reloading. | Show the options error inside the artifact or environment section. | CONFIRMED | Open |
| R209-07 | Medium | apps/api/src/modules/m2-deployment/application/wizard-query.service.ts:159 | `listForRun` and `listForProject` are not caught, unlike the gate and balance calls. A rejection (today, always for artifacts) becomes a 500. | Once the real service is in, add a test for a rejected call and map it to a documented error. | CONFIRMED | Open |
| R209-08 | Low | wizard-query.service.ts:81 | Eligibility returns the gate answer only. Passed and finished are checked in the browser, though ADR-022 8.4 gives M2 the deployability check. Preflight checks again, so this is not a security hole. | Apply the outcome check on the server. | CONFIRMED | Open |
| R209-09 | Low | apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/deployments/new/page.tsx | Nothing links to the wizard and `links.ts` has no entry for it, so it is reachable only by typing the URL. PR #450 leaves "+ New deployment" out. | Add the link in this ticket or a named follow-up (`links.ts` is a lead path). | CONFIRMED | Open |
| R209-10 | Low | apps/web/src/features/m2-deployment/wizard/deploy-wizard.tsx:167 | The hint says "Only runs approved for deployment are listed", but pending and rejected runs are listed (disabled). | Change the text, noting the Figma wording. | CONFIRMED | Open |
| R209-11 | Low | docs/reviews/209/handoff.md | No acceptance-criteria section; the cited `evidence/` images are untracked; no draft PR (AGENTS §6.9). | Add the section, commit or drop the images, open the draft PR. | CONFIRMED | Open |
| R209-12 | Low | wizard specs | Test names use `[AC-209]`, a ticket number, not a requirement ID (TST-02). | Use the AC IDs of the served requirements where they exist. | CONFIRMED | Open |

Owner for all rows: Dulmina (M2).

## 6. Requirements compliance
The handoff lists no acceptance criteria, so these come from the ticket.

| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Test 1: only approved runs are offered | not stated | Not verified | R209-01, R209-02; logic only, with stand-ins |
| Test 2: a blocked choice explains why | not stated | Not verified | R209-03 gives a wrong reason today |
| Test 3: auto-approved run cannot target Sepolia | not stated | Not verified | `environmentRowState` is tested with fixed answers; the rule itself is unbuilt |
| [#209] gate table test | not stated | Not met | R209-01 |
| [#209] contract suites pass | not stated | Not met | Only the stand-in side of C-013 runs |
| [#214] match the Figma wizard frames | not stated | Not verified | Code compared with the images; screen not rendered. Message and Size columns omitted (stated). |
| Figma 6290:41891 (Review blocked) | not stated | Not met | This is the step 4 frame; confirm it belongs to F-09 |
| [#214] non-eligible runs disabled with reason | not stated | Not met | R209-05 |

Not counted as requirements (proposals or open questions): LATER-M2-002, LATER-M2-015, LATER-M2-016.

## 7. Security observations
- Both new routes have `@Requires("deployment.request")`, call `assertCan`, and reject another project's ID. Runs outside the project are omitted or answered as not found.
- A gate failure never allows a target (fail-closed). The reason shown is the problem (R209-03).
- No signer, key, webhook, sandbox or migration change.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm lint` | api and web lint PASS | Root FAIL: Prettier warns on `.github/modernize/.runtime/...`, an untracked local file. Package lint tasks and Prettier on the 18 changed files PASS. |
| `pnpm typecheck` | PASS | PASS |
| `pnpm test` | PASS | PASS (api 537, web 96) |
| wizard integration spec | PASS 3/3 | PASS 3/3 |
| `pnpm test:int` | 72 files passed, 4 failed (6 timeouts) | not re-run |
| `pnpm build` | PASS | not re-run |
| `pnpm test:e2e` | not run | not run |

- Coverage: permission, archived project, out-of-project runs, RPC balance failure and gate error are covered with stand-ins.
- Missing tests: the real gate rules, rejected artifact or environment service, more than 25 runs, options error while a run is selected.

## 9. Unverified items
- The six integration timeouts are reported only; `gh pr checks` needs a PR.
- OpenAPI and api-client drift: run `pnpm openapi:generate` and confirm no diff, or let CI do it.
- Screen layout against Figma: needs the running app.
- Merge overlap with PR #450 (`apps/web/package.json`): check on rebase.

---

## Review round 2 - 2026-12-13
- Previous reviewed SHA: 1a85a12; new reviewed SHA: 56c9cc0; delta reviewed: 1a85a12..56c9cc0
- Revision check: the 9 changed files match the handoff's fix round; only the handoff follows 56c9cc0. No PR yet.
- Reviewer: Claude (Sonnet 5.5)

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R209-01 | Open (High) | Not fixed | The gate is still the stand-in; owner decision pending |
| R209-02 | Open (High) | Not fixed | Gate, artifact service and the "Accept after" tickets are still missing |
| R209-03 | Open | Fixed and verified | A rejected gate gives 503; a failed `Result` is returned; no `POLICY_BLOCKED` substitute |
| R209-04 | Open | Fixed and verified | Cursor paging with "Load more"; eligibility per page |
| R209-05 | Open | Fixed and verified | Non-eligible runs are disabled with a reason (ASSUMPTION recorded) |
| R209-06 | Open | Fixed and verified | Options errors show inside their section; the run table stays |
| R209-07 | Open | Fixed and verified | Both rejections give 503, with tests |
| R209-08 | Open | Fixed and verified | A run that is not finished and passed is never allowed |
| R209-09 | Open | Not fixed | Recorded as OPEN. PR #450 is now merged, so its list screen can link to the wizard |
| R209-10 | Open | Fixed and verified | Hint text changed |
| R209-11 | Open | Partially fixed | Acceptance criteria added; `evidence/` still untracked and no draft PR |
| R209-12 | Open | Partially fixed | Two new names do not match their rule: the gate-failure service test is not F03-03 (Sepolia refuses a run not Approved), and the `test_only` artifact test is not F03-06 (artifact state is not an approval lifecycle). Rename both back |

New findings:

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R209-13 | Medium | (branch) | `origin/main` moved to b4b684f (PR #450). Merging conflicts in `apps/web/package.json`. | Rebase, keep both sets of test paths, re-run the checks. | CONFIRMED | Open |
| R209-14 | Low | deploy-wizard.tsx:76 | A failed "Load more", or a failed eligibility request for a later page, replaces the whole wizard and hides rows already loaded. | Keep the table and show the error below it. | CONFIRMED (code trace) | Open |
| R209-15 | Low | wizard-query.service.ts:99 | Gate, artifact and environment rejections are reported as dependency "database", so logs name the wrong part. Any `PlatformError` thrown by them also becomes a 503. | Re-throw `PlatformError` as is. A better dependency name needs a platform change (lead). | CONFIRMED | Open |

### Acceptance and tests
- Tests 1 to 3 and both [#209] lines: unchanged (Not verified / Not met).
- [#214] non-eligible runs disabled with reason: now Met (unit and DOM tests).

| Command | Re-run result |
|---|---|
| `pnpm lint` | Root FAIL on the same untracked local file (`.github/modernize/.runtime/...`); the other 6 tasks passed |
| `pnpm typecheck` | PASS |
| `pnpm test` | PASS (api 540, web 97) |
| wizard integration spec | PASS 4/4 |
| `pnpm openapi:generate` | PASS, no diff |
| `pnpm test:int` (full), `pnpm build`, `pnpm test:e2e` | not run |

- Decision: **FAIL** - R209-01 and R209-02 are still open. The code fixes that were in scope are done.
