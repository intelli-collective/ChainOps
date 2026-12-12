# ChainOps — tickets after the demo, TM10 to TM19 (DECIDED by the lead, 12 Dec 2026)

Part 2 of one plan (`ChainOps-Working-Plan.md`). Part 1, TM0 to TM9, is `ChainOps-Demo-Tickets.md`. Data: `chainops-post-demo-tickets.json`. Release `v0.2.0`: Thu 31 Dec.

Every ticket ends in something a person can see and test. **Visible result** is what the tester looks for. **Build** names the parts; check the code before you start, because some parts may already exist.

An **Enabler** has no product screen (server, CI, release). It still has a check a person can run.

Priority for `v0.2.0`: **must** (33), **should** (24), **could** (8), **blocked** (1). Cut from the bottom.

**Start after** = needed before work begins. **Accept after** = must be real before this ticket is accepted. Demo tickets always come first (working plan §1, rule 9).

Numbers P-01 to P-66 replace the 11 Dec draft numbers P-01 to P-34.

## TM10 — Members and account (sign-off target Wed 23 Dec)

### P-01 · feat(m5): verify my email address
**Owner:** Fazreen (M5) · **Size:** M · **Priority:** must
**Start after:** C-02 · **Accept after:** C-02

As a new user, I confirm my email address from a link.

**Visible result:** /verify-email says my address is confirmed, or why the link failed.

**Build:** Screen: /verify-email and a resend button. API: verify and resend. Data: verification tokens.

How to test:
1. Sign up, then open the link printed in the worker log: the page says verified.
2. Open the same link again: it is refused with a clear message.
3. Press resend: a new link works and the old one does not.

Notes:
- No Figma frame: use the existing UI components; Kaveesha checks the screen before merge.

Replaces: #165 (T-M5-021)

