# ChainOps — all tickets, demo to full product (PROPOSED, 11 Dec 2026)

Demo: Mon 21 Dec. Build in parallel; full product v0.2.0 on Thu 31 Dec. Sign off modules in the order listed; TM14 is last.

**Start after** = needed before work begins (seed data is enough otherwise). **Accept after** = must be real before this ticket is accepted.

Sizes: S, M, L. Test steps are proposals. Lines under "Original acceptance" are copied from `tickets.json`.

## TM0 — Setup (sign-off target Sat 12 Dec)

### S-01 · fix(m5): project-scoped routes resolve the organization
**Owner:** Fazreen (M5) · **Size:** S · **Start after:** now · **Accept after:** —

As a project member, the runs and deployments APIs answer instead of returning 500.

How to test:
1. Call the runs and deployments list for your project: 200.
2. Call them for a project in another organization: 404.
3. Int specs for both use the real context factory.

### S-02 · chore(platform): demo seed with test users and a project
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** now · **Accept after:** S-01

As a tester, one command gives me an organization, test users and a project without GitHub.

How to test:
1. Run `pnpm db:seed:demo` twice: no duplicates.
2. Sign in as owner, admin, PM, developer and outsider.
3. With the hosted install profile the command refuses to run.

Replaces: #193 (T-P-019)

