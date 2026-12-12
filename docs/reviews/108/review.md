# Claude Review - #108 shared test GitHub App and sample contracts repo

## 1. Phase and reviewed revision
- Handoff: docs/reviews/108/handoff.md
- Module / developer / tool: M1 (with platform files) / Trishan / Claude Code
- Review range: `359b8749784f321fb270ef4fea38eb9818cfdb3e...fb2801add5541940659ffe87b39ceff8309e3070` (branch `108-shared-test-github-app`, PR https://github.com/intelli-collective/ChainOps/pull/442, draft)
- Revision check: base SHA, reviewed SHA and changed-file list match. One mismatch after the reviewed SHA, see R108-02.
- Reviewer: Claude (Opus 5.5), 2026-12-12
- Skills applied: code-review. The security and documentation checks were limited to the handoff's focus points; the two sub-skills were not loaded separately.

## 2. Overall decision
**FAIL** - teammates have no push right on the sample repository, so the guide cannot be completed on a second laptop, and two ticket acceptance lines are still open.
Blocking items: R108-01, R108-02, and the open acceptance lines in section 6 (second laptop, result table per platform, runner check).

The relay fix itself is correct and verified.

## 3. Critical findings
None.

## 4. High findings
### R108-01 Teammates cannot do step 5 of the guide
- File: docs/predev/02-Platform/Local-Setup-and-CI-Outline.md:61
- Evidence: step 5 says "change a line in its README and push to `main`". The GitHub API lists `Dulmina03`, `kaveesha-neth`, `achinthailusha` and `Fazreen11` with role `read` on `chainvault-demo`. The permission check for `Dulmina03` returns `push: false`. No team has access. Only `Trishan0` (admin) can push, so the author's own test did not show this.
- Impact: the push is refused for every other member. The visible result and "Follow the guide on a second laptop" cannot pass.
- Recommended fix: give the four members (or a team) write access to `chainvault-demo` and list that access in the "Lead only" table of section 3.1. Do not give write access to anyone outside the team: every linked laptop will run what is pushed there (SET-03).
- Status: CONFIRMED - Open

### R108-02 Handoff does not match the branch head
- File: docs/reviews/108/handoff.md:78
- Evidence: `git diff --stat fb2801ad 18aed4d7` shows `SP-08.md` (2 lines) as well as the handoff. Commit `18aed4d7` adds "deferred to #443" to the status line and to the OPEN item.
- Impact: small. The change is wording only, and no code changed. It is High because the review rules class every revision mismatch as High.
- Recommended fix: name the new head as the reviewed SHA in the next fix round.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R108-03 | Medium | `SP-08.md:16`; branch `108-sp08-probe`, `spike-108/run.mjs` | The "LAN address: Refused" result was not measured. The probe skips every `172.*` address. This laptop's Wi-Fi is in `172.16.0.0/12`, so the probe fell back to `127.0.0.1`, which is the container itself. The output then replaced that value with `<LAN_IP>`, which hid it. The sign: after `network disconnect` these rows still said `ECONNREFUSED`, not `ENETUNREACH`. The reviewer re-ran a corrected copy: published ports are refused on the real LAN address too, so **the conclusion holds**. | Fix the address choice, stop with an error when no LAN address is found, and add a control listener on the LAN address. Re-run and correct the note before #443 uses the probe. | CONFIRMED | Open |
| R108-04 | Low | `spike-108/driver.cjs` | "compose postgres (published)" is fixed to port 5433, the developer's uncommitted local port. On other laptops it is 5432, so the two Postgres rows get the wrong labels. `SP-08.md` does not mention the changed port. | Read the port from `docker port chainops-postgres-1`; mention the local port in the Setup section. | CONFIRMED | Open |
| R108-05 | Low | `Local-Setup-and-CI-Outline.md:136` | SET-03a says a Linux Build container "can reach **only** services that listen on all interfaces". That is wider than the test. Services bound to the LAN or bridge address, other devices on the LAN, and IPv6 were not tested. | Write "of the services tested (IPv4)", and say that other LAN devices were not tested. | CONFIRMED (wording); POSSIBLE (reachability; a probe of those targets would confirm it) | Open |
| R108-06 | Low | `Local-Setup-and-CI-Outline.md:60` | No step in the guide detects a broken private key. `setup/status` only checks that the App ID and key are set (`github-setup.service.ts`, `hasEnvOverrideApp`), and the push test uses only the webhook secret. An unquoted `\n` key therefore passes every step and fails later, in C-03. | Say that step 4 does not check the key, or add a one-line key check. | CONFIRMED | Open |
| R108-07 | Low | `ADR-018-github-integration-security.md:16,47`; FR-M1-005 | These still say one GitHub App per install. The SET-04 exception is recorded only in the setup guide. ADR-007 got an amendment note; ADR-018 did not. | Add a one-line amendment to ADR-018 that points to SET-04. Leave FR-M1-005 as it is: the exception is for team development only. | CONFIRMED | Open |
| R108-08 | Low | Issue #108, PR #442 | The lead decisions (SET-04 exception, deferral to #443) are not on issue #108, which has no comments. The PR changes `docs/predev` but has no `lead-review` label. | Post the decisions on #108 and add the label. | CONFIRMED | Open |

Suggested owner for all of them: Trishan.

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Visible result: a push from a laptop reaches ChainOps through the shared App | PASS on the lead's laptop | Met on the lead's laptop only | The running smee container logs `POST …/api/v1/github/webhook - 200`; `573b3868` is the head of `chainvault-demo` |
| Follow the guide on a second laptop | Not verified | Not verified | Would fail today (R108-01). Also needs a non-author (DoD A19) |
| Record the runner check on a real laptop | Deferred | Not met | Moved to #443 |
| No credentials in chat or in the repo | Met for this diff | Met for the repo; chat not verifiable | Pattern search of the diff found no key, token or channel URL |
| Result table per platform | Partially met | Not met | Linux column only; Docker Desktop moved to #443 |
| C-1 fix chosen | Met | Met | Doc note in `Security-Decisions.md` C-1 and SET-03a |

**Lead decision needed.** The handoff says the lead moved the Docker Desktop work to #443, and #443 says it does not block #108. DoD A22 says a ticket that absorbs others is done only when all its test steps and original acceptance lines pass, and PR #442 says `Closes #108`. Either amend the ticket (issue #108 and `ChainOps-Demo-Tickets.md` S-05) with name and date, or keep #108 open. This review does not waive the two lines.

Not counted as requirements: callback URL `http://localhost:3000/setup` (ASSUMPTION). C-03 test step 1 ("Run /setup with the shared test app") cannot work while the App is set in `.env`: the API answers `M1_SETUP_ALREADY_COMPLETED`. The handoff reports this; C-03 needs new wording.

## 7. Security observations
- **App scope:** GitHub reports `contents: read`, `metadata: read`, event `push`, owner `intelli-collective`, `repository_selection: selected`. This matches section 3.1. A lookup without sign-in returns 404, consistent with a private App.
- **SET-04 exception:** reasonable while the App is installed only on one public repository. The shared key then gives read access to public code only. A leaked webhook secret would allow forged pushes to every member's laptop; the rotation step covers it.
- **Webhook check unchanged:** no application code changed, and the signature check stays in the API.
- **Sample repository:** public, and only the lead can push today. After R108-01 is fixed, the write list decides whose code runs on laptops.
- **Sandbox:** SP-08's Linux conclusion was reproduced (R108-03 corrects the evidence).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| Old route `POST /api/v1/webhooks/github` | 404 | PASS (404) |
| Real push through the relay | PASS, 200 | Seen in the running relay's log; not repeated |
| Wrong secret gives 401 | PASS | Not re-run by hand; `test-integration` passes in CI |
| Throwaway PEM through `docker compose config` | PASS | PASS: quoted keys parse with real line breaks and with `\n`; unquoted `\n` is broken; unquoted line breaks make Compose stop with an error |
| `GET /api/v1/setup/status` | `{"configured":true}` | PASS |
| SP-08 probe | PASS | Same output; LAN rows invalid (R108-03). Corrected copy: same conclusions |
| `pnpm lint`, `pnpm typecheck` | PASS | Not re-run; pass in CI |

- All 14 CI checks pass on PR #442, including unit, integration, e2e and `commit-hygiene`.
- Commits are Conventional with `Refs #108`; no AI attribution lines.
- Missing tests: nothing checks that the relay target in `compose.dev.yaml` matches the API route, which is how this bug got in. Optional.

## 9. Unverified items
- The App is installed only on `chainvault-demo`: GitHub shows "selected" but refused the repository list (403). The lead can confirm it on the App's installation page.
- "Request user authorization during installation", the callback URL and the webhook secret on GitHub: visible only to the App owner.
- The password manager entry exists and members can open it: confirmed when the second person follows the guide.
- Docker Desktop: #443.
- Rows `unknown_repository` and `invalid_signature` in the developer's database: not queried.

---

## Review round 2 - 2026-12-12
- Previous reviewed SHA: `fb2801add5541940659ffe87b39ceff8309e3070`; new reviewed SHA: `761f98f585b21528dbe822221b603fc830225581`; delta reviewed: `fb2801add5541940659ffe87b39ceff8309e3070..761f98f585b21528dbe822221b603fc830225581`
- Independence: the same Claude session wrote these fixes and this round. The human approver should read the delta.

| ID | Previous status | Outcome (Fixed and verified / Partially fixed / Not fixed / Accepted by <owner, date>) | Evidence |
|---|---|---|---|
| R108-01 | Open, High | Partially fixed; the rest is Low | `Dulmina03`, `kaveesha-neth` and `achinthailusha` have write access. `Fazreen11` still has read, and the guide now says to ask the lead |
| R108-02 | Open, High | Fixed and verified | The handoff names the new SHA; only handoff and review files follow it |
| R108-03 | Open, Medium | Fixed and verified | `SP-08.md` has a correction; probe `f955d343` re-run, LAN control reachable, published ports refused |
| R108-04 | Open, Low | Fixed and verified | The port is read from Docker; `SP-08.md` names the local port |
| R108-05 | Open, Low | Fixed and verified | SET-03a reworded |
| R108-06 | Open, Low | Fixed and verified | Guide step 4 reworded |
| R108-07 | Open, Low | Fixed and verified | ADR-018 status line |
| R108-08 | Open, Low | Fixed and verified | Decisions on #108, label on #442 |

| Acceptance line | Result | Evidence |
|---|---|---|
| Result table per platform | Met as amended | S-05 amended by the lead, 2026-12-12; Docker Desktop is in #443 |
| Runner check on a real laptop | Moved to #443 | Same amendment |
| Follow the guide on a second laptop | **Not verified** - Accepted by Trishan, 2026-12-12, without a recorded run | The lead reports that a teammate said it worked. When checked, `chainvault-demo` had pushes from `Trishan0` only |

- New findings: none.
- Decision: **FAIL on one line only** - no Critical or High finding is open, but the second-laptop test (also DoD A19) has no recorded run, and the review rules do not let an accepted risk count as a pass. The lead has accepted this and decides on the merge. A recorded run on PR #442 would change the decision to PASS WITH WARNINGS.
