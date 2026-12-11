# ChainOps — post-demo tickets, TM10 to TM19 (PROPOSED, 11 Dec 2026)

Full product v0.2.0 on Thu 31 Dec. Sign off modules in the order listed; TM14 is last.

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

