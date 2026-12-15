# ChainOps — demo-path tickets (DECIDED by the lead, 11 Dec 2026)

Demo: Mon 21 Dec. Build in parallel; test and sign off modules in order, TM0 to TM9.

**Start after** = needed before work begins (seed data is enough otherwise). **Accept after** = must be real before this ticket is accepted.

Part 1 of one plan (`ChainOps-Working-Plan.md`); part 2, TM10 to TM19, is `ChainOps-Post-Demo-Tickets.md`. Every ticket ends in something a person can see and test: **Visible result** is what the tester looks for. **Build** names the parts. An **Enabler** has no product screen but has a check a person can run.

Sizes: S, M, L. Test steps are proposals. Lines under "Original acceptance" are copied from `tickets.json`.

## TM0 — Setup (sign-off target Sat 12 Dec)

### S-01 · fix(m5): project-scoped routes resolve the organization
**Owner:** Fazreen (M5) · **Size:** S · **Start after:** now · **Accept after:** — · **Enabler**

As a project member, the runs and deployments APIs answer instead of returning 500.

**Visible result:** The runs and deployments addresses answer with data instead of error 500.

**Build:** API: project routes find their organization. The screens come in C-05 and C-07.

How to test:
1. Call the runs and deployments list for your project: 200.
2. Call them for a project in another organization: 404.
3. Int specs for both use the real context factory.

### S-02 · chore(platform): demo seed with test users and a project
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** now · **Accept after:** S-01 · **Enabler**

As a tester, one command gives me an organization, test users and a project without GitHub.

**Visible result:** I can sign in as five test users and see a ready organization and project.

**Build:** Data: demo seed command. Screens: existing sign-in and projects list.

How to test:
1. Run `pnpm db:seed:demo` twice: no duplicates.
2. Sign in as owner, admin, PM, developer and outsider.
3. With the hosted install profile the command refuses to run.

Replaces: #193 (T-P-019)

Base seed only. Each later ticket adds the seed data its own test steps need.