Original acceptance:
- [#165] Expired/used token → documented error
- [#165] Unverified behaviour per ADR-019 r9

Serves: ADR-019 r9, M5.2.F01, OQ-10

### P-02 · feat(m5): reset a forgotten password
**Owner:** Fazreen (M5) · **Size:** L · **Priority:** must
**Start after:** P-01 · **Accept after:** P-01

As a user who forgot the password, I set a new one by email link.

**Visible result:** /forgot-password and /reset-password work from the sign-in page.

**Build:** Screen: forgot and reset pages. API: request and confirm. Data: reset tokens; the cleanup job removes used and expired tokens (#406).

Figma: 6290:43858, 6290:43872

How to test:
1. Ask for a reset with a known and an unknown email: the same message appears for both.
2. Set a new password from the link: sign in works with it and fails with the old one.
3. A browser that was signed in before the reset is signed out.
4. A used or expired link is refused.

Replaces: #166 (T-M5-022), #186 (T-M5-023), #406

Original acceptance:
- [#166] Token single use and expiring; sessions revoked after reset
- [#186] Match Figma; invalid, expired, used token states shown
- [#406] Used or expired token rows are deleted; unused, unexpired rows are kept (both token kinds)
- [#406] Delivered twice: the second run deletes nothing more
- [#406] A refused actor deletes nothing

Serves: ADR-019 r6, LATER-M5-003, M5.2.F03, T-03

### P-03 · feat(m5): account page and password change
**Owner:** Fazreen (M5) · **Size:** M · **Priority:** should
**Start after:** C-02 · **Accept after:** C-02

As a user, I can edit my name and change my password.

**Visible result:** The account page opens from the profile menu and saves my changes.

**Build:** Screen: account page. API: profile update and password change. Data: none new expected.

How to test:
1. Change the name: the header shows it after a refresh.
2. Change the password and sign in with it.
3. A wrong current password is refused.

Notes:
- No Figma frame: use the existing UI components; Kaveesha checks the screen before merge.
- Finishes the part of #149 that C-02 leaves out.

New ticket: needs a new GitHub issue.

### P-04 · feat(m5): invite people to an organization
**Owner:** Fazreen (M5) · **Size:** L · **Priority:** must
**Start after:** S-02 · **Accept after:** C-02

As an owner, admin or PM, I can invite people, resend and revoke.

**Visible result:** The People page lists pending invitations with Resend and Revoke.

**Build:** Screen: invite form and pending list. API: create, resend, revoke. Data: invitations and their tokens.

Figma: 6290:39997, 6290:40122

How to test:
1. Invite an email: it appears as pending and the link is in the worker log.
2. Invite the same email again: the pending one is replaced.
3. Revoke it: the link stops working.
4. As a developer, the invite form is not available and the API refuses.

Replaces: #167 (T-M5-025), #188 (T-M5-027)

Original acceptance:
- [#167] Re-invite replaces the pending one
- [#167] Permission tests per role
- [#188] Match Figma people/team frames

Serves: ADR-027 r2, IMP-M5-001, LATER-M5-009, M5.5.F02, OQ-36, T-06

### P-05 · feat(m5): accept an invitation
**Owner:** Fazreen (M5) · **Size:** M · **Priority:** must
**Start after:** P-04 · **Accept after:** P-04

As an invited person, I join with the role I was given.

**Visible result:** /invitations/accept shows who invited me and opens the organization after I accept.

**Build:** Screen: accept page, through sign-up or sign-in. API: accept. Data: membership.

How to test:
1. Open the link signed out, sign up, accept: the organization opens.
2. Open the link again: there is still one membership.
3. Open it signed in with another email: it is refused.
4. An expired or revoked link shows a clear message.

Notes:
- No Figma frame: use the existing UI components; Kaveesha checks the screen before merge.

Replaces: #187 (T-M5-026)

Original acceptance:
- [#187] Expired/revoked link → clear state
- [#187] Accepting twice → one membership

Serves: ADR-019 r9.4, IMP-M5-001, M5.5.F02

### P-06 · feat(m5): change roles, remove and leave
**Owner:** Fazreen (M5) · **Size:** L · **Priority:** must
**Start after:** S-02 · **Accept after:** P-05

As an owner or admin, I can change a member's role or remove them.

**Visible result:** The People page changes a role, and a removed member's next click is refused.

**Build:** Screen: role menu, remove and leave dialogs. API: role change, remove, leave. Data: membership, approver list and alert recipients cleaned up.

Figma: 6290:39997, 6801:23040, 6801:23078

How to test:
1. Change a role: the menu shows it and that person's rights change.
2. Remove a member who is signed in: their next click is refused.
3. The removed member is gone from the approver list and from alert rule recipients.
4. The last Owner cannot leave.

Replaces: #150 (T-M5-028), #218 (T-M3-027)

Original acceptance:
- [#150] Last Owner cannot leave (BR-024)
- [#150] Removed member loses access immediately
- [#218] Contract suite passes

Serves: ADR-027 r4, C-030, FR-M5-093, IMP-M5-005, LATER-M3-013, M5.5.F03, MonitoringMemberHooks

### P-07 · feat(m5): project team page
**Owner:** Fazreen (M5) · **Size:** M · **Priority:** must
**Start after:** P-06 · **Accept after:** P-06

As a PM, I can see and manage who is on my project.

**Visible result:** The Team page lists members, roles and pending invitations.

**Build:** Screen: project team page. API: project members read and change. Data: project membership.

Figma: 6290:43464, 6290:40122

How to test:
1. Open Team: members and roles match the seed.
2. Change a project role and see it in the list.
3. As a developer, the page is read-only.

Replaces: #168 (T-M5-029)

Original acceptance:
- [#168] Match Figma People and Team Info frames

Serves: M5.5.F01, M5.5.F03

### P-08 · feat(m4): choose who can approve runs
**Owner:** Kaveesha (M4) · **Size:** L · **Priority:** must
**Start after:** G-01 · **Accept after:** P-07, F-07

As the PM, I choose which developers can approve.

**Visible result:** The Governance tab lists approvers, and an added developer sees the Approve button.

**Build:** Screen: approver list on the Governance tab. API: approver list. Data: project run approvers.

Figma: 6800:22578, 6800:22935, 6800:23199

How to test:
1. Add a developer: that person can approve a run.
2. Remove them: they cannot approve any more.
3. An org owner who is not PM sees the tab read-only.
4. With no developers in the project, the empty state shows.

Notes:
- The "Require human approval" switch is in P-27, because it saves a new policy version.
- The tab is M4 and the approver list is M5. Kaveesha is the author, so the PR needs Trishan's approval for M4 and Fazreen's for M5.

Replaces: #151 (T-M5-030), #255 (T-M4-019), #261 (T-INT-011)

Original acceptance:
- [#151] Owner/Admin who is not PM → refused (governance PM-only)
- [#151] Only project Developers can be added to the list
- [#255] Match Figma governance tab
- [#255] Non-PM sees read-only
- [#261] Removed member loses approval rights immediately

Serves: ADR-020 r3, C-030, DEC-M4-009, DEC-M4-010, LATER-M5-015, M4.4.F03, M5.5.F02, M5.5.F03

### TM10-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Invite a second person, who accepts and joins. (P-04, P-05)
- [ ] Change their role, then remove them: access stops at once. (P-06)
- [ ] Reset a forgotten password and sign in with the new one. (P-02)
- [ ] The PM adds a developer to the approver list and that developer approves a run. (P-08)

## TM11 — Reliability and recovery (sign-off target Thu 24 Dec)

### P-09 · fix(m1): a crashed run ends clearly
**Owner:** Trishan (M1) · **Size:** M · **Priority:** must
**Start after:** F-01b · **Accept after:** F-02

As a member, a run never stays Running forever.

**Visible result:** After a worker crash, the run page shows Execution error with a reason.

**Build:** Screen: execution-error state on run detail. API: existing run detail. Data: run outcome; a periodic job also removes left-over containers.

Figma: 6290:46120

How to test:
1. Start a run and kill the worker: after the next sweep the run shows Execution error.
2. `docker ps` shows no left-over run container.
3. Push again: the new run works.

Replaces: #240 (T-M1-030)

Original acceptance:
- [#240] Killed worker mid-run → run finalized by sweeper (integration)

Serves: ADR-015 r10.3, ADR-026 r8, IMP-M1-008, LATER-M1-009, M1.7.F02, m1.sweep-orphan-containers

### P-10 · test(m1): a hostile repository is contained
**Owner:** Trishan (M1) · **Size:** L · **Priority:** must
**Start after:** F-02, F-04a · **Accept after:** F-02, F-04a

As the operator, a malicious repository does no damage.

**Visible result:** The run page and log show each attack refused.

**Build:** Screen: existing run detail. API: existing. Data: malicious test repository and a nightly job.

Figma: 6290:46120

How to test:
1. Run the malicious repository: the run ends as an error and the rest of the stack keeps working.
2. The log shows each attempt refused (host, network, metadata, fork bomb, disk fill).
3. No secret appears in the log.

Replaces: #258 (T-SP-09), #264 (T-M1-047)

Original acceptance:
- [#258] Each attempt denied or ends as Execution error; no secret in stored logs
- [#264] Nightly job runs it on Docker-enabled runner

Serves: R-01, R-03, SP-09, TST-14

### P-11 · fix(m2): an unknown deployment gets resolved
**Owner:** Dulmina (M2) · **Size:** L · **Priority:** must
**Start after:** F-10b · **Accept after:** F-10b, F-11

As a member, a deployment status is never wrong or sent twice.

**Visible result:** A deployment in Unknown moves to Confirmed or Failed by itself.

**Build:** Screen: Unknown state and a retry button for a failed registry sync. API: sync retry. Data: attempts checked by their stored transaction hash.

Figma: 6290:42087, 6290:42121

How to test:
1. Stop the local node while a deployment is sending: the page shows Unknown.
2. Start the node again: the page moves to the real result.
3. The chain shows one creation transaction only.
4. Retry a failed registry sync: the entry appears and nothing is redeployed.

Replaces: #245 (T-M2-013), #267 (T-M2-016)

Original acceptance:
- [#245] Never sends a different creation tx (test)
- [#267] Never redeploys

Serves: ADR-025 r4, ADR-025 r6, BR-011, LATER-M2-001, LATER-M2-014, m2.reconcile-deployment

### P-12 · feat(m2): show when the local network was reset
**Owner:** Dulmina (M2) · **Size:** M · **Priority:** should
**Start after:** F-11 · **Accept after:** F-11, F-12

As a member, I know when a local contract no longer exists.

**Visible result:** The registry marks the entry "Local network reset".

**Build:** Screen: reset badge on the registry list and contract page. API: existing registry reads. Data: registry entry state; its watcher is stopped.

Figma: 6290:42209

How to test:
1. Deploy locally, then restart the Hardhat node: the entry shows the reset badge.
2. Its watcher is stopped and says why.
3. Deploy again: the new entry is normal.

Notes:
- The badge has no frame: use the shared status badge, and Kaveesha checks it.

Replaces: #266 (T-M2-014)

Original acceptance:
- [#266] Idempotent and final

Serves: ADR-025 r5, C-024, IMP-M2-005, m2.check-local-reset

### P-13 · fix(m2): late receipts and chain reorganizations
**Owner:** Dulmina (M2) · **Size:** M · **Priority:** should
**Start after:** P-11 · **Accept after:** P-11

As a member, a confirmed deployment stays true.

**Visible result:** The deployment page shows the corrected status with a note in its history.

**Build:** Screen: deployment detail. API: existing. Data: attempt status history.

Figma: 6290:42121

How to test:
1. Run the late-receipt scenario on the local node: the page corrects itself.
2. Run the reorganization scenario: the page shows what changed.
3. The history lists both changes.

Notes:
- Needs a decision on LATER-M2-012 first. The ticket supplies the scripts for both scenarios.

Replaces: #268 (T-M2-020)

Original acceptance:
- [#268] Tests on hardhat-node

Serves: LATER-M2-012, M2.2.F02

### P-14 · fix(m1): see and repair a broken GitHub connection
**Owner:** Trishan (M1) · **Size:** M · **Priority:** must
**Start after:** C-03 · **Accept after:** C-03

As an admin, I can see that GitHub is disconnected and reconnect.

**Visible result:** Integrations shows Disconnected with a Reconnect button.

**Build:** Screen: disconnected states. API: installation webhooks. Data: connection state.

Figma: 6290:46226, 6290:46202

How to test:
1. Uninstall the app on GitHub: the page shows Disconnected.
2. Reconnect and push: a run starts.
3. Deliver the same event twice: nothing changes the second time.

Replaces: #159 (T-M1-038)

Original acceptance:
- [#159] TST-08 delivered twice → one effect

Serves: IMP-M1-012, LATER-M1-018, M1.1.F02, m1.github.disconnected, m1.process-github-event

### P-15 · fix(m1): clear messages for an empty repository and a cancelled install
**Owner:** Trishan (M1) · **Size:** S · **Priority:** should
**Start after:** C-04 · **Accept after:** C-04

As an admin, I understand why setup stopped.

**Visible result:** Setup shows what went wrong and what to do next.

**Build:** Screen: error and cancel states. API: install callback. Data: none.

Figma: 6290:45929

How to test:
1. Cancel the install on GitHub: the page says so and offers to try again.
2. Choose an empty repository: the first run ends with a clear reason.

Notes:
- The error states have no own frame: use the existing UI components, and Kaveesha checks them.

Replaces: #180 (T-M1-046)

Original acceptance:
- [#180] Empty repo first run ends with documented outcome

Serves: LATER-M1-017, LATER-M1-019

### TM11-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Kill the worker mid-run and mid-deployment: nothing is stuck and nothing is sent twice. (P-09, P-11)
- [ ] The malicious test repository cannot reach the host, network or secrets. (P-10)
- [ ] Remove GitHub access: the product says so and recovers on reconnect. (P-14)

## TM12 — Pipeline controls and settings (sign-off target Sat 26 Dec)

### P-16 · feat(m1): start a run by hand
**Owner:** Kaveesha (M4) · **Size:** L · **Priority:** must
**Start after:** C-05 · **Accept after:** F-02

As a member, I can run any branch or commit.

**Visible result:** The Run button opens a branch and commit picker, and the new run appears in the list.

**Build:** Screen: start-run page. API: start run, list branches and commits. Data: run trigger and who started it.

Figma: 6290:40746

How to test:
1. Start a run on `main`: it appears and runs.
2. Start one on another branch: it runs, and a badge says it cannot be deployed.
3. On an archived project the button is disabled and the API refuses.

Notes:
- Archiving comes in P-46: add an archived project to the demo seed for the last step.

Replaces: #176 (T-M1-024), #199 (T-M1-033)

Original acceptance:
- [#176] Permission test; archived → PROJECT_ARCHIVED
- [#176] Run is created and enqueued in one tx
- [#199] Non-main run never eligible for deployment (badge)

Serves: LATER-M1-003, M1.3.F03, m1.run.started_manually

### P-17 · feat(m1): cancel a run
**Owner:** Achintha (M3) · **Size:** M · **Priority:** must
**Start after:** C-05 · **Accept after:** F-02

As a member, I can stop a run I do not need.

**Visible result:** The run page shows Cancelled after I confirm.

**Build:** Screen: cancel dialog and cancelled state. API: cancel. Data: run outcome, set once.

Figma: 6290:46495, 6290:46081

How to test:
1. Cancel a queued run: it shows Cancelled at once.
2. Cancel a running run: its container is gone in `docker ps`.
3. Cancel at the moment a run finishes: only one outcome is kept.

Replaces: #241 (T-M1-031)

Original acceptance:
- [#241] Race test: outcome set once

Serves: LATER-M1-010, M1.4.F03, m1.cancel-run, m1.run.cancelled

### P-18 · feat(m1): run a finished run again
**Owner:** Kaveesha (M4) · **Size:** S · **Priority:** should
**Start after:** P-16 · **Accept after:** P-16

As a member, I can repeat a finished run.

**Visible result:** Run again on a finished run creates a new run with the same commit.

**Build:** Screen: button on run detail. API: re-run. Data: link to the old run; same commit, latest saved settings.

Figma: 6290:40995

How to test:
1. Run a failed run again: the new run has the same commit and names the old one.
2. Change the pipeline settings, then run an old run again: it uses the new settings.

Notes:
- The button has no own frame: follow run detail.
- The old title of #198 said "original configuration". ADR-026 rule 4.2 decides: latest saved settings.

Replaces: #198 (T-M1-032)

Original acceptance:
- [#198] Allowed origin states per LATER-M1-010

Serves: LATER-M1-010, M1.4.F03

### P-19 · feat(m1): edit pipeline settings
**Owner:** Achintha (M3) · **Size:** M · **Priority:** must
**Start after:** C-04 · **Accept after:** F-02

As a PM or developer, I can change how builds run.

**Visible result:** Settings saves a new version and the version history lists it.

**Build:** Screen: pipeline settings and version history. API: save configuration. Data: configuration versions.

Figma: 6290:41034, 6290:46412, 6290:46529

How to test:
1. Change the test command and save: the next run uses it.
2. The history shows the old and new version.
3. Slither is shown as always on and cannot be turned off.
4. As an org owner who is not in the project team, the page is read-only.

Replaces: #142 (T-M1-034)

Original acceptance:
- [#142] Match Figma pipeline settings frame
- [#142] Audit on save

Serves: LATER-M1-001, LATER-M1-002, LATER-M4-012, M1.2.F01, m1.pipeline_config.changed

### P-20 · feat(m1): build variables
**Owner:** Achintha (M3) · **Size:** L · **Priority:** must
**Start after:** P-19 · **Accept after:** F-02

As a PM or developer, I can give a build a secret value safely.

**Visible result:** The Variables page lists names with masked values.

**Build:** Screen: variables list and dialog. API: add, edit, delete. Data: encrypted variables and a snapshot per run.

Figma: 6290:40445, 6290:46497

How to test:
1. Add a variable: its value is never shown again.
2. A run that prints it shows a mask in the log.
3. Delete it: the next run does not have it.

Replaces: #211 (T-M1-035), #227 (T-M1-036)

Original acceptance:
- [#211] Value never returned after save; masked in logs
- [#227] Match Figma Environment Variables frame

Serves: ADR-026 r10, IMP-M1-011, LATER-M1-022, M1.2.F02

### P-21 · feat(m1): choose a Node version and see tool versions
**Owner:** Trishan (M1) · **Size:** M · **Priority:** should
**Start after:** F-02 · **Accept after:** F-02, P-19

As a member, I know exactly what built my contract.

**Visible result:** Run detail shows Node, compiler and tool versions and the test counts.

**Build:** Screen: Node choice in settings; evidence on run detail. API: run detail fields. Data: versions and counts per run.

Figma: 6290:41034, 6290:40820

How to test:
1. Choose another supported Node version: the next run shows it.
2. An unsupported version is refused.
3. Passed and failed test counts match the log.

Notes:
- Adding fields to run detail may change a contract: ask the owners first (AGENTS.md section 8).

Replaces: #110 (T-M1-045), #243 (T-M1-044)

Original acceptance:
- [#110] Unsupported version → validation error
- [#243] Fixture run shows counts

Serves: ADR-015 r1, LATER-M1-001, LATER-M1-020, LATER-M1-021

### P-22 · feat(m1): recent webhook events
**Owner:** Trishan (M1) · **Size:** S · **Priority:** could
**Start after:** C-04 · **Accept after:** F-01a

As a PM, I can see whether GitHub pushes arrived.

**Visible result:** Project integrations lists recent events with their result.

**Build:** Screen: event list on the integrations tab. API: recent events. Data: existing webhook deliveries.

Figma: 6290:43619

How to test:
1. Push to `main`: the event appears with its result.
2. Push to an archived project: the result says so.

Notes:
- The list has no own frame: use the shared table, and Kaveesha checks it.
- Archiving comes in P-46: add an archived project to the demo seed for the last step.

Replaces: #179 (T-M1-043)

Original acceptance:
- [#179] Includes 'Project archived' result

Serves: LATER-M1-004, LATER-M1-005

### TM12-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Start a run by hand, then cancel one. (P-16, P-17)
- [ ] Run a finished run again. (P-18) Optional: skip it if P-18 was cut, and name that in the release notes.
- [ ] Change the pipeline settings and add a build variable: the next run uses them. (P-19, P-20)
- [ ] The variable value never appears in a log. (P-20)

## TM13 — Security and policy extras (sign-off target Sun 27 Dec)

### P-23 · feat(m4): follow a finding across runs
**Owner:** Kaveesha (M4) · **Size:** M · **Priority:** must
**Start after:** F-04b · **Accept after:** F-04a

As a member, I see if a finding is new, still present or fixed.

**Visible result:** Each finding shows its state and scan history.

**Build:** Screen: state badge and history on finding detail. API: finding history. Data: finding identity and observations.

Figma: 6290:41393, 6290:41160

How to test:
1. Scan twice: the same finding shows Still present.
2. Fix it and push: it shows Fixed.
3. Bring it back: it shows that it came back.

Replaces: #222 (T-M4-014)

Original acceptance:
- [#222] Reappearance test across three runs

Serves: ADR-027 r1, D-STATE-008, IMP-M4-005, LATER-M4-002, M4.2.F01

### P-24 · feat(m4): accept the risk of a finding
**Owner:** Kaveesha (M4) · **Size:** M · **Priority:** must
**Start after:** P-23 · **Accept after:** P-23

As the PM, I can acknowledge a finding with a reason.

**Visible result:** The finding shows Acknowledged, by whom and why.

**Build:** Screen: confirm overlay and acknowledged state. API: acknowledge and undo. Data: acknowledgement and audit event.

Figma: 6481:3394, 6481:3404, 6501:3526

How to test:
1. Acknowledge with a note: the finding and the audit log show it.
2. Undo it: the finding is open again.
3. A developer cannot acknowledge.

Replaces: #233 (T-M4-015)

Original acceptance:
- [#233] PM only; audits written

Serves: LATER-M4-004, M4.2.F02, m4.finding.acknowledged, m4.finding.unacknowledged

### P-25 · feat(m4): compare findings between runs
**Owner:** Kaveesha (M4) · **Size:** L · **Priority:** should
**Start after:** P-23 · **Accept after:** P-23, F-07

As an approver, I see what changed since the last approved run.

**Visible result:** The review page lists added and fixed findings.

**Build:** Screen: changes on review and on scan detail. API: finding diff. Data: none new expected.

Figma: 6290:41579, 6290:44687

How to test:
1. Add a finding and push: the review page lists it as added.
2. Fix one: it is listed as fixed.
3. With no approved run before, the page says there is nothing to compare.

Replaces: #256 (T-M4-023), #257 (T-M4-024)

Original acceptance:
- [#256] Diff correct for added/fixed findings
- [#257] Match Figma finding detail

Serves: LATER-M4-005, LATER-M4-007, LATER-M4-010, M4.2.F01, M4.4.F01

### P-26 · feat(m4): security overview numbers
**Owner:** Kaveesha (M4) · **Size:** M · **Priority:** could
**Start after:** P-23 · **Accept after:** P-23

As a member, I see the security trend of my project.

**Visible result:** The scans page shows new, fixed and high findings for the week.

**Build:** Screen: overview cards and chart. API: weekly metrics. Data: none new expected.

Figma: 6290:41222

How to test:
1. The numbers match the findings list.
2. A project without scans shows an empty state.

Replaces: #236 (T-M4-022)

Original acceptance:
- [#236] Match Figma security overview

Serves: LATER-M4-003, M4.2.F01

### P-27 · feat(m4): edit the release policy
**Owner:** Kaveesha (M4) · **Size:** L · **Priority:** must
**Start after:** F-05 · **Accept after:** F-05, G-01

As the PM, I can change what blocks a release.

**Visible result:** Saving shows a new policy version, and the next run uses it.

**Build:** Screen: policy editor and the "Require human approval" switch. API: save policy. Data: policy versions.

Figma: 6290:41435, 6800:22578, 6800:22935

How to test:
1. Make the rule stricter: the next run is blocked by it.
2. Two people save at once: the second sees a conflict message.
3. Turn human approval off: a Local run is approved automatically and Sepolia still needs a person.
4. A developer sees the policy read-only.

Replaces: #234 (T-M4-016), #254 (T-M4-018)

Original acceptance:
- [#234] Stale version → conflict code
- [#254] Match Figma policy frames

Serves: C-014, LATER-M4-006, LATER-M4-008, LATER-M4-013, M4.3.F01, m4.policy.changed, m4.policy.human_approval_changed

### P-28 · feat(m4): re-check waiting runs after a policy change
**Owner:** Kaveesha (M4) · **Size:** M · **Priority:** should
**Start after:** P-27, F-06 · **Accept after:** P-27, F-06

As the PM, I can apply a new policy to runs that are waiting.

**Visible result:** Runs that no longer pass leave the Approvals list.

**Build:** Screen: question on save, updated Approvals list. API: re-evaluate. Data: policy result per run and audit event.

Figma: 6290:41539

How to test:
1. With a run waiting, save a stricter policy and choose re-check: the run leaves the list as blocked.
2. Choose not to re-check: it stays.
3. The audit log lists the runs that changed.

Notes:
- The question on save has no own frame: use the shared dialog (6290:46494).

Replaces: #253 (T-M4-017)

Original acceptance:
- [#253] Audit lists reevaluated and newly blocked runs

Serves: ADR-022 r7, C-014, OQ-21, m4.policy.pending_reevaluated

### P-29 · feat(m4): decision history and auto-approved filter
**Owner:** Kaveesha (M4) · **Size:** S · **Priority:** should
**Start after:** F-07 · **Accept after:** F-07

As an approver, I can review past decisions.

**Visible result:** Approvals filters auto-approved Local runs and shows the decision log.

**Build:** Screen: filter and history panel. API: filter on approvals. Data: none new expected.

Figma: 6290:41539

How to test:
1. Filter auto-approved: only those runs show.
2. The history matches the decisions made.

Replaces: #235 (T-M4-020)

Original acceptance:
- [#235] Label text per FR-M4-048

Serves: FR-M4-048, OQ-20

### TM13-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Acknowledge a finding and see it acknowledged in the next run. (P-23, P-24)
- [ ] Compare a run with the last approved one. (P-25) Optional: skip it if P-25 was cut, and name that in the release notes.
- [ ] Edit the policy: the next run uses it. (P-27)
- [ ] Re-check waiting runs after a policy change. (P-28) Optional: skip it if P-28 was cut, and name that in the release notes.

## TM14 — Monitoring extras (sign-off target Sun 27 Dec)

### P-30 · feat(m3): pause, resume and test a watcher
**Owner:** Achintha (M3) · **Size:** M · **Priority:** must
**Start after:** F-12 · **Accept after:** F-12, F-13

As a member, I can control a watcher.

**Visible result:** The watcher page shows Paused, then catches up after Resume.

**Build:** Screen: watcher actions. API: pause, resume, test connection. Data: watcher state and checkpoint.

Figma: 6290:42680, 6290:42641

How to test:
1. Pause, then send an event: nothing is added.
2. Resume: the missed event appears once.
3. Test connection shows success, and an error when the node is off.

Replaces: #272 (T-M3-014)

Original acceptance:
- [#272] Archived → refused

Serves: LATER-M3-009, M3.1.F03, m3.start-watcher, m3.stop-watcher

### P-31 · feat(m3): watch a contract by hand and stop watching
**Owner:** Achintha (M3) · **Size:** M · **Priority:** should
**Start after:** F-12 · **Accept after:** F-12

As a member, I choose which registered contracts are watched.

**Visible result:** Add contract creates a watcher in the list.

**Build:** Screen: add-contract dialog and remove action. API: add and remove watcher. Data: watcher per registry entry.

Figma: 6290:42975

How to test:
1. Remove a watcher: it leaves the list.
2. Add the contract again: one watcher appears.
3. Adding it twice is refused.

Replaces: #288 (T-M3-028)

Original acceptance:
- [#288] One watcher per entry still holds

Serves: LATER-M3-020, M3.1.F01, m3.watcher.removed

### P-32 · feat(m3): choose the events a watcher follows
**Owner:** Achintha (M3) · **Size:** M · **Priority:** should
**Start after:** F-13 · **Accept after:** F-13

As a member, I decide which events are collected.

**Visible result:** Watcher settings save, and only chosen events appear.

**Build:** Screen: ABI source, confirmations, advanced and add-event screens. API: subscriptions and settings. Data: subscriptions.

Figma: 6290:42752, 6290:42816, 6290:42878, 6290:42943, 6290:43012

How to test:
1. Turn an event off: new ones are not collected.
2. Turn it on: past ones are filled in.
3. Settings are still there after a refresh.

Replaces: #273 (T-M3-015)

Original acceptance:
- [#273] Decisions recorded for three LATER items

Serves: LATER-M3-006, LATER-M3-007, LATER-M3-008, M3.1.F02

### P-33 · feat(m3): watcher failures list
**Owner:** Achintha (M3) · **Size:** L · **Priority:** must
**Start after:** F-12 · **Accept after:** F-12

As a member, I know when monitoring stopped and why.

**Visible result:** The Failures tab shows Error, Retrying, then Recovered.

**Build:** Screen: failures list and detail. API: failures. Data: failure incidents.

Figma: 6290:44157, 6290:43181

How to test:
1. Stop the node: one incident appears and shows retries.
2. Start it: the incident shows Recovered.
3. Many errors in a row make one incident, not many.

Replaces: #274 (T-M3-017), #284 (T-M3-018)

Original acceptance:
- [#274] Incident enum kept separate from watcher state
- [#284] Match Figma

Serves: LATER-M3-002, LATER-M3-010, M3.2.F04, M3.5.F01, M3.5.F02

### P-34 · feat(m3): acknowledge, resolve and reopen an alert
**Owner:** Achintha (M3) · **Size:** L · **Priority:** must
**Start after:** F-15 · **Accept after:** F-15

As a member, I can handle an alert.

**Visible result:** The alert page changes state and shows who did it.

**Build:** Screen: alert actions with a note. API: three commands. Data: alert status history and audit events.

Figma: 6290:43323, 6290:43357, 6290:43391

How to test:
1. Acknowledge, resolve with a note, then reopen: each step shows in the history.
2. A step that is not allowed has no button and the API refuses.
3. Two people act at once: one wins.

Replaces: #275 (T-M3-019), #285 (T-M3-020)

Original acceptance:
- [#275] Guard tests per transition
- [#285] Match Figma

Serves: IMP-M3-007, LATER-M3-004, M3.7.F03, m3.alert.acknowledged, m3.alert.reopened, m3.alert.resolved

### P-35 · feat(m3): edit, copy and delete an alert rule
**Owner:** Achintha (M3) · **Size:** S · **Priority:** should
**Start after:** F-14 · **Accept after:** F-15

As a member, I can maintain my rules.

**Visible result:** The rule page offers Edit, Create similar and Delete.

**Build:** Screen: rule detail, edit and similar. API: update and delete. Data: rule; old alerts keep their text.

Figma: 6290:44292, 6290:44373, 6290:44467

How to test:
1. Edit a rule: old alerts do not change.
2. Create a similar rule: the form is filled in.
3. Delete a rule: it raises no more alerts.

Replaces: #290 (T-M3-031)

Original acceptance:
- [#290] Editing a rule does not rewrite past alerts

Serves: LATER-M3-014, LATER-M3-016, M3.6.F01

### P-36 · feat(m3): search events and export them
**Owner:** Achintha (M3) · **Size:** M · **Priority:** should
**Start after:** F-13 · **Accept after:** F-13

As a member, I can find an event and share it.

**Visible result:** Filters narrow the list, and Export downloads a CSV.

**Build:** Screen: filters, event detail, export. API: search and CSV. Data: none new expected.

Figma: 6290:42510, 6290:42567

How to test:
1. Filter by contract, type and time: the list matches.
2. Export: the file has the same rows.
3. A value that starts with `=` is safe in a spreadsheet.

Replaces: #277 (T-M3-024)

Original acceptance:
- [#277] Exported `=cmd` cell escaped

Serves: ADR-021, LATER-M3-005, LATER-M3-011, M3.4.F01, M3.4.F02

### P-37 · feat(m3): mark events removed by a chain reorganization
**Owner:** Achintha (M3) · **Size:** M · **Priority:** should
**Start after:** F-13 · **Accept after:** F-13

As a member, I can trust the event list.

**Visible result:** An event that left the chain is marked invalid, not shown as real.

**Build:** Screen: invalid mark on events and on alert evidence. API: existing reads. Data: event validity.

Figma: 6290:42510

How to test:
1. Run the reorganization script on the local node: the event is marked invalid.
2. The alert it raised says its evidence is invalid.
3. The new event appears once.

Notes:
- The mark has no own frame: use the shared status badge, and Kaveesha checks it.

Replaces: #251 (T-M3-016)

Original acceptance:
- [#251] Simulated reorg on hardhat-node handled

Serves: ADR-023 r5, IMP-M3-005, M3.2.F03

### P-38 · feat(m3): alert on transactions
**Owner:** Achintha (M3) · **Size:** L · **Priority:** could
**Start after:** F-15 · **Accept after:** F-15

As a member, I am warned when transactions fail too often.

**Visible result:** A transaction rule raises an alert.

**Build:** Screen: transaction type in the rule form. API: rule conditions. Data: collected contract transactions.

Figma: 6290:43233, 6290:44292

How to test:
1. Create a failed-transaction rule and send failing transactions: an alert appears.
2. Send good transactions: no alert.

Replaces: #252 (T-M3-025), #278 (T-M3-026)

Original acceptance:
- [#252] Collected on hardhat-node
- [#278] Rule raises an alert in a test

Serves: ADR-023 r6, IMP-M3-006, LATER-M3-003, M3.6.F03, OQ-34

### P-39 · feat(m3): monitoring overview
**Owner:** Achintha (M3) · **Size:** L · **Priority:** could
**Start after:** F-13 · **Accept after:** F-13

As a member, I see monitoring health at a glance.

**Visible result:** The overview shows watcher health, 24-hour activity and an hourly chart.

**Build:** Screen: overview cards, chart and tables. API: metrics. Data: none new expected.

Figma: 6290:42334

How to test:
1. The numbers match the watchers and events lists.
2. Send events: the chart grows.
3. An empty project shows an empty state.

Replaces: #276 (T-M3-022), #287 (T-M3-023)

Original acceptance:
- [#276] Match Figma
- [#287] Match Figma

Serves: LATER-M3-001, LATER-M3-012, M3.3.F01, M3.3.F02

### TM14-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Pause and resume a watcher. (P-30)
- [ ] Break the RPC connection: the failure is listed, then recovers. (P-33)
- [ ] Acknowledge and resolve an alert. (P-34)
- [ ] Export events. (P-36) Optional: skip it if P-36 was cut, and name that in the release notes.

## TM15 — Deployment extras (sign-off target Mon 28 Dec)

### P-40 · feat(m1): edit an environment and test its connection
**Owner:** Dulmina (M2) · **Size:** M · **Priority:** must
**Start after:** C-06 · **Accept after:** C-06

As the PM, I can maintain an environment.

**Visible result:** Test connection shows the result, and the balance refreshes.

**Build:** Screen: edit form, test and refresh. API: update, test, balance. Data: environment and audit event.

Figma: 6290:40353, 6290:46591

How to test:
1. Change the RPC URL and test it: success shows.
2. Use a dead URL: a clear error shows within the time limit.
3. The saved RPC URL is never shown.

Replaces: #201 (T-M1-042)

Original acceptance:
- [#201] Decisions recorded for the three LATER items

Serves: LATER-M1-013, LATER-M1-014, LATER-M1-015, M1.6.F01, m1.environment.changed

### P-41 · feat(m1): replace a deployer key
**Owner:** Dulmina (M2) · **Size:** M · **Priority:** should
**Start after:** C-06 · **Accept after:** C-06, F-10a

As the PM, I can replace a Sepolia key.

**Visible result:** The environment shows a new deployer address.

**Build:** Screen: replace-key dialog. API: replace. Data: new wallet, old one retired, audit event.

Figma: 6290:46496

How to test:
1. Replace the key: a new address shows.
2. While a deployment is pending or unknown, it is refused with the reason.
3. The private key is never shown.

Replaces: #200 (T-M1-041)

Original acceptance:
- [#200] Pending/Unknown attempt → refused

Serves: ADR-025 r9, IMP-M1-010, OQ-29, m1.wallet.key_replaced

### P-42 · feat(m2): send value to a payable constructor
**Owner:** Dulmina (M2) · **Size:** S · **Priority:** should
**Start after:** F-09 · **Accept after:** F-10b

As a member, I can deploy a contract that needs funds.

**Visible result:** The wizard shows a value field only for payable constructors.

**Build:** Screen: value field and review line. API: value in estimate and request. Data: value stored as a whole-number string.

Figma: 6290:45319

How to test:
1. Deploy a payable contract with a value: the contract balance shows it on chain.
2. A non-payable contract has no field, and the API refuses a value.

Replaces: #246 (T-M2-019)

Original acceptance:
- [#246] Non-payable constructor with value → refused

Serves: ADR-017 r3, LATER-M2-004, M2.1.F02

### P-43 · feat(m2): wallet funding helpers
**Owner:** Dulmina (M2) · **Size:** S · **Priority:** could
**Start after:** F-09 · **Accept after:** F-09

As a member, I can fund the wallet and refresh the estimate.

**Visible result:** The wizard has Copy address, a faucet link and Refresh.

**Build:** Screen: copy, link and refresh. API: existing balance and estimate. Data: none.

Figma: 6290:45274, 6290:45925

How to test:
1. Copy the address: a message confirms it.
2. Wait until the estimate is old: the page asks to refresh it.

Replaces: #247 (T-M2-022)

Original acceptance:
- [#247] Match Figma

Serves: LATER-M2-005, LATER-M2-006, M2.1.F03

### P-44 · feat(m2): search deployment history
**Owner:** Dulmina (M2) · **Size:** M · **Priority:** should
**Start after:** C-07 · **Accept after:** C-07

As a member, I can find a past deployment.

**Visible result:** Filters work, and each deployment shows its status history.

**Build:** Screen: filters, sort and history. API: filters and paging. Data: none new expected.

Figma: 6290:41811, 6290:42121

How to test:
1. Filter by status and environment: the list matches.
2. Go to the next page and back: the order is stable.
3. Open one: its status changes are listed in order.

Replaces: #215 (T-M2-018)

Original acceptance:
- [#215] Filters covered by tests

Serves: LATER-M2-007, LATER-M2-008, M2.3.F01

### P-45 · feat(m2): sort the registry and see versions
**Owner:** Dulmina (M2) · **Size:** S · **Priority:** could
**Start after:** F-11 · **Accept after:** F-11, P-12

As a member, I can compare versions of a contract.

**Visible result:** The contract page has Activity and Versions tabs.

**Build:** Screen: sorting, two tabs, actions after a reset. API: registry sort. Data: none new expected.

Figma: 6290:42209, 6290:45038, 6290:45128

How to test:
1. Deploy twice: both versions are listed and the newest is marked.
2. Sort the registry by date and name.

Replaces: #283 (T-M2-021)

Original acceptance:
- [#283] Match Figma

Serves: LATER-M2-009, M2.4.F01

### TM15-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Edit an environment and test its connection. (P-40)
- [ ] Replace the Sepolia key. (P-41) Optional: skip it if P-41 was cut, and name that in the release notes.
- [ ] Deploy a payable constructor with a value. (P-42) Optional: skip it if P-42 was cut, and name that in the release notes.
- [ ] Filter the deployment history. (P-44) Optional: skip it if P-44 was cut, and name that in the release notes.

## TM16 — Archive and delete (sign-off target Tue 29 Dec)

### P-46 · feat(m5): archive a project
**Owner:** Fazreen (M5) · **Size:** L · **Priority:** must
**Start after:** C-06, P-17 · **Accept after:** P-11, P-17, P-30, F-15

As the PM, an org owner or an org admin, I can freeze a project.

**Visible result:** The project shows a read-only banner, and every action is disabled.

**Build:** Screen: archive dialog and banner. API: archive. Data: project state, one audit event, queued runs cancelled, watchers paused.

Figma: 6290:43716, 6801:23021

How to test:
1. Archive: the banner shows and queued runs are cancelled.
2. Try to run, deploy, approve and edit: each is refused.
3. Archive while a deployment is pending: it is refused with the reason.

Notes:
- From #204 this takes the pending-deployment check and the org-delete hook. Its dashboard summary is in P-50.
- Likely two PRs: use `Refs` until all acceptance is met.

Replaces: #169 (T-M5-031), #189 (T-M5-032), #263 (T-M1-039), #204 (T-M2-017)

Original acceptance:
- [#169] In-flight deployment → ARCHIVE_BLOCKED_DEPLOYMENT_IN_FLIGHT
- [#169] Restore resumes only watchers paused for archive
- [#189] Match Figma danger-zone frames
- [#263] Contract suite for PipelineLifecycleHooks passes
- [#204] Contract suites pass

Serves: ADR-024 r2, BR-023, C-027, C-028, C-029, C-034, DeploymentLifecycleHooks, LATER-M5-014, M5.4.F03, PipelineLifecycleHooks, m1.cancel-runs-for-archive

### P-47 · feat(m5): restore an archived project
**Owner:** Achintha (M3) · **Size:** L · **Priority:** must
**Start after:** P-30 · **Accept after:** P-46

As the PM, an org owner or an org admin, I can bring a project back.

**Visible result:** The banner goes away, and watchers continue.

**Build:** Screen: restore action. API: restore. Data: only watchers paused by the archive resume.

Figma: 6290:43716

How to test:
1. Pause one watcher by hand, archive, then restore: that one stays paused and the others resume.
2. Push after restoring: a run starts.
3. The audit log shows both actions.

Notes:
- Restore has no own dialog frame: use the shared dialog (6290:46494).

Replaces: #286 (T-M3-021), #293 (T-INT-012)

Original acceptance:
- [#286] Restore resumes only archive-paused watchers
- [#293] Every module refuses writes while archived

Serves: ADR-023 r3, BR-023, C-024, C-027, M5.4.F03, m3.pause-watchers-for-archive, m3.resume-watchers-for-restore, m3.stop-watcher

### P-48 · feat(m5): delete an archived project
**Owner:** Dulmina (M2) · **Size:** M · **Priority:** should
**Start after:** P-46 · **Accept after:** P-46

As the PM, an org owner or an org admin, I can delete a project for good.

**Visible result:** The project leaves the list after I type its name.

**Build:** Screen: delete dialog. API: delete. Data: a deleted marker stays, wallet keys are destroyed, audit event.

Figma: 6290:44564, 6290:43716

How to test:
1. Delete is offered only for an archived project.
2. A wrong name keeps the button disabled.
3. After deleting, its pages say not found and its keys are gone.

Replaces: #190 (T-M5-035)

Original acceptance:
- [#190] Only archived projects; keys unrecoverable afterwards

Serves: ADR-024 r3, C-028, IMP-M5-002, OQ-25

### P-49 · feat(m5): transfer or delete an organization
**Owner:** Dulmina (M2) · **Size:** M · **Priority:** should
**Start after:** P-46 · **Accept after:** P-46

As the owner, I can hand over or close the organization.

**Visible result:** Organization settings shows the new owner, or the organization disappears.

**Build:** Screen: organization settings and two dialogs. API: transfer and delete. Data: one Owner, audit events.

Figma: 6290:40049, 6801:23059, 6801:23097

How to test:
1. Transfer: there is exactly one Owner and the old one lost the owner actions.
2. An admin sees no delete button and the API refuses.
3. Delete the organization: its projects are archived and it leaves the list.

Replaces: #191 (T-M5-036)

Original acceptance:
- [#191] Exactly one Owner after transfer

Serves: ADR-024 r4, BR-024, C-029, IMP-M5-003, M5.3.F03

### TM16-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Archive a project: runs, deployments and watchers stop; restore it. (P-46, P-47)
- [ ] Delete an archived project: its keys are destroyed and history stays. (P-48) Optional: skip it if P-48 was cut, and name that in the release notes.
- [ ] Only the Org Owner can delete the organization. (P-49) Optional: skip it if P-49 was cut, and name that in the release notes.

## TM17 — Dashboard and release report (sign-off target Tue 29 Dec)

### P-50 · feat(m5): project dashboard
**Owner:** Fazreen (M5) · **Size:** L · **Priority:** must
**Start after:** S-02 · **Accept after:** F-11, C-05, P-46

As a member, I see the project state at a glance.

**Visible result:** The project overview shows the latest run and deployment.

**Build:** Screen: dashboard with run and deployment cards. API: dashboard. Data: none new; reads the M1 and M2 summaries.

Figma: 6290:40216

How to test:
1. The numbers match the runs and deployments lists.
2. A new project shows empty states.
3. Make one part fail: that card shows an error and the rest still works.

Notes:
- Also builds the deployment summary from #204.

Replaces: #294 (T-M5-034), #178 (T-M1-040)

Original acceptance:
- [#294] Match Figma Dashboard frame
- [#294] One failing summary shows a partial error, not a blank page
- [#178] Contract test

Serves: C-034, IMP-M5-004, LATER-M5-010, M5.6.F01

### P-51 · feat(m4): security and monitoring on the dashboard
**Owner:** Kaveesha (M4) · **Size:** M · **Priority:** should
**Start after:** P-50 · **Accept after:** P-50, F-15

As a member, I see open findings, approvals and alerts in one place.

**Visible result:** The dashboard shows what needs my attention.

**Build:** Screen: attention list and two cards. API: dashboard. Data: none new; reads the M3 and M4 summaries.

Figma: 6290:40216

How to test:
1. The numbers match the findings, approvals and alerts lists.
2. Resolve an alert: the count drops.

Replaces: #223 (T-M4-021), #289 (T-M3-030)

Original acceptance:
- [#223] Contract test
- [#289] Contract test

Serves: C-034

### P-52 · feat(m5): release report
**Owner:** Dulmina (M2) · **Size:** L · **Priority:** must
**Start after:** F-11 · **Accept after:** F-11, F-07, P-50

As a PM, I can show what was released and who approved it.

**Visible result:** The report page opens from the contract page.

**Build:** Screen: release report. API: report for one registry entry. Data: none new; reads runs, approvals and the registry.

Figma: 6290:41774

How to test:
1. Open the report of a deployed contract: commit, findings, approver and address match their pages.
2. Change the policy later: the report still shows what was true at release.
3. An outsider gets not found.

Replaces: #291 (T-M5-038), #295 (T-M5-039), #296 (T-INT-014)

Original acceptance:
- [#291] Report snapshot rules per ADR-027 r3; permission test
- [#295] Match Figma Release report frame
- [#296] Report matches the deployed Registry entry

Serves: ADR-027 r3, C-034, C-035, M5.6.F01, M5.9.F01, OQ-37

### TM17-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] The project overview shows real numbers that match each list. (P-50)
- [ ] The release report matches the registry entry. (P-52)

## TM18 — Settings, search and public pages (sign-off target Wed 30 Dec)

### P-53 · feat(m5): edit project settings
**Owner:** Trishan (M1) · **Size:** M · **Priority:** must
**Start after:** C-04 · **Accept after:** C-04

As a PM, I can rename my project and check its GitHub link.

**Visible result:** Settings saves the name, and the header shows it.

**Build:** Screen: general and integrations tabs. API: update project. Data: project and audit event.

Figma: 6290:43540, 6290:43619

How to test:
1. Change the name and description: they stay after a refresh.
2. The integrations tab shows the real connection status.
3. A developer sees the tabs read-only.

Replaces: #170 (T-M5-033)

Original acceptance:
- [#170] Match Figma settings frames

Serves: LATER-M5-007, M5.4.F02

### P-54 · feat(m5): open where I left off
**Owner:** Trishan (M1) · **Size:** S · **Priority:** could
**Start after:** C-04 · **Accept after:** C-04

As a user, I return to my last project.

**Visible result:** Sign-in opens the last organization and project.

**Build:** Screen: switchers and the first page. API: preference. Data: last selection.

Figma: 6290:44561, 6290:44562

How to test:
1. Sign out and in: the last project opens.
2. Lose access to it: the organization list opens instead.

Replaces: #192 (T-M5-043)

Original acceptance:
- [#192] Removed access falls back to the org list

Serves: LATER-M5-006, M5.3.F02

### P-55 · feat(m5): search and export the audit log
**Owner:** Kaveesha (M4) · **Size:** M · **Priority:** should
**Start after:** F-16 · **Accept after:** F-16

As the PM or org admin, I can prove what happened.

**Visible result:** Filters narrow the log, and Export downloads a CSV.

**Build:** Screen: filters and export. API: filters and CSV. Data: none new expected.

Figma: 6290:41726

How to test:
1. Filter by date, person and action: the list matches.
2. The file has the same rows.
3. A value that starts with `=` is safe in a spreadsheet.

Replaces: #171 (T-M5-040)

Original acceptance:
- [#171] Exported cell starting with `=` is escaped

Serves: ADR-021, LATER-M5-012, M5.8.F02

### P-56 · feat(m5): clear and filter my inbox
**Owner:** Kaveesha (M4) · **Size:** S · **Priority:** should
**Start after:** C-01 · **Accept after:** C-01

As a member, I can clear my notifications.

**Visible result:** Mark all read empties the bell.

**Build:** Screen: filter, paging and mark all. API: bulk read. Data: none new expected.

Figma: 6290:40484

How to test:
1. Mark all read: the bell shows zero.
2. Filter unread: only unread ones show.
3. Another user's inbox does not change.

Replaces: #172 (T-M5-041)

Original acceptance:
- [#172] Tests for bulk scope

Serves: LATER-M5-008, M5.7.F02

### P-57 · feat(m5): public pages
**Owner:** Fazreen (M5) · **Size:** M · **Priority:** should
**Start after:** C-02 · **Accept after:** C-02

As a visitor, I can read about ChainOps before signing up.

**Visible result:** The home, workflow, security and docs pages open signed out.

**Build:** Screen: four public pages. API: none. Data: none.

Figma: 6290:39579, 6290:44191, 6290:44224, 6290:44258

How to test:
1. Open all four pages signed out.
2. Sign in and sign up links work.
3. Use the pages with the keyboard only.

Replaces: #98 (T-M5-037)

Original acceptance:
- [#98] Match Figma public frames; Lighthouse accessibility ≥ target

Serves: LATER-M5-001, M5.1.F01

### P-58 · fix(web): clearer menu selection
**Owner:** Kaveesha (M4) · **Size:** S · **Priority:** could
**Start after:** C-02 · **Accept after:** C-02

As a user, I can always see where I am in the menu.

**Visible result:** The selected menu item stands out at 3:1 contrast or better.

**Build:** Screen: sidebar selection. API: none. Data: none.

Figma: 6290:40216

How to test:
1. A contrast check on the selected item passes.
2. Move through the menu with the keyboard: focus is visible.
3. Side-by-side screenshots with Figma are in the PR.

Notes:
- Needs a Figma change agreed by the lead and M5 before coding (#349).

Replaces: #349, #342

Original acceptance:
- [#349] Lead and M5 agree on the Figma change before coding
- [#349] Selected menu state reaches 3:1 against its neighbours
- [#349] Selected, expanded and focus states stay different
- [#342] Reference and rendered screenshots attached to the PR
- [#342] Any mismatch is fixed or listed with a reason

### P-59 · feat(web): light theme
**Owner:** Kaveesha (M4) · **Size:** M · **Priority:** blocked
**Start after:** P-58 · **Accept after:** P-58

As a user, I can use a light theme.

**Visible result:** The theme changes and stays after a refresh.

**Build:** Screen: light colours on every page. API: none. Data: none.

How to test:
1. Switch to light: every page is readable.
2. Contrast checks pass for status colours.

Notes:
- Blocked: Figma has no approved light mode (#341). Not part of v0.2.0 unless the design arrives.

Replaces: #341

Original acceptance:
- [#341] Light values match the approved Figma light mode
- [#341] Status colours have WCAG AA contrast in light mode

### TM18-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] Rename a project in its settings: the header shows the new name. (P-53)
- [ ] Export the audit log. (P-55) Optional: skip it if P-55 was cut, and name that in the release notes.
- [ ] Public pages load without sign-in. (P-57) Optional: skip it if P-57 was cut, and name that in the release notes.

## TM19 — Hosting and release (sign-off target Thu 31 Dec)

### P-60 · chore(platform): run builds in an isolated Docker on the server
**Owner:** Trishan (M1) · **Size:** L · **Priority:** must · **Enabler**
**Start after:** S-05 · **Accept after:** F-02

As the operator, a build on the server cannot take it over.

**Visible result:** A check script prints pass for every isolation rule.

**Build:** server setup, no screen.

How to test:
1. Run the check script on the server: every line passes.
2. The build user cannot read `.env`.
3. A build over the memory limit is stopped and the server stays up.

Replaces: #74 (T-SP-02), #84 (T-P-027)

Original acceptance:
- [#74] Every SP-02 pass criterion recorded
- [#74] Final hosted limit values proposed
- [#84] SP-02 pass checks repeat on the provisioned host
- [#84] `.env` unreadable by the runner user

Serves: ADR-012, ADR-015 r3, ADR-015 r6, R-03, SP-02

### P-61 · chore(platform): server firewall for builds
**Owner:** Trishan (M1) · **Size:** L · **Priority:** must · **Enabler**
**Start after:** P-60 · **Accept after:** P-60, P-10

As the operator, a build cannot reach what it should not.

**Visible result:** A check script run from a build container prints each refused address.

**Build:** server setup, no screen.

How to test:
1. Run the check from a build container: database, API, node and cloud metadata are refused.
2. Reboot the server and run it again: same result.
3. The package registry is reachable during install only.

Replaces: #73 (T-SP-01), #92 (T-P-028)

Original acceptance:
- [#73] Every SP-01 pass criterion recorded with evidence
- [#73] Oracle DNS question (C-5) answered
- [#92] SP-01 refusal checks pass from a run container after reboot

Serves: ADR-015 r7, R-01, SP-01

### P-62 · ci(platform): images for the server
**Owner:** Dulmina (M2) · **Size:** L · **Priority:** must · **Enabler**
**Start after:** S-04 · **Accept after:** F-01b

As the operator, every release has images that run on the server.

**Visible result:** The GitHub packages page lists the new images for both processor types.

**Build:** CI and the registry page, no product screen.

How to test:
1. Merge to `main`: new images appear.
2. Pull one on the ARM server: it starts.
3. The runner image compiles the sample repository there.

Replaces: #106 (T-P-026), #123 (T-SP-05b)

Original acceptance:
- [#106] Images for both arches appear in the registry for a `main` push
- [#106] A `v0.1.0` tag produces `v0.1.0` images
- [#123] Image builds and compiles on arm64

Serves: ADR-011, ADR-012, ADR-015 r1, ADR-030 r7.4, SP-05

### P-63 · chore(platform): open the hosted product over HTTPS
**Owner:** Dulmina (M2) · **Size:** L · **Priority:** must · **Enabler**
**Start after:** P-62 · **Accept after:** P-61, P-62, P-65

As a user, I can open ChainOps on the internet.

**Visible result:** The hosted address opens the sign-in page with a valid certificate.

**Build:** existing screens, now on the server.

How to test:
1. Open the address: the certificate is valid and sign-in works.
2. Run the core flow there: push, run, approve, deploy locally, see the contract.
3. The hostile repository checks pass there too.

Notes:
- A restore from backup is tested in P-64.
- The hosted address is a placeholder until the lead chooses one.

Replaces: #121 (T-P-029), #262 (T-INT-013)

Original acceptance:
- [#121] Hosted health endpoint answers over HTTPS
- [#121] A restore from backup succeeds on a scratch database
- [#262] Core flow passes on the VPS; SP-09 checks pass on the VPS

Serves: ADR-006, ADR-012, HO, R-01, R-03

### P-64 · docs(platform): back up, restore and redeploy
**Owner:** Dulmina (M2) · **Size:** M · **Priority:** should · **Enabler**
**Start after:** P-63 · **Accept after:** P-63

As the operator, I can recover the hosted product.

**Visible result:** A restored copy opens with yesterday's data.

**Build:** backups and a runbook, no screen.

How to test:
1. Restore last night's backup to a scratch database: the data is there.
2. A second person redeploys with the runbook only.
3. Roll back to the last version with the runbook.

Notes:
- Also takes the restore test from #121.

Replaces: #137 (T-P-030), #122 (T-SP-04b)

Original acceptance:
- [#137] A second team member follows it to redeploy without help
- [#122] Active time near scenario N2 recorded; Neon dev usage rules written

Serves: ADR-006, ADR-008, ADR-012, HO, SP-04

### P-65 · feat(m5): invite-only sign-up when hosted
**Owner:** Fazreen (M5) · **Size:** L · **Priority:** must
**Start after:** P-05 · **Accept after:** P-05

As the operator, only invited people can join the hosted product.

**Visible result:** Hosted sign-up says an invitation is needed.

**Build:** Screen: closed sign-up state. API: sign-up mode and limits. Data: configuration; password hashing speed measured on the server.

Figma: 6290:39780

How to test:
1. With hosted mode on, sign up without an invitation: refused with a clear message.
2. With an invitation it works.
3. Try many times quickly: the limit message appears.

Notes:
- The closed state has no own frame: use the sign-up frame, and Kaveesha checks it.

Replaces: #152 (T-M5-044), #78 (T-SP-11)

Original acceptance:
- [#152] Hosted mode refuses open sign-up when configured
- [#78] ≤ ~0.5 s per hash recorded or new parameters proposed

Serves: ADR-019 r4, ADR-019 r8, IMP-S-015, OQ-10, SP-11

### P-66 · docs(platform): release v0.2.0
**Owner:** Trishan (M1) · **Size:** S · **Priority:** must · **Enabler**
**Start after:** F-17 · **Accept after:** P-63

As the team, the full product is released.

**Visible result:** The v0.2.0 release page is on GitHub with its notes.

**Build:** release notes, demo script and tag.

How to test:
1. Every other module sign-off is closed.
2. Click every menu item: no placeholder page opens.
3. Someone who did not write it runs the demo script.
4. Anything cut is hidden and listed in the notes.

Notes:
- Accept only after TM10 to TM18 are signed off. Also finishes the coverage part of #297.

Replaces: #298 (T-INT-015)

Original acceptance:
- [#298] Tag `v0.2.0` on `main`; demo run by a second member

Serves: v0.2.0

### TM19-GATE · module sign-off
Tester: someone who did not build it. Record commit, tester, date and result.

- [ ] The hosted smoke test passes on the VPS (or the team records the localhost fallback). (P-63)
- [ ] A clean clone passes every earlier gate.
- [ ] No placeholder page is reachable from the menus.
- [ ] Tag v0.2.0.

## Old issues without a ticket here

| Issue | What happens |
|---|---|
| #24 | Old mock-up of the deploy flow. Replaced by F-08 and F-09. |
| #49 | Sidebar. Built in #103 (PR #346); its pages come with their own tickets. |
| #58 | Artifact APIs. Replaced by F-03a and F-03b. |
| #407 | Small clean-up chore. Stays open; take it at any time. |