Original acceptance:
- [#193] Running it twice is safe (second run reports 'already seeded')
- [#193] Refuses to run when `NODE_ENV=production`

Proposed change to #193: refuse on the hosted install profile (the original says `NODE_ENV=production`).

Serves: M5.4.F01, TST-06

### S-03 · docs(platform): serve API docs in dev only
**Owner:** Dulmina (M2) · **Size:** S · **Start after:** now · **Accept after:** —

As a developer, I can read and try the API at /api/docs.

How to test:
1. Open /api/docs in dev.
2. With the hosted profile it is not available.
3. The guide explains Origin, cookie session and Idempotency-Key.

### S-04 · ci(platform): restore required checks and add smoke e2e
**Owner:** Trishan (M1) · **Size:** S · **Start after:** now · **Accept after:** —

As the lead, a broken PR cannot be merged.

How to test:
1. A PR with a failing integration test cannot be merged.
2. The branch rules list integration, migrations, OpenAPI drift, commit hygiene and smoke e2e.

Replaces: #297 (T-P-031)

Partial: #297, remaining coverage targets stay open.

Original acceptance:
- [#297] A PR lowering domain coverage below 70 % fails
- [#297] `e2e` listed as required in the ruleset

Serves: ADR-030 r7.3, ADR-030 r7.5, TST-15

### S-05 · chore(m1): shared test GitHub App and sample contracts repo
**Owner:** Trishan (M1) · **Size:** M · **Start after:** now · **Accept after:** —

As a member, I can connect GitHub on my laptop in about 10 minutes.

How to test:
1. Follow the guide on a second laptop.
2. Record the runner check on a real laptop.
3. No credentials in chat or in the repo.

Replaces: #108 (T-SP-08), #387

Original acceptance:
- [#108] Result table per platform
- [#108] C-1 fix chosen (doc note or dev-port change)

Serves: ADR-015 r7, R-09, SP-08

### W-01 · docs(platform): adopt the module sign-off workflow
**Owner:** Trishan (M1) · **Size:** S · **Start after:** now · **Accept after:** —

As the team, our rules and agent files describe how we now work.

How to test:
1. AGENTS.md, Definition of Done, templates and the three skill copies say the same thing.
2. ADR-030 and ADR-031 are amended where review rules change.

### TM0-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] A clean clone starts with `pnpm dev`.
- [ ] The demo seed runs twice without duplicates.
- [ ] Runs and deployments APIs answer 200 or 404, never 500.
- [ ] CI required checks include integration, migrations, OpenAPI drift and smoke e2e.

## TM1 — Account (sign up, sign in, sign out) (sign-off target Sat 12 Dec)

### C-02 · feat(m5): sign out from the profile menu
**Owner:** Fazreen (M5) · **Size:** S · **Start after:** now · **Accept after:** —

As a signed-in user, I can sign out from the header.

Figma: Profile popup 6290:44560

How to test:
1. Sign in, open the profile menu, sign out.
2. Press Back: no protected data is shown.
3. Stop the API and try again: an error is shown.

Replaces: #149 (T-M5-024)

Partial: #149, account and password change stay for later.

Original acceptance:
- [#149] Match Figma Account frame

Serves: LATER-M5-004, M5.2.F04

### TM1-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Sign up with a new email.
- [ ] Sign out, then sign in again.
- [ ] Enter a wrong password and see an error with no hint whether the account exists.
- [ ] After sign out, open a protected page: you are sent to sign in.

## TM2 — Organization and notifications (sign-off target Sun 13 Dec)

### C-01 · feat(m5): notification bell and inbox
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** now · **Accept after:** S-02

As a member, I can see my notifications and mark them read.

Figma: 6290:40484, popup 6290:44563

How to test:
1. Seeded developer: bell shows the unread count.
2. Open one: it is marked read and the count drops.
3. Another user cannot read it (404).
4. API down: error state.

Replaces: #146 (T-M5-018)

Original acceptance:
- [#146] Match the Figma notification frames
- [#146] Opening a notification marks it read
- [#146] Link opens the right resource

Serves: M5.7.F01, M5.7.F02

### TM2-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] As a new user, create an organization and see its empty projects list.
- [ ] As a second user, open that organization URL: not found.
- [ ] As a seeded developer, open the bell and inbox and mark one notification read.

## TM3 — GitHub connection and project (sign-off target Mon 14 Dec)

### C-03 · feat(m1): connect GitHub to an organization
**Owner:** Trishan (M1) · **Size:** S · **Start after:** S-05 · **Accept after:** S-05

As an org owner or admin, I can connect GitHub and see its status.

Figma: 6290:43516, 6290:46202; /setup has no frame

How to test:
1. Run /setup with the shared test app.
2. Integrations page shows Connected.
3. An org member without rights sees read-only.
4. Remove access on GitHub: the page shows the problem.

Replaces: #153 (T-M1-007)

Original acceptance:
- [#153] Match the Figma Integrations frame
- [#153] Members without rights see read-only state

Serves: M1.1.F01, M1.1.F02

### C-04 · feat(m1): create a project from a real repository
**Owner:** Trishan (M1) · **Size:** M · **Start after:** C-03 · **Accept after:** C-03

As an org owner or admin, I can create a project and get Run #1.

Figma: 6290:40083, 40609, 45929, 40652, 40172, 45972

How to test:
1. Run the wizard with the sample repo.
2. Run #1 is listed.
3. A repo without `main` is refused.
4. Force a failure: no half-made project remains.

Replaces: #156 (T-M1-012)

Original acceptance:
- [#156] Contract suite passes
- [#156] Failure in any step throws so M5 rolls back

Serves: ADR-024 r6, C-031, M1.3.F01, createFirstRunInTx

### TM3-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Connect the shared test GitHub App to the organization.
- [ ] Create a project from the sample contracts repository.
- [ ] Run #1 appears for the project.
- [ ] As an organization member without rights, you cannot connect GitHub or create a project.

## TM4 — Pipeline run (checkout, build, test, artifacts) (sign-off target Wed 16 Dec)

### C-05 · feat(m1): runs list and run detail with live status
**Owner:** Achintha (M3) · **Size:** M · **Start after:** S-01 · **Accept after:** S-01, S-02

As a project member, I can see runs and open one.

Figma: 6290:40704, 40785, 46007, 40820, 40995

How to test:
1. Seeded runs show each status.
2. A running run updates without refresh; polling stops at the end.
3. An outsider gets not found.
4. API down: error state.

Replaces: #175 (T-M1-023)

Original acceptance:
- [#175] Match the Figma Build (CI) Pipeline and run detail frames
- [#175] Polling stops at a terminal state

Serves: LATER-M1-007, M1.4.F02

### F-01a · feat(m1): checkout stage with masked logs
**Owner:** Trishan (M1) · **Size:** L · **Start after:** S-05 · **Accept after:** C-04, C-05

As a member, a push checks out my code and I can read the log.

Figma: 6290:40863

How to test:
1. Push to `main`: the exact commit is checked out.
2. The installation token is not in any log.
3. A deleted commit ends as Execution error.

Replaces: #196 (T-M1-015), #197 (T-M1-018)

Original acceptance:
- [#196] Fixture repo checked out at the exact SHA
- [#196] Token absent from stored logs (test)
- [#197] Secret echoed by fixture is masked in stored logs
- [#197] Log over budget is truncated with a marker

Serves: ADR-015 r10, ADR-015 r8, ADR-015 r9, ADR-018, LATER-M1-008, LATER-M1-012, M1.4.F01, M1.4.F02

### F-01b · feat(m1): build stage in the sandbox
**Owner:** Trishan (M1) · **Size:** M · **Start after:** F-01a · **Accept after:** F-01a

As a member, my contracts compile and I see failures.

Figma: 6290:40863, 46042

How to test:
1. The sample repo builds.
2. A compile error ends Compile failed.
3. Network is cut after install.

Replaces: #210 (T-M1-016)

Original acceptance:
- [#210] ChainVault builds; broken package.json → documented outcome
- [#210] Network disconnected after install (test)

Serves: ADR-015 r4, ADR-015 r7, ADR-026 r3, IMP-M1-003, M1.4.F01

### F-02 · feat(m1): test stage and final run outcome
**Owner:** Trishan (M1) · **Size:** L · **Start after:** F-01b · **Accept after:** F-01b

As a member, my tests run and the run ends Passed or Failed.

Figma: 6290:40906, 40995

How to test:
1. A failing test ends Test failed.
2. A slow test hits the time limit.
3. The outcome never changes once set.

Replaces: #224 (T-M1-017), #174 (T-M1-021)

Original acceptance:
- [#224] Failing fixture test → Test failed
- [#224] Sleep fixture beyond the limit → killed and recorded
- [#174] Table test of the mapping
- [#174] Policy blocked → no approval entry; Passed → M4 hook called once

Serves: ADR-015 r10, ADR-015 r6, ADR-026 r12, ADR-026 r2, ADR-026 r5, C-010, IMP-M1-002, IMP-M1-009, M1.4.F01, run.failed

### F-03a · feat(m1): extract and store build artifacts
**Owner:** Trishan (M1) · **Size:** M · **Start after:** F-01b · **Accept after:** F-01b

As the scanner and deployer, I read an immutable artifact with a fingerprint.

Figma: 6290:40949

How to test:
1. A passed build stores ABI and bytecode with SHA-256.
2. Changing the stored file is detected.
3. Mocks are marked Test only.

Replaces: #225 (T-M1-019)

Original acceptance:
- [#225] Symlinked artifact refused
- [#225] Fingerprint recheck helper detects a changed file
- [#225] Contract suite passes

Serves: ADR-015 r11, ADR-026 r6, ADR-026 r9, C-017, C-036, IMP-M1-006, M1.5.F01

### F-03b · feat(m1): artifacts screen
**Owner:** Trishan (M1) · **Size:** M · **Start after:** F-03a · **Accept after:** F-03a

As a member, I can see the artifacts of a run. First to cut after Sepolia and audit.

Figma: 6290:40949, 44048

How to test:
1. Open a passed run and its artifacts.
2. An outsider gets not found.

Replaces: #242 (T-M1-037)

Partial: #242, any detail or download not built here stays open.

Original acceptance:
- [#242] Match Figma Build Artifacts frames

Serves: LATER-M1-011, M1.5.F02

### TM4-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Push a commit to `main` and watch the run move through its stages.
- [ ] Logs are readable and show no token or secret.
- [ ] Push a compile error: the run ends Compile failed. Push a failing test: it ends Test failed.
- [ ] A passed run has an artifact with a SHA-256 fingerprint.

## TM5 — Security scan and policy (sign-off target Thu 17 Dec)

### F-04b · feat(m4): scans list, scan detail and finding
**Owner:** Kaveesha (M4) · **Size:** M · **Start after:** S-02 · **Accept after:** F-04a

As a member, I can read what Slither found.

Figma: 6290:44645, 44687, 41393

How to test:
1. Start on seeded findings.
2. Filter by severity and open a finding.
3. A run with no findings shows an empty state.
4. An outsider gets not found.

Replaces: #220 (T-M4-010), #231 (T-M4-011)

Original acceptance:
- [#220] Contract suite passes
- [#220] Project scoping test
- [#231] Match the Figma Security Scans frames
- [#231] Severity badges use shared status badge

Serves: C-016, M4.1.F02, M4.2.F01

### F-04a · feat(m4): Slither stage with finding counts
**Owner:** Kaveesha (M4) · **Size:** L · **Start after:** S-02 · **Accept after:** F-01b, F-03a, C-05

As a member, each run is scanned and shows counts by severity.

Figma: 6290:41116

How to test:
1. A real run produces findings on run detail.
2. A scanner crash ends as Execution error, never Passed.
3. Needs the M1 RunSandbox.

Replaces: #207 (T-M4-004), #226 (T-M1-020), #237 (T-INT-003)

Original acceptance:
- [#207] Golden test on ChainVault output
- [#207] Malformed JSON test
- [#226] Contract suite passes
- [#226] M4 cannot run outside the run's container (test)
- [#237] Run outcome and policy result match the fixture's expected findings
- [#237] Scan visible on `/security/scans`

Serves: ADR-021, ADR-022 r6, ADR-026 r13, C-008, C-009, LATER-M4-001, M1.4.F01, M4.1.F01, M4.1.F02, M4.3.F02

### F-05 · feat(m4): release policy stage
**Owner:** Kaveesha (M4) · **Size:** M · **Start after:** S-02 · **Accept after:** F-04a, F-02

As a member, a risky run is blocked by policy.

Figma: 6290:44565, 46159

How to test:
1. A blocking finding ends Policy blocked.
2. A clean run passes and records the policy version.

Replaces: #219 (T-M4-006)

Original acceptance:
- [#219] Table tests for precedence
- [#219] Contract suite for StageService passes

Serves: ADR-022 r5, C-009, D-STATE-009, M4.3.F02

### TM5-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] A passed run shows Slither finding counts by severity.
- [ ] Open the scan and one finding.
- [ ] A commit with a blocking finding ends Policy blocked.

## TM6 — Approval (sign-off target Thu 17 Dec)

### F-06 · feat(m4): finished runs appear in Approvals
**Owner:** Kaveesha (M4) · **Size:** M · **Start after:** S-02 · **Accept after:** F-02, F-05

As an approver, I see runs waiting for me.

Figma: 6290:41539

How to test:
1. A passed `main` run shows Pending.
2. A blocked or non-main run does not appear.
3. With "Require human approval" off, an Allowed run shows Auto-approved (Local only).

Replaces: #184 (T-M4-007), #221 (T-M4-012)

Original acceptance:
- [#184] State-machine unit tests
- [#184] Blocked run → no entry; Local + human approval off → Approved/System
- [#184] Contract suite passes
- [#221] Match the Figma Approvals frame
- [#221] Developers not on the list see read-only state

Serves: ADR-022 r2, ADR-022 r3, ADR-022 r9, C-010, IMP-M4-001, LATER-M4-009, M4.4.F01, M4.5.F02, T-26, T-27, m4.run.auto_approved, run.awaiting_approval

### F-07 · feat(m4): approve or reject a run
**Owner:** Kaveesha (M4) · **Size:** M · **Start after:** S-02 · **Accept after:** F-06

As an approver, I decide with a reason, once.

Figma: 6290:41579, 41659, 41693, 6801:23125

How to test:
1. Approve one run, reject another with a reason.
2. Two decisions at once: only one wins.
3. A non-approver is refused and the refusal is audited.
4. Self-approval off: the initiator is refused.

Replaces: #208 (T-M4-008), #232 (T-M4-013), #238 (T-INT-004)

Original acceptance:
- [#208] Two concurrent decisions → one wins, other gets the documented error
- [#208] One test per refusal code
- [#208] TST-09 archived + denied tests
- [#232] Match the Figma approval review frame
- [#232] Double click sends one decision (Idempotency-Key)
- [#238] E2E green; audit `m4.run.approved` present
- [#238] Developer not on the list cannot approve

Serves: ADR-022 r4, C-010, C-012, IMP-M4-002, LATER-M4-011, M4.4.F01, M4.4.F02, M4.5.F01, M4.5.F02, m4.run.approval_refused, m4.run.approved, m4.run.rejected, m4.run.self_approval_used, run.awaiting_approval

### G-01 · feat(m5): turn on self-approval for a project (NEW)
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** S-02 · **Accept after:** F-07

As the project PM, I can allow self-approval so the demo has a valid approver.

Figma: Governance settings frame (look up on the final page)

How to test:
1. PM turns it on: the PM can approve their own run and it is marked self-approval.
2. Org admin who is not PM cannot change it.
3. The change is audited.

### TM6-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] A passed run from `main` appears under Approvals.
- [ ] Approve one run; reject another with a reason.
- [ ] A user who is not an allowed approver is refused.
- [ ] With self-approval off, the person who pushed cannot approve their own run.

## TM7 — Environments, deployment and registry (sign-off target Fri 18 Dec)

### C-06 · feat(m1): environments list and add
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** S-02 · **Accept after:** S-02

As the PM, I can add Local and Sepolia environments.

Figma: 6290:40353, 44770, 46324, 46591

How to test:
1. Add Local Hardhat.
2. A wrong chain ID is refused.
3. The RPC URL is never shown again.
4. A developer cannot edit.

Replaces: #177 (T-M1-029)

Original acceptance:
- [#177] Match the Figma Environments frames
- [#177] RPC URL never shown

Serves: M1.6.F01, M1.6.F02

### C-07 · feat(m2): deployments list and detail
**Owner:** Dulmina (M2) · **Size:** M · **Start after:** S-01, S-02 · **Accept after:** S-01, S-02

As a member, I can follow deployments.

Figma: 6290:41811, 41983, 42019, 42053, 42087, 42121

How to test:
1. Seeded deployments show each status.
2. Unknown shows the reconciliation note.
3. An outsider gets not found.

Replaces: #203 (T-M2-011)

Original acceptance:
- [#203] Match the Figma deployments frames
- [#203] Unknown shows the reconciliation note

Serves: M2.2.F02, M2.3.F01

### F-08 · feat(m2): deploy wizard, choose run and environment
**Owner:** Dulmina (M2) · **Size:** M · **Start after:** S-02 · **Accept after:** F-07, F-03a, C-06

As a member, I can only pick runs that are allowed to deploy.

Figma: 6290:45224, 45274, 41891

How to test:
1. Only approved runs are offered.
2. A blocked choice explains why.
3. An auto-approved run cannot target Sepolia.

Replaces: #209 (T-M4-009), #214 (T-M2-009)

Original acceptance:
- [#209] Table test: Approved/System allows Local only; Rejected blocks every target; non-main → NOT_RELEASE_BRANCH
- [#209] Contract suites pass
- [#214] Match the Figma Release (CD) Pipelines wizard frames
- [#214] Non-eligible runs are shown disabled with the reason

Serves: ADR-022 r1.2, ADR-022 r8, C-011, C-013, DEC-M2-002, LATER-M2-002, LATER-M2-015, LATER-M2-016, M1.6.F02, M2.1.F01, M2.1.F02, M4.5.F03

### F-09 · feat(m2): wizard arguments, estimate and review
**Owner:** Dulmina (M2) · **Size:** M · **Start after:** F-08 · **Accept after:** F-08

As a member, I see arguments and cost before deploying.

Figma: 6290:45319, 41847, 45386

How to test:
1. Enter constructor arguments; bad values are refused.
2. Estimate and maximum cost are shown.
3. Low balance blocks.

Replaces: #212 (T-M2-005), #229 (T-M2-010)

Original acceptance:
- [#212] Estimate against hardhat-node (TST-12)
- [#212] Above cap → refused with code
- [#229] Match the Figma wizard frames
- [#229] Invalid argument shows field error from the server

Serves: ADR-014, ADR-025 r8, IMP-M2-008, LATER-M2-003, M2.1.F02, M2.1.F03

### F-10a · feat(m2): deploy now on Local Hardhat
**Owner:** Dulmina (M2) · **Size:** L · **Start after:** S-02 · **Accept after:** F-09

As a member, my approved contract is sent and shows Pending.

Figma: 6290:41983, 44862

How to test:
1. Deploy: Pending with a transaction hash.
2. Double click sends one transaction.
3. Reject the run before signing: nothing is sent.
4. Signer part is built with M1.

Replaces: #213 (T-M2-006), #239 (T-M1-028)

Original acceptance:
- [#213] TST-08: job delivered twice → one broadcast
- [#213] Crash after storing raw tx → rebroadcast same tx (integration on hardhat-node)
- [#213] Refusal does not block the wallet key
- [#239] One test per refusal reason
- [#239] Key material zeroed/not retained after signing (per ADR-017)
- [#239] Contract suite passes

Serves: ADR-017 r1, ADR-017 r2, ADR-017 r3, ADR-017 r4, ADR-025 r4, BR-019, C-020, C-021, IMP-M2-003, M1.6.F03, M2.2.F01, m1.signer.signing_refused, m1.signer.transaction_signed, m2.deployment.submitted

### F-10b · feat(m2): confirm deployment and notify
**Owner:** Dulmina (M2) · **Size:** M · **Start after:** F-10a · **Accept after:** F-10a, C-01

As the requester, I see Confirmed or Failed and get a notification.

Figma: 6290:42019, 42053

How to test:
1. Status changes without refresh.
2. A reverting constructor shows Failed.
3. One notification only.

Replaces: #228 (T-M2-007)

Original acceptance:
- [#228] Reverted deployment → Failed with reason
- [#228] Confirmation count respected per network

Serves: ADR-025 r3, C-036, M2.2.F02, deployment.confirmed, deployment.failed, m2.confirm-deployment, m2.deployment.confirmed, m2.deployment.failed

### F-11 · feat(m2): contract registry and contract page
**Owner:** Dulmina (M2) · **Size:** L · **Start after:** S-02 · **Accept after:** F-10b

As a member, I find the deployed contract.

Figma: 6290:42209, 42244, 43427

How to test:
1. The confirmed contract is listed with its address and ABI.
2. Deploy again: the new version supersedes the old.
3. An outsider gets not found.

Replaces: #244 (T-M2-008), #265 (T-M2-012), #282 (T-M2-015), #259 (T-INT-005)

Partial: #282, watcher status needs M3 reads.

Original acceptance:
- [#244] Replay returns the existing entry
- [#244] Version unique per family
- [#244] Handoff job sent only when the setting is on
- [#265] Contract suite passes
- [#265] Match the Figma Contract Registry frames
- [#282] Watcher summary uses the C-025 mapping
- [#259] Contract code exists at the Registry address
- [#259] Gate denial → Failed 'Blocked before signing' and wallet not blocked

Serves: ADR-025 r6, ADR-025 r7, C-013, C-020, C-021, C-022, C-023, C-025, C-026, IMP-M2-006, LATER-M2-010, LATER-M2-011, M1.6.F03, M2.2.F01, M2.2.F02, M2.4.F01, M2.4.F02, M4.5.F03, OQ-26, m2.sync-registry, m3.init-watcher

### F-18 · test(platform): Sepolia deployment (STRETCH)
**Owner:** Dulmina (M2) · **Size:** S · **Start after:** F-11 · **Accept after:** F-11

As the team, we show one real testnet deployment if time allows.

Figma: 6290:45274

How to test:
1. Resolve the #375 security check first.
2. Deploy a human-approved run with a funded wallet.
3. Do this last; it does not block TM7.

Replaces: #279 (T-INT-007), #375

Original acceptance:
- [#279] Registry entry on Sepolia; watcher Active
- [#279] Result note in docs with tx hash and timings

Serves: BR-010, M1.6.F02, M2.2.F02

### TM7-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Add the Local Hardhat environment.
- [ ] Deploy an approved run: Pending with a transaction hash, then Confirmed.
- [ ] A run that is not approved cannot be deployed.
- [ ] The confirmed contract appears in the Registry.

## TM8 — Monitoring and alerts (sign-off target Sat 19 Dec)

### F-12 · feat(m3): watcher starts and shows health
**Owner:** Achintha (M3) · **Size:** L · **Start after:** S-02 · **Accept after:** F-11, F-13

As a member, my registered contract is watched.

Figma: 6290:42641, 42680

How to test:
1. A seeded registry entry gets a watcher.
2. Stop the node: health degrades; restart: it recovers.

Replaces: #205 (T-M3-003), #216 (T-M3-004), #248 (T-M3-006), #269 (T-M3-009), #271 (T-M3-013)

Partial: #271, remaining state display stays open.

Original acceptance:
- [#205] TST-08: delivered twice → one watcher
- [#205] Failure never changes M2 statuses (BR-018)
- [#216] Two workers → still one loop per watcher (integration)
- [#216] Killed loop restarted by recovery
- [#248] Unit test per transition and precedence rule
- [#248] Lagging when behind the threshold (integration)
- [#269] Match the Figma Monitoring frames
- [#269] State badges for all six states
- [#271] Contract suite passes

Serves: ADR-023 r1, ADR-023 r10, ADR-023 r2, ADR-023 r3, ADR-023 r9, C-023, C-025, DEC-M2-013, IMP-M2-006, IMP-M3-001, IMP-M3-002, IMP-M3-003, M3.1.F01, M3.1.F04, M3.2.F01, M3.3.F02, m3.init-watcher, m3.recover-watchers, m3.watcher.added

### F-13 · feat(m3): index and show contract events
**Owner:** Achintha (M3) · **Size:** M · **Start after:** F-12 · **Accept after:** F-11

As a member, I see decoded events.

Figma: 6290:42510, 42567

How to test:
1. Call the contract: the event appears decoded.
2. Restart the worker: no duplicate and no gap.

Replaces: #230 (T-M3-005), #250 (T-M3-010)

Original acceptance:
- [#230] Events emitted on hardhat-node appear once (TST-12)
- [#230] Crash between fetch and write → no gap, no duplicate
- [#250] Match the Figma events frame
- [#250] Invalidated events marked

Serves: ADR-021, ADR-023 r4, C-036, IMP-M3-004, M3.2.F01, M3.2.F02, M3.4.F01

### F-14 · feat(m3): create an alert rule
**Owner:** Achintha (M3) · **Size:** M · **Start after:** S-02 · **Accept after:** F-13

As a member, I can define what raises an alert.

Figma: 6290:43079, 43233

How to test:
1. Create an event rule.
2. Invalid input is refused.

Replaces: #206 (T-M3-007), #217 (T-M3-011)

Original acceptance:
- [#206] Audit on every change
- [#206] Recipient must be a project member
- [#217] Match the Figma alert rule frames
- [#217] Server field errors shown

Serves: LATER-M3-003, LATER-M3-013, M3.6.F01, M3.6.F02, m3.alert_rule.changed

### F-15 · feat(m3): raise alerts and notify
**Owner:** Achintha (M3) · **Size:** L · **Start after:** F-14 · **Accept after:** F-14, C-01

As a member, a matching event alerts me.

Figma: 6290:43049, 43323

How to test:
1. A matching event raises one alert and one notification.
2. Replaying the event raises nothing new.

Replaces: #249 (T-M3-008), #270 (T-M3-012), #260 (T-INT-006)

Original acceptance:
- [#249] Second matching event on an Open alert → grouped, no new notification
- [#249] Disabled rule → no alert
- [#270] Match the Figma Alerts frames
- [#260] Alert created once; notification delivered to rule recipients

Serves: ADR-023 r7, C-023, IMP-M3-007, LATER-M3-015, M3.1.F01, M3.2.F01, M3.7.F01, M3.7.F02, M3.7.F04, alert.triggered

### TM8-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] A watcher starts for the deployed contract and shows healthy.
- [ ] Call the contract: the event appears, decoded.
- [ ] Create a rule that matches it: an alert and a notification arrive, once.

## TM9 — Audit and release (sign-off target Sun 20 Dec)

### F-16 · feat(m5): project audit log screen
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** S-01 · **Accept after:** S-01

As the PM or org admin, I can read what happened.

Figma: 6290:41726

How to test:
1. Approval and deployment entries are listed.
2. A developer is refused.

Replaces: #147 (T-M5-019)

Original acceptance:
- [#147] Match the Figma Audit frame
- [#147] Users without the audit permission get the forbidden state

Serves: M5.8.F01, M5.8.F02

### F-17 · test(platform): full core flow, demo script and v0.1.0
**Owner:** Trishan (M1) · **Size:** L · **Start after:** F-07 · **Accept after:** F-15, F-11, G-01

As the team, the whole flow works with no seeded shortcuts.

How to test:
1. Clean clone: sign up to alert.
2. No TEMP-STAND-IN left.
3. A non-builder runs the demo script.
4. If Sepolia is cut, #292 is amended first.

Replaces: #194 (T-INT-001), #195 (T-INT-002), #280 (T-INT-008), #281 (T-INT-009), #292 (T-INT-010)

Original acceptance:
- [#194] Test green in CI
- [#194] Same webhook delivered twice → one run
- [#195] E2E green
- [#195] Project has default policy version 1 and a Queued first run
- [#280] E2E green twice in a row on CI
- [#280] Runs in < 10 min
- [#281] CI fails if a core facade is still bound to a stand-in
- [#281] Allow-list documented in the PR
- [#292] A member who did not write it runs the demo end to end
- [#292] Tag `v0.1.0` on `main`

Serves: ADR-030 r7.6, C-001…C-026 (core), C-010, C-031, M1.3.F01, M1.3.F02, M1.4.F01, M1.7.F01, M2.1.F01, M2.4.F01, M3.7.F01, M4.4.F02, M5.2.F01, M5.3.F01, M5.4.F01, M5.7.F02, M5.8.F02, TST-10, TST-11, v0.1.0

### TM9-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Open the project audit log and find the approval and deployment entries.
- [ ] Run the full flow on a clean clone with no seeded shortcuts.
- [ ] Someone who built none of it follows the demo script to the end.

## TM10 — Members and account (sign-off target Wed 23 Dec)

### P-01 · feat(m5): invite people to an organization
**Owner:** Fazreen (M5) · **Size:** L · **Start after:** F-17 · **Accept after:** F-17

As an owner or admin, I can invite, resend, revoke and have people accept.

How to test:
1. Invite, accept, and see the new member.
2. A revoked or expired link is refused.

Replaces: #167 (T-M5-025), #187 (T-M5-026), #188 (T-M5-027)

Original acceptance:
- [#167] Re-invite replaces the pending one
- [#167] Permission tests per role
- [#187] Expired/revoked link → clear state
- [#187] Accepting twice → one membership
- [#188] Match Figma people/team frames

Serves: ADR-019 r9.4, ADR-027 r2, IMP-M5-001, LATER-M5-009, M5.5.F02, OQ-36, T-06

### P-02 · feat(m5): people, roles and project team
**Owner:** Fazreen (M5) · **Size:** L · **Start after:** P-01 · **Accept after:** P-01

As an owner or PM, I can manage members and roles.

How to test:
1. Change a role and remove a member.
2. A removed member loses access and leaves the approver list.

Replaces: #150 (T-M5-028), #168 (T-M5-029), #218 (T-M3-027), #261 (T-INT-011)

Original acceptance:
- [#150] Last Owner cannot leave (BR-024)
- [#150] Removed member loses access immediately
- [#168] Match Figma People and Team Info frames
- [#218] Contract suite passes
- [#261] Removed member loses approval rights immediately

Serves: ADR-027 r4, C-030, FR-M5-093, IMP-M5-005, LATER-M3-013, M4.4.F03, M5.5.F01, M5.5.F02, M5.5.F03, MonitoringMemberHooks

### P-03 · feat(m4): governance settings tab
**Owner:** Kaveesha (M4) · **Size:** M · **Start after:** G-01 · **Accept after:** P-02

As the PM, I can set approvers, self-approval and human approval.

How to test:
1. Add an approver; that person can approve.
2. Only the PM can change these.

Replaces: #151 (T-M5-030), #255 (T-M4-019)

Original acceptance:
- [#151] Owner/Admin who is not PM → refused (governance PM-only)
- [#151] Only project Developers can be added to the list
- [#255] Match Figma governance tab
- [#255] Non-PM sees read-only

Serves: ADR-020 r3, C-030, DEC-M4-009, DEC-M4-010, LATER-M5-015, M4.4.F03

### P-04 · feat(m5): email verification and password reset
**Owner:** Fazreen (M5) · **Size:** L · **Start after:** F-17 · **Accept after:** F-17

As a user, I can verify my email and reset my password.

How to test:
1. Use the link from the worker log.
2. A used or expired link is refused.

Replaces: #165 (T-M5-021), #166 (T-M5-022), #186 (T-M5-023), #406

Original acceptance:
- [#165] Expired/used token → documented error
- [#165] Unverified behaviour per ADR-019 r9
- [#166] Token single use and expiring; sessions revoked after reset
- [#186] Match Figma; invalid, expired, used token states shown

Serves: ADR-019 r6, ADR-019 r9, LATER-M5-003, M5.2.F01, M5.2.F03, OQ-10, T-03

### P-05 · feat(m5): account page and password change
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** C-02 · **Accept after:** C-02

As a user, I can edit my profile and password. Finishes the rest of #149.

How to test:
1. Change the password and sign in with it.
2. A wrong current password is refused.

### TM10-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Invite a second person, who accepts and joins.
- [ ] Change their role, then remove them: access stops at once.
- [ ] Reset a forgotten password.
- [ ] The PM adds a developer to the approver list and that developer approves a run.

## TM11 — Reliability and recovery (sign-off target Thu 24 Dec)

### P-06 · fix(m1): crash recovery and malicious repository tests
**Owner:** Trishan (M1) · **Size:** L · **Start after:** F-17 · **Accept after:** F-02

As the operator, a crash or hostile repository does no damage.

How to test:
1. Kill the worker mid-run: the run ends clearly.
2. Run the malicious fixture: every escape attempt fails.

Replaces: #240 (T-M1-030), #258 (T-SP-09), #264 (T-M1-047)

Original acceptance:
- [#240] Killed worker mid-run → run finalized by sweeper (integration)
- [#258] Each attempt denied or ends as Execution error; no secret in stored logs
- [#264] Nightly job runs it on Docker-enabled runner

Serves: ADR-015 r10.3, ADR-026 r8, IMP-M1-008, LATER-M1-009, M1.7.F02, R-01, R-03, SP-09, TST-14, m1.sweep-orphan-containers

### P-07 · fix(m2): unknown attempts, local resets and late receipts
**Owner:** Dulmina (M2) · **Size:** L · **Start after:** F-17 · **Accept after:** F-10b

As a member, a deployment status is never wrong or sent twice.

How to test:
1. Lose the RPC during sending: status is reconciled.
2. Reset the local node: the registry says so.

Replaces: #245 (T-M2-013), #266 (T-M2-014), #267 (T-M2-016), #268 (T-M2-020)

Original acceptance:
- [#245] Never sends a different creation tx (test)
- [#266] Idempotent and final
- [#267] Never redeploys
- [#268] Tests on hardhat-node

Serves: ADR-025 r4, ADR-025 r5, ADR-025 r6, BR-011, C-024, IMP-M2-005, LATER-M2-001, LATER-M2-012, LATER-M2-014, M2.2.F02, m2.check-local-reset, m2.reconcile-deployment

### P-08 · fix(m1): GitHub reconnect and repository errors
**Owner:** Trishan (M1) · **Size:** M · **Start after:** C-03 · **Accept after:** C-03

As an admin, I can see and repair a broken GitHub connection.

How to test:
1. Uninstall the app: repositories show Disconnected.
2. Reconnect and push again.

Replaces: #159 (T-M1-038), #180 (T-M1-046)

Original acceptance:
- [#159] TST-08 delivered twice → one effect
- [#180] Empty repo first run ends with documented outcome

Serves: IMP-M1-012, LATER-M1-017, LATER-M1-018, LATER-M1-019, M1.1.F02, m1.github.disconnected, m1.process-github-event

### TM11-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Kill the worker mid-run and mid-deployment: nothing is stuck or sent twice.
- [ ] The malicious test repository cannot reach the host, network or secrets.
- [ ] Remove GitHub access: the product says so and recovers on reconnect.

## TM12 — Pipeline controls and settings (sign-off target Fri 25 Dec)

### P-09 · feat(m1): manual run, re-run and cancel
**Owner:** Achintha (M3) · **Size:** L · **Start after:** F-02 · **Accept after:** F-02

As a member, I can control runs.

How to test:
1. Start a run on a chosen branch.
2. Cancel a running run: the container is removed.
3. A branch other than main cannot be approved.

Replaces: #176 (T-M1-024), #198 (T-M1-032), #199 (T-M1-033), #241 (T-M1-031), #243 (T-M1-044)

Original acceptance:
- [#176] Permission test; archived → PROJECT_ARCHIVED
- [#176] Run is created and enqueued in one tx
- [#198] Allowed origin states per LATER-M1-010
- [#199] Non-main run never eligible for deployment (badge)
- [#241] Race test: outcome set once
- [#243] Fixture run shows counts

Serves: LATER-M1-003, LATER-M1-010, LATER-M1-020, LATER-M1-021, M1.3.F03, M1.4.F03, m1.cancel-run, m1.run.cancelled, m1.run.started_manually

### P-10 · feat(m1): pipeline settings and build variables
**Owner:** Achintha (M3) · **Size:** L · **Start after:** F-02 · **Accept after:** F-02

As the PM, I can change how builds run.

How to test:
1. Save settings: a new version is recorded.
2. A variable is masked in logs.

Replaces: #142 (T-M1-034), #211 (T-M1-035), #227 (T-M1-036)

Original acceptance:
- [#142] Match Figma pipeline settings frame
- [#142] Audit on save
- [#211] Value never returned after save; masked in logs
- [#227] Match Figma Environment Variables frame

Serves: ADR-026 r10, IMP-M1-011, LATER-M1-001, LATER-M1-002, LATER-M1-022, LATER-M4-012, M1.2.F01, M1.2.F02, m1.pipeline_config.changed

### TM12-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Start a run by hand, cancel one and run one again.
- [ ] Change the pipeline settings and add a build variable: the next run uses them.
- [ ] The variable value never appears in a log.

## TM13 — Archive and delete (sign-off target Sat 26 Dec)

### P-11 · feat(m5): archive and restore a project
**Owner:** Fazreen (M5) · **Size:** L · **Start after:** F-17 · **Accept after:** F-15

As the PM or an org admin, I can archive and restore.

How to test:
1. Archived project is read-only.
2. Queued runs are cancelled and watchers paused.

Replaces: #169 (T-M5-031), #189 (T-M5-032), #263 (T-M1-039), #286 (T-M3-021), #293 (T-INT-012)

Original acceptance:
- [#169] In-flight deployment → ARCHIVE_BLOCKED_DEPLOYMENT_IN_FLIGHT
- [#169] Restore resumes only watchers paused for archive
- [#189] Match Figma danger-zone frames
- [#263] Contract suite for PipelineLifecycleHooks passes
- [#286] Restore resumes only archive-paused watchers
- [#293] Every module refuses writes while archived

Serves: ADR-023 r3, ADR-024 r2, BR-023, C-024, C-027, C-028, C-029, LATER-M5-014, M5.4.F03, PipelineLifecycleHooks, m1.cancel-runs-for-archive, m3.pause-watchers-for-archive, m3.resume-watchers-for-restore, m3.stop-watcher

### P-12 · feat(m5): delete project and organization, transfer ownership
**Owner:** Dulmina (M2) · **Size:** M · **Start after:** P-11 · **Accept after:** P-11

As the owner, I can delete safely.

How to test:
1. Delete needs the project name typed.
2. Keys are destroyed.
3. An admin cannot delete the organization.

Replaces: #190 (T-M5-035), #191 (T-M5-036)

Original acceptance:
- [#190] Only archived projects; keys unrecoverable afterwards
- [#191] Exactly one Owner after transfer

Serves: ADR-024 r3, ADR-024 r4, BR-024, C-028, C-029, IMP-M5-002, IMP-M5-003, M5.3.F03, OQ-25

### TM13-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Archive a project: runs, deployments and watchers stop; restore it.
- [ ] Delete an archived project: its keys are destroyed and history stays.
- [ ] Only the Org Owner can delete the organization.

## TM15 — Dashboard and release report (sign-off target Sun 27 Dec)

### P-17 · feat(m5): project dashboard
**Owner:** Fazreen (M5) · **Size:** L · **Start after:** F-17 · **Accept after:** F-17

As a member, I see project health at a glance.

How to test:
1. Numbers match each module list.
2. An empty project shows empty states.

Replaces: #178 (T-M1-040), #204 (T-M2-017), #223 (T-M4-021), #289 (T-M3-030), #294 (T-M5-034)

Original acceptance:
- [#178] Contract test
- [#204] Contract suites pass
- [#223] Contract test
- [#289] Contract test
- [#294] Match Figma Dashboard frame
- [#294] One failing summary shows a partial error, not a blank page

Serves: C-027, C-029, C-034, DeploymentLifecycleHooks, IMP-M5-004, LATER-M5-010, M5.6.F01

### P-18 · feat(m5): release report
**Owner:** Dulmina (M2) · **Size:** M · **Start after:** F-11 · **Accept after:** P-17

As a PM, I can show what was released.

How to test:
1. The report matches run, approval and registry data.

Replaces: #291 (T-M5-038), #295 (T-M5-039), #296 (T-INT-014)

Original acceptance:
- [#291] Report snapshot rules per ADR-027 r3; permission test
- [#295] Match Figma Release report frame
- [#296] Report matches the deployed Registry entry

Serves: ADR-027 r3, C-034, C-035, M5.6.F01, M5.9.F01, OQ-37

### TM15-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] The project overview shows real numbers.
- [ ] The release report matches the registry entry.

## TM16 — Security and policy extras (sign-off target Mon 28 Dec)

### P-19 · feat(m4): release policy editor
**Owner:** Kaveesha (M4) · **Size:** L · **Start after:** F-05 · **Accept after:** F-05

As the PM, I can change the policy.

How to test:
1. A save creates a new version.
2. Pending runs are re-checked.

Replaces: #234 (T-M4-016), #253 (T-M4-017), #254 (T-M4-018)

Original acceptance:
- [#234] Stale version → conflict code
- [#253] Audit lists reevaluated and newly blocked runs
- [#254] Match Figma policy frames

Serves: ADR-022 r7, C-014, LATER-M4-006, LATER-M4-008, LATER-M4-013, M4.3.F01, OQ-21, m4.policy.changed, m4.policy.human_approval_changed, m4.policy.pending_reevaluated

### P-20 · feat(m4): finding history, acknowledgement and comparison
**Owner:** Kaveesha (M4) · **Size:** L · **Start after:** F-04b · **Accept after:** F-04b

As a member, I can track findings over time.

How to test:
1. A finding keeps its identity across runs.
2. Acknowledge with a note.

Replaces: #222 (T-M4-014), #233 (T-M4-015), #236 (T-M4-022), #256 (T-M4-023), #257 (T-M4-024)

Original acceptance:
- [#222] Reappearance test across three runs
- [#233] PM only; audits written
- [#236] Match Figma security overview
- [#256] Diff correct for added/fixed findings
- [#257] Match Figma finding detail

Serves: ADR-027 r1, D-STATE-008, IMP-M4-005, LATER-M4-002, LATER-M4-003, LATER-M4-004, LATER-M4-005, LATER-M4-007, LATER-M4-010, M4.2.F01, M4.2.F02, M4.4.F01, m4.finding.acknowledged, m4.finding.unacknowledged

### P-21 · feat(m4): auto-approved filter and decision history
**Owner:** Kaveesha (M4) · **Size:** S · **Start after:** F-07 · **Accept after:** F-07

As an approver, I can review past decisions.

How to test:
1. The filter and history match the decision log.

Replaces: #235 (T-M4-020)

Original acceptance:
- [#235] Label text per FR-M4-048

Serves: FR-M4-048, OQ-20

### TM16-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Edit the policy and see pending runs re-checked.
- [ ] Acknowledge a finding and see it in the next run.

## TM17 — Monitoring extras (sign-off target Tue 29 Dec)

### P-22 · feat(m3): watcher controls and failures
**Owner:** Achintha (M3) · **Size:** L · **Start after:** F-12 · **Accept after:** F-12

As a member, I can manage watchers. Includes any state display left from #271 and #282.

How to test:
1. Pause, resume, add and remove.
2. RPC failure backs off and recovers.

Replaces: #272 (T-M3-014), #273 (T-M3-015), #274 (T-M3-017), #284 (T-M3-018), #288 (T-M3-028)

Original acceptance:
- [#272] Archived → refused
- [#273] Decisions recorded for three LATER items
- [#274] Incident enum kept separate from watcher state
- [#284] Match Figma
- [#288] One watcher per entry still holds

Serves: LATER-M3-002, LATER-M3-006, LATER-M3-007, LATER-M3-008, LATER-M3-009, LATER-M3-010, LATER-M3-020, M3.1.F01, M3.1.F02, M3.1.F03, M3.2.F04, M3.5.F01, M3.5.F02, m3.start-watcher, m3.stop-watcher, m3.watcher.removed

### P-23 · feat(m3): alert lifecycle and rule edits
**Owner:** Achintha (M3) · **Size:** M · **Start after:** F-15 · **Accept after:** F-15

As a member, I can handle alerts.

How to test:
1. Acknowledge, resolve, reopen.
2. Delete a rule.

Replaces: #275 (T-M3-019), #285 (T-M3-020), #290 (T-M3-031)

Original acceptance:
- [#275] Guard tests per transition
- [#285] Match Figma
- [#290] Editing a rule does not rewrite past alerts

Serves: IMP-M3-007, LATER-M3-004, LATER-M3-014, LATER-M3-016, M3.6.F01, M3.7.F03, m3.alert.acknowledged, m3.alert.reopened, m3.alert.resolved

### P-24 · feat(m3): reorgs, event search and export
**Owner:** Achintha (M3) · **Size:** M · **Start after:** F-13 · **Accept after:** F-13

As a member, I can find events and trust them.

How to test:
1. Invalidated events are marked.
2. CSV export works.

Replaces: #251 (T-M3-016), #277 (T-M3-024)

Original acceptance:
- [#251] Simulated reorg on hardhat-node handled
- [#277] Exported `=cmd` cell escaped

Serves: ADR-021, ADR-023 r5, IMP-M3-005, LATER-M3-005, LATER-M3-011, M3.2.F03, M3.4.F01, M3.4.F02

### P-25 · feat(m3): transaction rules
**Owner:** Achintha (M3) · **Size:** M · **Start after:** F-15 · **Accept after:** F-15

As a member, I can alert on transactions.

How to test:
1. A matching transaction raises an alert.

Replaces: #252 (T-M3-025), #278 (T-M3-026)

Original acceptance:
- [#252] Collected on hardhat-node
- [#278] Rule raises an alert in a test

Serves: ADR-023 r6, IMP-M3-006, LATER-M3-003, M3.6.F03, OQ-34

### P-26 · feat(m3): monitoring metrics
**Owner:** Achintha (M3) · **Size:** M · **Start after:** F-13 · **Accept after:** F-13

As a member, I see monitoring numbers.

How to test:
1. Charts match the event data.

Replaces: #276 (T-M3-022), #287 (T-M3-023)

Original acceptance:
- [#276] Match Figma
- [#287] Match Figma

Serves: LATER-M3-001, LATER-M3-012, M3.3.F01, M3.3.F02

### TM17-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Pause and resume a watcher.
- [ ] Acknowledge and resolve an alert.
- [ ] Export events.

## TM18 — Deployment extras (sign-off target Wed 30 Dec)

### P-27 · feat(m1): edit environments and replace the key
**Owner:** Dulmina (M2) · **Size:** M · **Start after:** C-06 · **Accept after:** C-06

As the PM, I can maintain environments.

How to test:
1. Test connection works.
2. Key replacement is blocked while an attempt is pending.

Replaces: #200 (T-M1-041), #201 (T-M1-042)

Original acceptance:
- [#200] Pending/Unknown attempt → refused
- [#201] Decisions recorded for the three LATER items

Serves: ADR-025 r9, IMP-M1-010, LATER-M1-013, LATER-M1-014, LATER-M1-015, M1.6.F01, OQ-29, m1.environment.changed, m1.wallet.key_replaced

### P-28 · feat(m2): wizard extras
**Owner:** Dulmina (M2) · **Size:** S · **Start after:** F-09 · **Accept after:** F-09

As a member, I can send value and copy the wallet address.

How to test:
1. A payable constructor receives the value.

Replaces: #246 (T-M2-019), #247 (T-M2-022)

Original acceptance:
- [#246] Non-payable constructor with value → refused
- [#247] Match Figma

Serves: ADR-017 r3, LATER-M2-004, LATER-M2-005, LATER-M2-006, M2.1.F02, M2.1.F03

### P-29 · feat(m2): deployment history and registry sorting
**Owner:** Dulmina (M2) · **Size:** M · **Start after:** F-11 · **Accept after:** F-11

As a member, I can search past deployments. Includes artifact detail left from #242.

How to test:
1. Filters and sorting work.

Replaces: #215 (T-M2-018), #283 (T-M2-021)

Original acceptance:
- [#215] Filters covered by tests
- [#283] Match Figma

Serves: LATER-M2-007, LATER-M2-008, LATER-M2-009, M2.3.F01, M2.4.F01

### TM18-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Replace the Sepolia key.
- [ ] Deploy a payable constructor.
- [ ] Filter deployment history.

## TM19 — Settings, search and polish (sign-off target Wed 30 Dec)

### P-30 · feat(m5): project settings tabs and remembered selection
**Owner:** Trishan (M1) · **Size:** M · **Start after:** F-17 · **Accept after:** F-17

As a PM, I can edit project settings.

How to test:
1. Settings save and persist.

Replaces: #170 (T-M5-033), #192 (T-M5-043)

Original acceptance:
- [#170] Match Figma settings frames
- [#192] Removed access falls back to the org list

Serves: LATER-M5-006, LATER-M5-007, M5.3.F02, M5.4.F02

### P-31 · feat(m5): audit export and inbox filters
**Owner:** Kaveesha (M4) · **Size:** M · **Start after:** F-16 · **Accept after:** F-16

As a member, I can search my history.

How to test:
1. Export matches the filter.
2. Mark all read.

Replaces: #171 (T-M5-040), #172 (T-M5-041)

Original acceptance:
- [#171] Exported cell starting with `=` is escaped
- [#172] Tests for bulk scope

Serves: ADR-021, LATER-M5-008, LATER-M5-012, M5.7.F02, M5.8.F02

### P-32 · feat(m5): public pages
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** F-17 · **Accept after:** F-17

As a visitor, I can read about the product.

How to test:
1. Pages load signed out.

Replaces: #98 (T-M5-037)

Original acceptance:
- [#98] Match Figma public frames; Lighthouse accessibility ≥ target

Serves: LATER-M5-001, M5.1.F01

### P-33 · feat(m1): webhook event list and more Node versions
**Owner:** Trishan (M1) · **Size:** M · **Start after:** F-02 · **Accept after:** F-02

As a member, I can see webhook history and choose a Node version.

How to test:
1. Events list matches deliveries.

Replaces: #179 (T-M1-043), #110 (T-M1-045)

Original acceptance:
- [#179] Includes 'Project archived' result
- [#110] Unsupported version → validation error

Serves: ADR-015 r1, LATER-M1-001, LATER-M1-004, LATER-M1-005

### P-34 · feat(web): light theme and contrast
**Owner:** Kaveesha (M4) · **Size:** M · **Start after:** F-17 · **Accept after:** F-17

As a user, I can read comfortably. Needs an approved design.

How to test:
1. Contrast checks pass.

Replaces: #341, #342, #349

### TM19-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Every settings tab saves.
- [ ] Export the audit log.
- [ ] Public pages load without sign-in.

## TM14 — Hosting and release (sign-off target Thu 31 Dec)

### P-13 · chore(platform): secure the VPS host
**Owner:** Trishan (M1) · **Size:** L · **Start after:** S-05 · **Accept after:** P-06

As the operator, the server isolates builds.

How to test:
1. Rootless Docker and firewall rules verified.
2. A build cannot reach cloud metadata.

Replaces: #73 (T-SP-01), #74 (T-SP-02), #84 (T-P-027), #92 (T-P-028)

Original acceptance:
- [#73] Every SP-01 pass criterion recorded with evidence
- [#73] Oracle DNS question (C-5) answered
- [#74] Every SP-02 pass criterion recorded
- [#74] Final hosted limit values proposed
- [#84] SP-02 pass checks repeat on the provisioned host
- [#84] `.env` unreadable by the runner user
- [#92] SP-01 refusal checks pass from a run container after reboot

Serves: ADR-012, ADR-015 r3, ADR-015 r6, ADR-015 r7, R-01, R-03, SP-01, SP-02

### P-14 · chore(platform): deploy to the VPS with TLS and backups
**Owner:** Dulmina (M2) · **Size:** L · **Start after:** P-13 · **Accept after:** P-13

As a user, I can open the hosted product.

How to test:
1. ARM images build and run.
2. TLS works; a backup restores.
3. Smoke test passes.

Replaces: #106 (T-P-026), #121 (T-P-029), #122 (T-SP-04b), #123 (T-SP-05b), #137 (T-P-030), #262 (T-INT-013)

Original acceptance:
- [#106] Images for both arches appear in the registry for a `main` push
- [#106] A `v0.1.0` tag produces `v0.1.0` images
- [#121] Hosted health endpoint answers over HTTPS
- [#121] A restore from backup succeeds on a scratch database
- [#122] Active time near scenario N2 recorded; Neon dev usage rules written
- [#123] Image builds and compiles on arm64
- [#137] A second team member follows it to redeploy without help
- [#262] Core flow passes on the VPS; SP-09 checks pass on the VPS

Serves: ADR-006, ADR-008, ADR-011, ADR-012, ADR-015 r1, ADR-030 r7.4, HO, R-01, R-03, SP-04, SP-05

### P-15 · feat(m5): hosted sign-up limits
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** P-01 · **Accept after:** P-14

As the operator, only invited people can sign up when hosted.

How to test:
1. Sign-up without an invitation is refused when hosted.
2. Rate limits apply.

Replaces: #78 (T-SP-11), #152 (T-M5-044)

Original acceptance:
- [#78] ≤ ~0.5 s per hash recorded or new parameters proposed
- [#152] Hosted mode refuses open sign-up when configured

Serves: ADR-019 r4, ADR-019 r8, IMP-S-015, OQ-10, SP-11

### P-16 · docs(platform): release v0.2.0 (full product) and close old issues
**Owner:** Trishan (M1) · **Size:** M · **Start after:** F-17 · **Accept after:** P-01, P-02, P-03, P-04, P-05, P-06, P-07, P-08, P-09, P-10, P-11, P-12, P-15, P-17, P-18, P-19, P-20, P-21, P-22, P-23, P-24, P-25, P-26, P-27, P-28, P-29, P-30, P-31, P-32, P-33, P-34

As the team, the release is recorded and the backlog is clean. Also finishes anything cut from the demo and the coverage part of #297.

How to test:
1. Every other module gate passes.
2. No placeholder page is reachable; anything cut is hidden and listed in the release notes.
3. Old issues are linked to their successors before closing.

Replaces: #298 (T-INT-015), #24, #49, #58

Original acceptance:
- [#298] Tag `v0.2.0` on `main`; demo run by a second member

Serves: v0.2.0

### TM14-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] The hosted smoke test passes on the VPS (or the team records the localhost fallback).
- [ ] A clean clone passes every earlier gate.
- [ ] No placeholder page is reachable from the menus.
- [ ] Tag v0.2.0.