Original acceptance:
- [#193] Running it twice is safe (second run reports 'already seeded')
- [#193] Refuses to run when `NODE_ENV=production`

Proposed change to #193: refuse on the hosted install profile (the original says `NODE_ENV=production`).

Serves: M5.4.F01, TST-06

### S-03 · docs(platform): serve API docs in dev only
**Owner:** Dulmina (M2) · **Size:** S · **Start after:** now · **Accept after:** — · **Enabler**

As a developer, I can read and try the API at /api/docs.

**Visible result:** /api/docs opens in the browser and I can try an endpoint.

**Build:** API: generated docs page, dev only.

How to test:
1. Open /api/docs in dev.
2. With the hosted profile it is not available.
3. The guide explains Origin, cookie session and Idempotency-Key.

### S-04 · ci(platform): restore required checks and add smoke e2e
**Owner:** Dulmina (M2) · **Size:** S · **Start after:** now · **Accept after:** — · **Enabler**

As the lead, a broken PR cannot be merged.

**Visible result:** A test PR with a failing check shows that merging is blocked.

**Build:** CI: required checks and a smoke browser test.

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
**Owner:** Trishan (M1) · **Size:** M · **Start after:** now · **Accept after:** — · **Enabler**

As a member, I can connect GitHub on my laptop in about 10 minutes.

**Visible result:** A push from a laptop reaches ChainOps through the shared test app.

**Build:** Setup: GitHub App, sample repository, guide.

How to test:
1. Follow the guide on a second laptop.
2. Record the runner check on a real laptop. (Moved to #443 by the lead, 12 Dec 2026.)
3. No credentials in chat or in the repo.

Replaces: #108 (T-SP-08), #387

Original acceptance:
- [#108] Result table per platform (Linux here; Docker Desktop moved to #443 by the lead, 12 Dec 2026)
- [#108] C-1 fix chosen (doc note or dev-port change)

Serves: ADR-015 r7, R-09, SP-08

### W-01 · docs(platform): adopt the module sign-off workflow
**Owner:** Trishan (M1) · **Size:** S · **Start after:** now · **Accept after:** — · **Enabler**

As the team, our rules and agent files describe how we now work.

**Visible result:** The rules on `main` describe this workflow.

**Build:** Docs only.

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

**Visible result:** The profile menu has Sign out, and it ends my session.

**Build:** Screen: profile menu. API: sign-out exists. Data: session ends.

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

**Visible result:** The bell shows my unread count, and the inbox opens the notification.

**Build:** Screen: bell, popup and inbox. API: inbox endpoints exist. Data: seeded notifications.

Figma: 6290:40484, popup 6290:44563

How to test:
1. Seeded developer: bell shows the unread count.
2. Open one: it is marked read and the count drops.
3. Another user cannot read it (404).
4. API down: error state.

Replaces: #146 (T-M5-018). #146 is CLOSED (PR #380 built only the API): reopen it for this ticket.

Adds its own seed: 3–4 notifications for the seeded developer.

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

**Visible result:** Integrations shows Connected with the GitHub account name.

**Build:** Screen: /setup and organization integrations. API: setup and connect exist, reading the status is new. Data: installation.

Figma: 6290:43516, 6290:46202; /setup has no frame: use the existing UI components, Kaveesha checks it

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

**Visible result:** After the wizard, the project opens with Run #1 in its list.

**Build:** Screen: project wizard. API: create project with its first run. Data: project, configuration, run.

Figma: 6290:40083, 6290:40609, 6290:45929, 6290:40652, 6290:40172, 6290:45972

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

**Visible result:** The runs list and run page change status without a refresh.

**Build:** Screen: runs list and run detail. API: runs reads exist. Data: seeded runs.

Figma: 6290:40704, 6290:40785, 6290:46007, 6290:40820, 6290:40995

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

**Visible result:** After a push, the run page shows the Checkout stage and its log.

**Build:** Screen: stage and log view. API: log read. Data: stage result and stored log, secrets masked.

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

**Visible result:** The run page shows the Build stage passing or Compile failed.

**Build:** Screen: build stage and failed state. API: run detail. Data: stage result.

Figma: 6290:40863, 6290:46042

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
**Owner:** Achintha (M3) · **Size:** L · **Start after:** F-01b · **Accept after:** F-01b

As a member, my tests run and the run ends Passed or Failed.

**Visible result:** The run page ends in Passed or Test failed and stays that way.

**Build:** Screen: test log and final state. API: run detail. Data: run outcome, set once.

Figma: 6290:40906, 6290:40995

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

### F-03a · feat(m1): store build artifacts and show them on the run
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** F-01b · **Accept after:** F-01b

As a member, I can see what a passed build produced.

**Visible result:** The Artifacts tab of a passed run lists each contract with its SHA-256.

**Build:** Screen: Artifacts tab on run detail. API: artifact read. Data: stored ABI, bytecode and fingerprint.

Figma: 6290:40949

How to test:
1. Open the Artifacts tab of a passed run: each contract shows its SHA-256.
2. Change a stored file on disk: the change is detected and the artifact is refused.
3. Test contracts and mocks are marked Test only.

Replaces: #225 (T-M1-019)

Original acceptance:
- [#225] Symlinked artifact refused
- [#225] Fingerprint recheck helper detects a changed file
- [#225] Contract suite passes

Serves: ADR-015 r11, ADR-026 r6, ADR-026 r9, C-017, C-036, IMP-M1-006, M1.5.F01

### F-03b · feat(m1): artifact summary and project artifacts
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** F-03a · **Accept after:** F-03a

As a member, I can open an artifact and find every artifact of the project. Can be cut; the Artifacts tab in F-03a stays.

**Visible result:** I can open one artifact, and see every artifact of the project in one list.

**Build:** Screen: artifact summary and project artifact list. API: artifact detail and list. Data: none new expected.

Figma: 6290:44048, 6290:43883

How to test:
1. Open an artifact: its contract, commit, run and SHA-256 are shown.
2. Open the project artifact list: every passed run's artifacts are there.
3. An outsider gets not found.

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

**Visible result:** The scans page lists scans, and a finding opens with its code location.

**Build:** Screen: scans list, scan detail, finding. API: scans and findings reads. Data: seeded findings.

Figma: 6290:44645, 6290:44687, 6290:41393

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

**Visible result:** A real run shows finding counts by severity.

**Build:** Screen: security stage on run detail. API: run detail and scans. Data: scan and findings.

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

**Visible result:** A risky run ends Policy blocked and shows the rule that blocked it.

**Build:** Screen: policy stage and blocked state. API: policy result. Data: policy version and evaluation.

Figma: 6290:44565, 6290:46159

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

**Visible result:** A passed run appears in Approvals as Pending.

**Build:** Screen: approvals list. API: approvals read. Data: approval entry.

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

**Visible result:** The review page has Approve and Reject, and shows who decided.

**Build:** Screen: review, approved and rejected. API: decide. Data: one decision and its audit event.

Figma: 6290:41579, 6290:41659, 6290:41693, 6801:23125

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

### G-01 · feat(m5): turn on self-approval for a project
**Owner:** Fazreen (M5) · **Size:** M · **Start after:** S-02 · **Accept after:** F-07

As the project PM, I can allow self-approval so the demo has a valid approver.

**Visible result:** The Governance tab has a self-approval switch that stays on after a refresh.

**Build:** Screen: governance tab. API: self-approval setting. Data: project option and audit event.

Figma: 6800:22578, 6800:22935, 6800:23199

New ticket: needs a new GitHub issue. Takes only the self-approval switch from #151 and #255.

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

**Visible result:** A new environment appears in the list with its connection state.

**Build:** Screen: environments list and form. API: create exists, list is new. Data: environment, RPC URL encrypted.

Figma: 6290:40353, 6290:44770, 6290:46324, 6290:46591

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

**Visible result:** The deployments list and page show every status.

**Build:** Screen: deployments list and detail. API: deployments reads exist. Data: seeded deployments.

Figma: 6290:41811, 6290:41983, 6290:42019, 6290:42053, 6290:42087, 6290:42121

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

**Visible result:** The wizard offers only approved runs and says why others are blocked.

**Build:** Screen: wizard steps 1 and 2. API: eligible runs. Data: none new expected.

Figma: 6290:45224, 6290:45274, 6290:41891

How to test:
1. Only approved runs are offered.
2. A blocked choice explains why.
3. An auto-approved run cannot target Sepolia.

Replaces: #209 (T-M4-009), #214 (T-M2-009)
Note: the real C-013 gate (T-M4-009 gate part) is delivered separately as #457 (`Refs #457`, PR #482, partial delivery approved by the lead on 15 Dec 2026). Live acceptance of this ticket still needs it on `main`.

Original acceptance:
- [#209] Table test: Approved/System allows Local only; Rejected blocks every target; non-main → NOT_RELEASE_BRANCH
- [#209] Contract suites pass
- [#214] Match the Figma Release (CD) Pipelines wizard frames
- [#214] Non-eligible runs are shown disabled with the reason

Serves: ADR-022 r1.2, ADR-022 r8, C-011, C-013, DEC-M2-002, LATER-M2-002, LATER-M2-015, LATER-M2-016, M1.6.F02, M2.1.F01, M2.1.F02, M4.5.F03

### F-09 · feat(m2): wizard arguments, estimate and review
**Owner:** Dulmina (M2) · **Size:** M · **Start after:** F-08 · **Accept after:** F-08

As a member, I see arguments and cost before deploying.

**Visible result:** The review step shows my arguments and the cost before I deploy.

**Build:** Screen: arguments, estimate, review. API: preflight exists, estimate is new. Data: none new expected.

Figma: 6290:45319, 6290:41847, 6290:45386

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

**Visible result:** Deploy now opens a Pending page with a transaction hash.

**Build:** Screen: pending state. API: request exists, sending is new. Data: attempt and signed transaction.

Figma: 6290:41983, 6290:44862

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

**Visible result:** The page changes to Confirmed or Failed, and the bell tells me.

**Build:** Screen: confirmed and failed states. API: deployment detail. Data: receipt, notification, audit event.

Figma: 6290:42019, 6290:42053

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

**Visible result:** The deployed contract appears in the registry with its address and ABI.

**Build:** Screen: registry list and contract page. API: registry reads. Data: registry entry.

Figma: 6290:42209, 6290:42244, 6290:43427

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

**Visible result:** A deployment on Sepolia shows Confirmed with an explorer link.

**Build:** Screen: existing wizard and detail. API: existing. Data: Sepolia environment.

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
**Owner:** Achintha (M3) · **Size:** L · **Start after:** S-02 · **Accept after:** F-11

As a member, my registered contract is watched.

**Visible result:** The watchers page shows my contract as Healthy.

**Build:** Screen: watchers list and detail. API: watchers reads. Data: watcher and checkpoint.

Figma: 6290:42641, 6290:42680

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

**Visible result:** An event I send from the contract appears in the events list.

**Build:** Screen: events list and decoded event. API: events reads. Data: indexed events.

Figma: 6290:42510, 6290:42567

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

**Visible result:** My new rule appears in the rules list.

**Build:** Screen: rules list and create form. API: rules. Data: alert rule.

Figma: 6290:43079, 6290:43233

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

**Visible result:** A matching event raises an alert, and the bell tells me.

**Build:** Screen: alerts list and alert page. API: alerts reads. Data: alert and notification.

Figma: 6290:43049, 6290:43323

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

**Visible result:** The audit page lists who did what and when.

**Build:** Screen: audit log. API: audit list is new. Data: existing audit events.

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
**Owner:** Trishan (M1) · **Size:** L · **Start after:** F-07 · **Accept after:** F-15, F-11, G-01 · **Enabler**

As the team, the whole flow works with no seeded shortcuts.

**Visible result:** A non-author runs the whole demo from sign-up to alert on real data.

**Build:** No new screen: every demo screen together, plus the demo script and the tag.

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

## Not in the demo path

The other 101 open issues are regrouped in `ChainOps-Post-Demo-Tickets.md` (TM10 to TM19).
