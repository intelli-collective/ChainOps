# P1-Modules — Phase 1 decision discovery for modules M1–M5

Sub-agent output for Phase 1 ("modules" scope). Before Gate 1: no ADRs, schemas or contracts are written here. These are decision items only.

Status legend: **DECIDED** (source cited) · **PROPOSED** (this file's recommendation, awaiting owner/lead) · **ASSUMPTION** (says what changes if wrong) · **OPEN** (linked question).

Terms used in this file:
- **NOW item**: a question that must be settled in the pack before coding (master prompt §2.1 rules #1–#6).
- **LATER item**: a module-internal question for the module's Deferred Decisions Backlog. The format follows master prompt §6.4.
- **RCR candidate**: a place where S-REQ text conflicts with an owner decision (S-DEC2/S-CTX) or with a NOW recommendation, and the 2 Dec reconciliation did not fix it. It may need a Requirement Change Request (RCR) at a gate.
- **Handed to other areas**: questions owned by the other Phase 1 sub-agents: IMP-X (platform conventions), IMP-D (shared tables and enums), IMP-C (cross-module contracts), IMP-S (security).

---

## Summary

- **Scope covered:** all 5 modules, 354 FR records (M1 83, M2 59, M3 70, M4 49, M5 93), 78 features and every OPEN record in `11-Audit-and-Reviews/Canonical-Open-Decisions.csv` for M1–M5. Each module section has a requirements index, a decision-register walk, a feature-blocker walk, a state-machine list (incl. D-STATE-001…009), NOW items, LATER items, hand-offs and RCR candidates.
- **Item count:** 42 NOW items (M1 12, M2 8, M3 8, M4 8, M5 6); 21 need an owner decision. 89 LATER items (M1 22, M2 16, M3 21, M4 14, M5 16).
- **DECIDED (constraints, not items):** pg-boss on PostgreSQL, owned by M1 (DEC-M1-001 partly, CF-03); `main` is the default, trigger and release branch (DEC-M1-009 partly, DEC-M4-005/DEC-M2-011 in principle); Local = Hardhat account #0 at `hardhat-node:8545` (DEC-M1-011 partly); re-run = new run on the same commit with the latest saved config (DEC-M1-012 partly); repository can't change (DEC-M1-019); "Who can deploy" replaced by read-only Deployment rules (DEC-M1-020); watcher start per environment setting, default on (DEC-M1-007, C-04); one decision per run (DEC-M4-006/DEC-M5-008 for MVP, F7-D); self-approval option, run-approver list and "Require human approval" (DEC-M4-009/010/011, product behaviour only); approval is run-level for every target (DEC-M4-008, DEC-M2-002 confirmed interpretation); archive/restore (DEC-M5-013, BR-023); organization ownership rules (DEC-M5-014, BR-024); Owner/Admin create projects and the creator becomes PM (DEC-M5-002/007).
- **Assumed:** S-CTX and S-DEC2 match the master prompt §1.3 summary and the Reconciliation-Log (I could not read them, see below). Proposed numeric values (limits, thresholds, timeouts) are starting points to confirm in week-1 spikes.
- **Couldn't do:** read S-CTX/S-DEC2 directly. The brief says to use the Projects tool `project_read`, but this sub-agent has no Projects tool. I used the master prompt §1.3 and `13-Reconciliation-2026-12/Reconciliation-Log.md` instead. I did not open Figma (S-FIG). Module statements about Figma come from S-REQ's Figma evidence files only.
- **Readiness CSV gap:** `09-Verification/Final-Feature-Readiness.csv` holds only the 17 M1 rows. For M2–M5 I walked the blockers in `FINAL-IMPLEMENTATION-READINESS.md` instead. That file has all 78 features.
- **Top 5 items needing the owner:**
  1. **IMP-M3-001**: the watcher poll interval and the Neon free plan. FR-M3-012 asks for a 2-second poll through the shared queue. A database that is always awake uses about 180 CU-hours a month, but the Free plan allows 100. This is an RCR candidate.
  2. **IMP-M4-001**: approval state names, and what happens when a human rejects an auto-approved Local run (DEC-M4-011). M1, M2, M4 and M5 all read these state names.
  3. **IMP-M5-002 and IMP-M5-003**: what project deletion means (M5.4.F03 is BLOCKED), and what organization deletion removes when runs, audit and Registry records are immutable.
  4. **IMP-M3-006**: transaction-rule evidence and whether internal calls are covered (M3.6.F03 is BLOCKED).
  5. **IMP-M2-004 with IMP-M5-004**: who assigns the Registry version, the supersession "family" key, and what one "release" means for the report and dashboard.
- **RCR candidates found:** 14 in total (see each module). Four of them are conditional: they apply only if the owner picks a certain option (RCR-cand-M1-b, M3-c, M4-c, M5-c). The biggest are FR-M3-012 (2-second polling through the queue) and some M2/M4 texts that still say "PM approval" or "PM other than the initiator". RC-01/RC-02/RC-04 changed those rules, but the reconciliation missed these texts. In M2/M3, some texts still say the watcher start is "mandatory" and use a watcher state called "Failed". RC-11/RC-12 changed that too.

---

## Items

Items are grouped by module below (## M1 … ## M5). Each module section has, in this order:
1. Requirements index (for the module CLAUDE.md, master prompt §3.5).
2. Decision-register walk: every OPEN, PARTLY RESOLVED or ALIAS DEC/GAP record and where it went.
3. Feature-blocker walk: every feature's remaining blockers and where they went.
4. State machines, with S-REQ's exact state names and the name conflicts.
5. NOW items (IMP-Mx-0xx).
6. LATER items (LATER-Mx-0xx, master prompt §6.4 format).
7. Handed to other areas.
8. RCR candidates.

---

## M1 — Pipeline & Execution (owner: Trishan, team lead)

### M1 requirements index
- **FR range:** FR-M1-001 … FR-M1-083 (83). **BR:** BR-003, BR-004, BR-010 (also BR-006/007 consumed, BR-023 archive effects).
- **Features (17):** M1.1.F01–F02 (GitHub), M1.2.F01–F02 (configuration, build variables), M1.3.F01–F03 (triggering), M1.4.F01–F03 (execution), M1.5.F01–F02 (artifacts), M1.6.F01–F03 (environments, wallets, signer), M1.7.F01–F02 (queue, orphan cleanup).
- **ACs:** AC-M1.1.F01 … AC-M1.7.F02 (17 sections, 72 bullets) + 6 integrated scenarios.
- **Main S-REQ references:** `02-Modules/M1-Pipeline-and-Execution/` (Requirements, Workflows "Confirmed independent state models", Data-Contracts, Interface-Contracts IF-M1-*, Open-Decisions, Acceptance-Criteria, Development-Units DU-M1-001…007, Submodules/*/M1.x.Fyy.md); `08-Diagrams/State-Machines/D-STATE-001`; `FINAL-OPEN-DECISIONS.md §M1`; `FIGMA-CHANGES-REQUIRED.md` (F1, F4, F5, DS-04, DS-05).

### M1 decision-register walk
| Record | Status in S-REQ | Classified as |
|---|---|---|
| DEC-M1-001 | PARTLY RESOLVED (pg-boss decided) | Decided part = constraint. NestJS confirmation and pg-boss version pin: handed to IMP-X |
| DEC-M1-002 | OPEN | NOW **IMP-M1-005** (values). IMP-S owns how the limits are enforced |
| DEC-M1-003 | OPEN | NOW **IMP-M1-003** |
| DEC-M1-004 (alias DEC-M4-001) | OPEN | Handed to IMP-C (M1→M4 stage contract) |
| DEC-M1-005 (alias of DEC-M5-009) | OPEN | Handed to IMP-C |
| DEC-M1-006 | OPEN | Handed to IMP-S (key hierarchy) |
| DEC-M1-007 | RESOLVED (C-04) | Decided. Handoff payload goes to IMP-C |
| DEC-M1-008 (alias of DEC-M5-002) | RESOLVED | Decided |
| DEC-M1-009 | PARTLY RESOLVED | NOW **IMP-M1-007** (repositories whose default isn't `main`) |
| DEC-M1-010 (alias of DEC-M5-001) | OPEN | Handed to IMP-S (the "Yes*" Owner/Admin scope) |
| DEC-M1-011 | PARTLY RESOLVED | Wallet history part → NOW **IMP-M1-010** |
| DEC-M1-012 | PARTLY RESOLVED | Queued-run binding → NOW **IMP-M1-004** |
| DEC-M1-013 | OPEN | NOW **IMP-M1-006** |
| DEC-M1-014 | OPEN | NOW **IMP-M1-008**. Orphan sweeper mechanics → IMP-S |
| DEC-M1-015 | OPEN | NOW **IMP-M1-011** (permission + snapshot). Masking algorithm → IMP-S |
| DEC-M1-016 | OPEN | Handed to IMP-S (HMAC, raw body, replay) and IMP-X/IMP-C (delivery→run→enqueue in one transaction, outbox). Delivery-result vocabulary → LATER-M1-004 |
| DEC-M1-017 | OPEN | NOW **IMP-M1-009** |
| DEC-M1-018 (alias GAP-M1-008) | OPEN | NOW **IMP-M1-010** |
| DEC-M1-019, DEC-M1-020 | RESOLVED / DECIDED | Decided |
| GAP-M1-007, GAP-M1-009 | fixed in design | Decided (design). Backend save feedback → LATER-M1-002 |

### M1 feature-blocker walk
| Feature | Remaining blockers (S-REQ) → where they went |
|---|---|
| M1.1.F01 | App permissions, callback validation, replay → IMP-S. Setup page access → IMP-S (DEC-M5-001). Manifest/tunnel UI → LATER-M1-017 |
| M1.1.F02 | Creation actor → decided (DEC-M5-002). Non-main default branch → IMP-M1-007. Reconnect/access state machine → IMP-M1-012 + LATER-M1-018 |
| M1.2.F01 | Command/root/version validation → LATER-M1-001. Queued-run binding → IMP-M1-004. Concurrent save → IMP-M1-004 + LATER-M1-002 |
| M1.2.F02 | CRUD permission → IMP-M1-011. Masking → IMP-S. Snapshot → IMP-M1-011. Encryption → IMP-S |
| M1.3.F01 | Default branch → IMP-M1-007. Creation rollback if scheduling fails → IMP-C (M5→M1). Creator role → decided |
| M1.3.F02 | Signature/raw body → IMP-S. Delivery response → IMP-X/LATER-M1-004. Branch delete/non-push → LATER-M1-005. Atomic delivery/run/enqueue → IMP-X/IMP-C. Pusher matching → IMP-M1-009 |
| M1.3.F03 | Branch/commit query and pagination → LATER-M1-003. Binding time → IMP-M1-004 |
| M1.4.F01 | Limits/retry count → IMP-M1-005. Node image → IMP-S (runner image). M4 invocation → IMP-C. Policy→outcome mapping → IMP-M1-002. Cleanup failure/orphan schedule → IMP-M1-008 + IMP-S |
| M1.4.F02 | Execution/stage status values → IMP-M1-001. Live transport → IMP-X (+LATER-M1-007). Stale-run detection → IMP-M1-008 + LATER-M1-009. Retries vs evidence → IMP-M1-008 |
| M1.4.F03 | Re-run config → decided. Allowed origin states, cancel race → LATER-M1-010 |
| M1.5.F01 | SHA-256 input, mock classification, retention → IMP-M1-006. Storage failure mapping → IMP-M1-006 + LATER-M1-012 |
| M1.5.F02 | Artifact view permission → IMP-C (permission catalogue). Columns/download/missing file → LATER-M1-011 |
| M1.6.F01 | Owner/Admin/PM scope → IMP-S (DEC-M5-001). Confirmations fixed 1/2 → decided (§1.3). Connection-status enum and chain-ID check → IMP-M1-012. Test connection → LATER-M1-013 |
| M1.6.F02 | Encryption/custody → IMP-S. Local exception → decided. Replace key with pending → IMP-M1-010. Backup/recovery → IMP-S. Warning cadence → LATER-M1-014 |
| M1.6.F03 | tx/result/error schema, caller authentication, idempotency → IMP-C + IMP-S. Memory lifetime → IMP-S |
| M1.7.F01 | Framework → IMP-X. Payloads, leases, retry, exhaustion → IMP-X (job conventions) |
| M1.7.F02 | Orphan schedule, labels → IMP-S. Reconciliation algorithm → IMP-M1-008. Budgets → IMP-M1-005 |

### M1 state machines (S-REQ names)
| Machine | States (exact S-REQ names) | Source | Conflict / gap |
|---|---|---|---|
| Run execution (D-STATE-001) | Queued → Running ("worker starts"). Cancel allowed in both. Terminal execution value **undefined** | D-STATE-001, FR-M1-032 | Gap → IMP-M1-001 |
| Run outcome | Passed, Policy blocked, Compile failed, Test failed, Cancelled, Execution error (set once) | FR-M1-044/045 | Install failure → IMP-M1-003. Review required mapping → IMP-M1-002 |
| Stage | Checkout, Build, Test, Slither, Policy, Cleanup (order). Stage status values **undefined** | FR-M1-040, Workflows | Gap → IMP-M1-001 |
| Policy result (M4-owned, projected) | Allowed, Review required, Blocked | FR-M1-038, D-STATE-009 | — |
| Approval (M4-owned, projected) | "Not needed, Pending, Approved, Rejected" (M1 Workflows table) | M1 Workflows | **Conflict** with D-STATE-002 "Pending Approval / Approved / Rejected / Approved automatically (Local only)" → IMP-M4-001 |
| GitHub/project connection | Disconnected (+ Reconnect action). The other values are not named | FR-M1-012 | Gap → IMP-M1-012 |
| Artifact | Kind: Deployable, Test only. No status | FR-M1-055 | — |
| Webhook delivery result | Not named. Must include "Project archived" (FR-M5-090) | FR-M1-027 | LATER-M1-004 |
| Environment connection | Not named ("unreachable" appears in the Figma sample) | M1.6.F01 | Gap → IMP-M1-012 |
| Deployer wallet | created_at / replaced_at only | Data-Contracts | IMP-M1-010 |

### M1 NOW items

### IMP-M1-001 — What are the run execution status and stage status values?
Serves: FR-M1-032, FR-M1-040, FR-M1-043, FR-M1-044, FR-M1-045, FR-M1-046, FR-M1-049, FR-M1-050, AC-M1.4.F01, AC-M1.4.F02
Options: A) Two fields. `status` = Queued | Running | Finished. `outcome` = the six S-REQ outcomes, empty until decided. Stage status = Pending | Running | Passed | Failed | Skipped | Cancelled. B) One field mixing execution and outcome (Queued, Running, Passed, …). C) Option A plus extra execution states (Cancelling, Cleaning up).
Trade-offs: A keeps "execution, outcome, policy and approval are independent" (FR-M1-049) and fills the D-STATE-001 gap with one new word ("Finished"). B is simpler to query, but mixes dimensions and breaks the "outcome set once" model. C shows more detail but adds states that other modules must handle.
Recommendation: A, because it adds the fewest new names and matches D-STATE-001. Rules (PROPOSED): (1) `outcome` is written once, when it is decided (failure, cancel, timeout or policy result), using a compare-and-set where `outcome` is empty. (2) Cleanup runs after that. `status` becomes Finished after the Cleanup attempt. (3) A Cleanup failure never changes `outcome`; it triggers the orphan sweeper. (4) Cancel while Queued → outcome Cancelled, all stages Skipped, status Finished. (5) Other modules decide on `outcome` only, never on `status`.
Cross-module impact: M4 writes the Slither/Policy stage results through an M1 interface (IMP-C). M2 eligibility needs outcome = Passed. M5 dashboard shows status and outcome. Archive cancels Queued/Running runs (BR-023).
Scope: NOW (rule #2: state names read by M2, M4, M5)
Needs owner decision: No (proceeding with the recommendation unless the owner objects; final enum recorded by IMP-D)
Status: Proposed
Labels: PROPOSED names "Finished", "Pending", "Skipped" (not in S-REQ; D-STATE-001 says the terminal enum is undefined).

### IMP-M1-002 — How do policy results and stage failures map to the run outcome?
Serves: FR-M1-038, FR-M1-041, FR-M1-042, FR-M1-044, FR-M4-003, FR-M4-018, FR-M4-019, FR-M4-020, FR-M4-036, BR-005, AC-M4.3.F02-01…05
Options: A) Allowed → Passed. Review required → Passed (policy result keeps "Review required" and its reason). Blocked → Policy blocked. A Slither or policy-evaluator failure, missing evidence or a timeout → Execution error. B) Review required becomes a new outcome (needs an RCR). C) Review required → Policy blocked until someone approves (contradicts FR-M4-019).
Trade-offs: A keeps the six S-REQ outcomes and lets Review-required runs enter Approvals (FR-M4-019) and later deploy (FR-M2-006 requires Passed). B adds a seventh outcome to every consumer. C breaks routing.
Recommendation: A. Precedence: the first failing ordinary stage decides (Checkout/platform → Execution error; install/compile → Compile failed per IMP-M1-003; Test → Test failed; Slither failure → Execution error; Policy Blocked → Policy blocked). An exceeded time/CPU/memory limit → Execution error (FR-M1-041). A Cleanup result never changes the outcome.
Cross-module impact: M4 must return its result in the shape this mapping needs (IMP-C). M2 gate. M4 approval queue entry. M5 dashboard and notifications.
Scope: NOW (rule #1, #2)
Needs owner decision: No (follows from FR-M1-044 and FR-M4-019)
Status: Proposed
Labels: none.

### IMP-M1-003 — What outcome does a dependency install failure get? (DEC-M1-003)
Serves: FR-M1-035, FR-M1-044, DEC-M1-003, AC-M1.4.F01
Options: A) Keep the S-REQ baseline: install failure → Compile failed, and the Build stage summary says "dependency install failed". B) Add a new outcome "Install failed". C) Execution error.
Trade-offs: A needs no requirement change and no new enum value, but the outcome name is less precise (the log and summary carry the detail). B is clearer for users, but changes a shared enum (dashboard, notifications, M2 filters) and needs an RCR. C mixes a user code problem with platform faults.
Recommendation: A, because the baseline already says this and the outcome enum is shared.
Cross-module impact: shared outcome enum (M2, M4, M5).
Scope: NOW (rule #2)
Needs owner decision: No (keeps the baseline; the owner can ask for B)
Status: Proposed
Labels: none.

### IMP-M1-004 — When does a queued run bind to its pipeline configuration version? (DEC-M1-012)
Serves: FR-M1-015, FR-M1-016, FR-M1-051, BR-003, DEC-M1-012, AC-M1.2.F01, AC-M1.4.F03
Options: A) Bind when the run is created (trigger time): `config_id` is set on insert and never changes. B) Bind when a worker claims it (Queued → Running). C) Bind at creation, but re-bind if the config changes before the run starts.
Trade-offs: A is reproducible, simple and matches "a re-run uses the latest saved config" (that choice is also made at creation). B uses newer settings for long queues, but the run record changes while Queued. C is the most complex.
Recommendation: A. Concurrent saves: a version number unique per project (next = max+1). A conflicting save fails and is retried; nothing is lost. The policy version is bound at evaluation time (IMP-M4-003). That is a different rule, so write both down to avoid confusion.
Cross-module impact: M4 review shows the config version. M5 report. M4 policy-binding rule must be stated next to this one.
Scope: NOW (rule #6: expensive to change once runs exist; rule #2 consistency with M4)
Needs owner decision: No
Status: Proposed
Labels: none.

### IMP-M1-005 — What are the run limits, log budget, retry count and artifact retention? (DEC-M1-002)
Serves: FR-M1-041, FR-M1-046, FR-M1-075, FR-M1-076, DEC-M1-002, AC-M1.4.F01, AC-M1.7.F02
Options: A) One set of limits for each instance, set in instance configuration, with two profiles (local, hosted) and the PROPOSED defaults below. B) Per-project limits editable by the PM. C) No defaults; each install must set them.
Trade-offs: A is simple and fits a shared hosted VPS that runs other people's code. B adds settings UI and lets the hosted instance be abused. C breaks first-run experience. S-REQ says "do not invent numerical defaults", so the numbers must be approved, not assumed.
Recommendation: A. PROPOSED starting values, to confirm in the week-1 sandbox spike:

| Limit | Local profile | Hosted profile |
|---|---|---|
| Total run time | 20 min | 15 min |
| CPU / memory | 2 CPU / 4 GB | 1 CPU / 2 GB |
| Processes / workspace disk | 512 / 2 GB | 256 / 1 GB |
| Log cap | 5 MB per stage (truncate with a marker) | same |
| Concurrent runs per instance | 2 | 1 |

Other rules: no automatic re-run after a run reached Running (outcome set once). Queue-level retry is allowed only before Running, up to 3 times. Artifacts are kept for the life of the project; no automatic deletion in MVP.
Cross-module impact: the Slither timeout sits inside these limits (M4). M5 shows durations. IMP-S enforces them in the container. Figma F4 "Retried 3 times" must be removed.
Scope: NOW (rule #3: running untrusted code; rule #5: sprint-1 sandbox needs numbers)
Needs owner decision: Yes (hosted VPS cost and capacity; limits users will see)
Status: Open
Labels: ASSUMPTION: the hosted VPS has enough capacity for 1 concurrent run of this size (CPU architecture is still OPEN in the progress log). If smaller, lower the hosted profile.

### IMP-M1-006 — What exactly does the artifact SHA-256 cover, how is Kind decided, and how long are files kept? (DEC-M1-013)
Serves: FR-M1-052, FR-M1-053, FR-M1-054, FR-M1-055, FR-M1-056, FR-M2-004, FR-M2-024, BR-004, DEC-M1-013, AC-M1.5.F01
Options (fingerprint): A) SHA-256 of the exact bytes of the stored ChainOps artifact file (one JSON file per contract, written once by M1). B) SHA-256 of the creation bytecode only. C) SHA-256 of a canonical JSON form (RFC 8785).
Options (Kind): A) Path rule: Test only when the source path is under `test/`, `contracts/test/` or `contracts/mocks/`, or the file or contract name contains `Mock`, or the file ends `.t.sol`. Otherwise Deployable. Contracts with empty creation bytecode (interfaces, abstract) are not stored as artifacts. B) A list of deployable contracts in the pipeline config. C) Rule A plus a later override list.
Trade-offs: Fingerprint A is the simplest and covers ABI + bytecode + metadata. M2 must recompute it with the same shared helper on the same stored bytes. B leaves the ABI unprotected, but constructor encoding depends on the ABI. C is robust, but two modules need a canonicalizer. Kind A needs no user input but can misclassify. B is exact but adds setup work.
Recommendation: fingerprint A (lowercase hex, 64 chars) computed by one shared helper. Kind C (rule A now; override list as LATER-M1-024). Retention: keep artifact files for the life of the project, including archived projects. Physical deletion happens only through the project or organization deletion policy (IMP-M5-002/003). A failed file copy or hash → no artifact record and the run → Execution error (never a half-written deployable artifact).
Cross-module impact: M2 rechecks the fingerprint before signing and refuses Test only. M3 decodes with the ABI. M4 reviews. M5 report shows the fingerprint and Kind.
Scope: NOW (rule #1, #3 integrity check before signing)
Needs owner decision: Yes (the Kind rule decides what users can deploy)
Status: Open
Labels: ASSUMPTION: Hardhat artifacts give the source path and contract name needed for rule A (verify in the runner spike).

### IMP-M1-007 — What happens for repositories whose GitHub default branch isn't `main`? (DEC-M1-009)
Serves: FR-M1-008, FR-M1-009, FR-M1-014, FR-M1-021, FR-M4-023, DEC-M1-009, DEC-M4-005, AC-M1.3.F01
Options: A) The release, trigger and first-run branch is always the literal `main`. The repository picker checks that `main` exists. If it doesn't, project creation is blocked with a clear message. The GitHub default branch is shown read-only for information. B) Use the repository's GitHub default branch as the release branch. C) Allow creation without `main`, so the project has no first run and no deployable runs until `main` exists.
Trade-offs: A matches the 30 Nov decision and keeps M4/M2 rules on one literal name, but rejects some repositories. B changes the decided `main` rule (needs the owner). C creates confusing empty projects.
Recommendation: A, because `main` is DECIDED as the release branch and M4/M2 rely on it.
Cross-module impact: the M5 creation wizard shows the block. M4 approval eligibility ("release branch `main`"). M2 eligibility.
Scope: NOW (rule #1; blocks the sprint-1 wizard)
Needs owner decision: Yes (product scope: which repositories are supported)
Status: Open
Labels: none.

### IMP-M1-008 — How is a run recovered after a worker crash or restart? (DEC-M1-014)
Serves: FR-M1-039, FR-M1-045, FR-M1-046, FR-M1-075, FR-M1-076, DEC-M1-014, AC-M1.7.F02, AC-M1.4.F02
Options: A) Never resume. A run whose worker lease is lost while Running gets outcome Execution error (reason "worker interrupted"). The orphan sweeper removes its container. Queued runs are claimed again normally. B) Resume from the last completed stage on another worker. C) Execute the whole run again under the same run ID.
Trade-offs: A is simple, honest and keeps "outcome set once". The user must re-run, which costs one click. B is hard: the container is gone, so the workspace is lost. C rewrites evidence and breaks immutability.
Recommendation: A. The terminal write is a compare-and-set (`outcome` empty and status Running). Cleanup is idempotent (remove the container by label and ignore "not found"). A late result from a stale worker is dropped. "Run failed" is announced once, through the outbox (IMP-X).
Cross-module impact: M4 Slither/Policy results from an interrupted run are kept as evidence and do not change the outcome. M5 gets one notification.
Scope: NOW (rule #2, #6)
Needs owner decision: No
Status: Proposed
Labels: the orphan sweeper schedule and container labels are IMP-S.

### IMP-M1-009 — Which outcomes trigger "Run failed", and how is a GitHub pusher matched to a ChainOps user? (DEC-M1-017)
Serves: FR-M1-083, FR-M5-070, DEC-M1-017, AC-M1.4.F02
Options (qualifying outcomes): A) Compile failed, Test failed, Execution error and Policy blocked. B) A without Policy blocked. C) Every non-Passed outcome, including Cancelled.
Options (matching): A) Match the push's pusher e-mail (case-insensitive, normalized) to a member of that project. If there is no match, no personal notification is sent (the run still shows the GitHub author). B) Users enter their GitHub login in their profile. C) Notify project PMs when there is no match.
Trade-offs: Outcome A tells people about the result that blocks release. Cancelled is excluded because the person who cancelled already knows. Matching A needs no new profile field, but e-mails may differ between GitHub and ChainOps. B is more reliable but adds an unverified, self-claimed field. C adds recipients that S-REQ doesn't name.
Recommendation: outcomes A. Matching A, limited to current project members (never notify outside the project). Manual runs notify the starter.
Cross-module impact: M5 resolves recipients and needs `pusherEmail` or `starterUserId` in the event payload (IMP-C).
Scope: NOW (rule #1)
Needs owner decision: Yes (who gets notified is a product choice)
Status: Open
Labels: ASSUMPTION: GitHub push payloads include a pusher e-mail. Check this in the webhook spike (IMP-S).

### IMP-M1-010 — Can a key be replaced while a deployment is pending, and what is kept of old wallets? (DEC-M1-018, DEC-M1-011)
Serves: FR-M1-064, FR-M1-065, FR-M1-068, FR-M1-071, FR-M1-082, FR-M2-038, BR-019, DEC-M1-018, DEC-M1-011, AC-M1.6.F02
Options: A) Refuse Replace key while any deployment attempt on that environment is Pending or Unknown (matches the Figma copy). The old key is kept encrypted as "retired" for audit, never used to sign again. B) Allow replacement and keep the old key usable for reconciliation only. C) Allow replacement and mark pending attempts Unknown.
Trade-offs: A is the simplest and safe. The user waits for reconciliation to finish. B is more flexible but the signer must handle two keys. C creates Unknowns on purpose.
Recommendation: A. Wallet history: one row per generated wallet with `replaced_at`, at most one active wallet per environment, the address kept forever. Local (account #0) has no Replace key (DECIDED). Leftover test ETH is moved by hand (as the Figma copy says).
Cross-module impact: the M2 attempt states (IMP-M2-001) are read by M1 before replacement. The signer interface refuses retired keys (IMP-C/IMP-S). Audit "Key replaced".
Scope: NOW (rule #1, #3: signing and keys)
Needs owner decision: Yes (FIGMA F1 "pending team confirmation")
Status: Open
Labels: what happens to the retired key at org/project deletion → IMP-M5-003.

### IMP-M1-011 — Who manages build variables, and when are their values read? (DEC-M1-015)
Serves: FR-M1-017, FR-M1-018, FR-M1-019, FR-M1-020, DEC-M1-015, AC-M1.2.F02
Options (permission): A) PM and Developer create, edit and delete (same as pipeline configuration). Secret values are write-only and never shown again. B) PM only for secret variables, PM + Developer for non-secret ones. C) PM only for all.
Options (snapshot): A) Values are read when the run starts (Queued → Running). They are not versioned; the run records variable names, not values. B) Snapshot at trigger time. C) Version them with the pipeline config.
Trade-offs: Permission A is consistent and simple. Any Developer can already push code that prints a secret, so restricting edits adds little secrecy. B protects against a Developer replacing a secret value. Snapshot A is simple, but a change while a run is Queued takes effect. B/C need encrypted copies per run.
Recommendation: permission A, snapshot A. No reveal action, no import. Variable changes are audited as "Pipeline config changed" (PROPOSED detail; FR-M1-078 names only config changes).
Cross-module impact: the permission catalogue (IMP-C). Masking (IMP-S).
Scope: NOW (rule #3: secrets)
Needs owner decision: Yes (permission matrix row)
Status: Open
Labels: none.

### IMP-M1-012 — What are the connection status values for the GitHub connection, repository and environment, and how is the chain ID checked?
Serves: FR-M1-012, FR-M1-059, FR-M1-061, FR-M1-063, FR-M2-009, AC-M1.1.F02, AC-M1.6.F01
Options: A) Installation status Connected | Disconnected. Repository status Connected | Disconnected (+ last_error). Environment connection Reachable | Unreachable | Wrong chain | Not checked. Test connection and every deployment preflight compare the RPC chain ID with 31337 or 11155111. B) Free-text status. C) Only Connected/Disconnected for environments too.
Trade-offs: A gives M2/M3/M5 a closed set and catches a mis-pointed RPC (security: never sign for the wrong chain). B can't be relied on. C hides the wrong-chain case.
Recommendation: A.
Cross-module impact: M5 project header and Integrations page. The M2 wizard environment table (FR-M2-009). M3 watcher RPC errors.
Scope: NOW (rule #2, #3)
Needs owner decision: No
Status: Proposed
Labels: PROPOSED names.

### M1 LATER items

### LATER-M1-001 — Allowed Node versions and validation of root directory and commands
Serves: FR-M1-013, FR-M1-014 | Needed by: M1.2.F01, sprint 2
Constraints from NOW decisions: runner image (IMP-S) fixes which Node versions exist; config binding (IMP-M1-004)
Recommended starting option (non-binding): offer only the Node versions in the runner image (20 LTS default); root must be a relative path without `..`; commands up to 500 characters each.

### LATER-M1-002 — Feedback when saving a config, and the version-history view
Serves: FR-M1-015, GAP-M1-007 | Needed by: M1.2.F01 UI
Constraints from NOW decisions: config binding and unique version numbers (IMP-M1-004); API error format (IMP-X)
Recommended starting option (non-binding): "Saved as vN" toast; a history list with author, time and changed fields; read-only.

### LATER-M1-003 — Branch and commit lists for the manual run picker
Serves: FR-M1-029, FR-M1-030 | Needed by: M1.3.F03
Constraints from NOW decisions: GitHub token handling (IMP-S); pagination convention (IMP-X)
Recommended starting option (non-binding): read branches and the latest 30 commits per branch from GitHub using an installation token; no caching.

### LATER-M1-004 — Result values for webhook deliveries and the "Recent webhook events" list
Serves: FR-M1-024, FR-M1-025, FR-M1-027, FR-M5-090 | Needed by: M1.3.F02
Constraints from NOW decisions: webhook verification and replay window (IMP-S); one-transaction delivery→run→enqueue (IMP-X/IMP-C)
Recommended starting option (non-binding): result = Run created | Duplicate | Ignored branch | Ignored event | Invalid signature | Repository disconnected | Project archived; keep the last 100 per repository.

### LATER-M1-005 — Handling branch-delete and non-push events
Serves: FR-M1-025, FR-M1-026 | Needed by: M1.3.F02
Constraints from NOW decisions: delivery result values (LATER-M1-004)
Recommended starting option (non-binding): record them as "Ignored event" and create no run.

### LATER-M1-006 — How "one run at a time per project" is enforced
Serves: FR-M1-028 | Needed by: M1.3.F02 / M1.4.F01
Constraints from NOW decisions: pg-boss conventions (IMP-X); recovery rule (IMP-M1-008)
Recommended starting option (non-binding): a pg-boss singleton/group key per project, plus a database check that no other run of the project is Running.

### LATER-M1-007 — Live refresh of run progress on run detail
Serves: FR-M1-043 | Needed by: M1.4.F02 UI
Constraints from NOW decisions: live-update transport (IMP-X; "polling first" per §1.3); Neon polling budget (IMP-X)
Recommended starting option (non-binding): the browser polls every 3 s while the run is Running and stops when it is Finished; no polling for finished runs.

### LATER-M1-008 — Log storage format, file path and how truncated logs are shown
Serves: FR-M1-043, FR-M1-047 | Needed by: M1.4.F01
Constraints from NOW decisions: log cap (IMP-M1-005); masking (IMP-S); file storage location (LATER-M1-012)
Recommended starting option (non-binding): one plain-text file per stage under `runs/<runId>/<stage>.log`; a truncation marker line.

### LATER-M1-009 — How often the stale-run check runs
Serves: FR-M1-046, FR-M1-076 | Needed by: M1.7.F02
Constraints from NOW decisions: recovery rule (IMP-M1-008); Neon compute budget (IMP-X)
Recommended starting option (non-binding): check at worker start and every 10 minutes while runs exist; no timer when nothing is Queued or Running.

### LATER-M1-010 — Cancel versus completion race, and which runs can be re-run
Serves: FR-M1-050, FR-M1-051, FR-M1-080 | Needed by: M1.4.F03
Constraints from NOW decisions: compare-and-set outcome (IMP-M1-001/008)
Recommended starting option (non-binding): the first terminal write wins; any Finished run can be re-run; a Running run can't be re-run.

### LATER-M1-011 — Artifact list columns, filters, downloads (JSON, build-info, ABI) and missing-file UX
Serves: FR-M1-058, GAP-M1-028 | Needed by: M1.5.F02
Constraints from NOW decisions: artifact read permission (IMP-C); export escaping (IMP-S)
Recommended starting option (non-binding): download the ABI and the artifact JSON; build-info later; show "file unavailable" with the stored fingerprint.

### LATER-M1-012 — Where artifact and log files are stored
Serves: FR-M1-053 | Needed by: M1.5.F01, sprint 2
Constraints from NOW decisions: hosting outline (IMP-X); M2/M3/M4 read files only through an M1 interface (IMP-C)
Recommended starting option (non-binding): a named Docker volume on the API/worker host (`/data/artifacts`, `/data/logs`), included in VPS backups.

### LATER-M1-013 — What "Test connection" checks, its timeout and how its result is shown
Serves: FR-M1-063, GAP-M1-031 | Needed by: M1.6.F01
Constraints from NOW decisions: status values and chain-ID check (IMP-M1-012)
Recommended starting option (non-binding): check chain ID, latest block number and wallet balance with a 5 s timeout; show each result.

### LATER-M1-014 — How often balances are read and low-balance alerts are repeated
Serves: FR-M1-067, FR-M1-069 | Needed by: M1.6.F02
Constraints from NOW decisions: notification event catalogue (IMP-C); Neon budget (IMP-X)
Recommended starting option (non-binding): read the balance on page view and after each deployment; notify once per crossing below 0.02 ETH.

### LATER-M1-015 — Which environment fields can be edited, RPC URL validation and environment deletion
Serves: FR-M1-059, FR-M1-062, FR-M1-081 | Needed by: M1.6.F01
Constraints from NOW decisions: RPC URL encryption (IMP-S); archive rules (IMP-C)
Recommended starting option (non-binding): network and chain ID are fixed after creation; https only for Sepolia; no deletion while deployments are Pending/Unknown.

### LATER-M1-016 — Run number assignment
Serves: FR-M1-051 | Needed by: M1.3.F01
Constraints from NOW decisions: ID format (IMP-X)
Recommended starting option (non-binding): a per-project counter incremented in the same transaction that creates the run; shown as "#n".

### LATER-M1-017 — GitHub install callback error and cancel screens; tunnel (smee/ngrok) setup guidance
Serves: FR-M1-001…FR-M1-007 | Needed by: M1.1.F01
Constraints from NOW decisions: callback validation (IMP-S)
Recommended starting option (non-binding): one error page with retry; the setup guide lives in the docs page.

### LATER-M1-018 — Reconnect flow screens
Serves: FR-M1-012 | Needed by: M1.1.F02
Constraints from NOW decisions: connection status values (IMP-M1-012)
Recommended starting option (non-binding): Reconnect sends the user to GitHub installation settings; the status is checked again on return.

### LATER-M1-019 — First run on an empty repository or one without commits
Serves: FR-M1-021, FR-M1-022 | Needed by: M1.3.F01
Constraints from NOW decisions: `main` must exist (IMP-M1-007)
Recommended starting option (non-binding): covered by the IMP-M1-007 block; no run is created.

### LATER-M1-020 — Format for recording tool and compiler versions
Serves: FR-M1-035, FR-M1-047 | Needed by: M1.4.F01
Constraints from NOW decisions: runner image pins (IMP-S)
Recommended starting option (non-binding): a JSON map of node, hardhat, solc (one per compiler config) and slither to version strings.

### LATER-M1-021 — Reading test pass/fail counts
Serves: FR-M1-036 | Needed by: M1.4.F01
Constraints from NOW decisions: none
Recommended starting option (non-binding): use the Mocha JSON reporter through Hardhat; if parsing fails, counts are empty and the outcome still follows the exit code.

### LATER-M1-022 — Build variable naming and validation; Kind override list
Serves: FR-M1-019, FR-M1-055 | Needed by: M1.2.F02 / M1.5.F01
Constraints from NOW decisions: Kind rule (IMP-M1-006); permissions (IMP-M1-011)
Recommended starting option (non-binding): names `^[A-Z_][A-Z0-9_]{0,63}$`, unique per project; an optional "deployable contracts" list in the pipeline config.

### M1 handed to other areas
- Backend framework confirmation; pg-boss version pin; job payload, retry, lease and exhaustion conventions (DEC-M1-001, M1.7.F01) → IMP-X.
- One transaction for delivery→run→enqueue; outbox for audit and notifications (DEC-M1-016 part) → IMP-X/IMP-C.
- Webhook HMAC on the raw body, delivery deduplication, replay window (DEC-M1-016 part) → IMP-S.
- Runner image, Node/solc handling, sandbox, network policy, log masking, orphan sweeper labels → IMP-S.
- Key encryption, master key, signer memory lifetime (DEC-M1-006, M1.6.F03) → IMP-S.
- `signTransaction` input/output/errors and the "only M2 worker" caller rule (M1.6.F03) → IMP-C + IMP-S.
- M1↔M4 Slither/Policy stage contract (DEC-M1-004 = DEC-M4-001) → IMP-C.
- Environment and wallet reads for M2/M3; artifact read and fingerprint recheck helper → IMP-C.
- First-run scheduling from M5 project creation and what happens if it fails (M1.3.F01) → IMP-C.
- Archive effects in M1 (cancel runs, ignore pushes, block deploys) → IMP-C (archive enforcement map).
- Audit and notification payloads (DEC-M1-005 = DEC-M5-009) → IMP-C.
- Owner/Admin "Yes*" scope for settings, environments and wallets (DEC-M1-010 = DEC-M5-001) → IMP-S.
- Live-update transport for run detail → IMP-X.

### M1 RCR candidates
- **RCR-cand-M1-a:** FR-M1-073 ("use pg-boss if backend Node.js, otherwise a jobs table") and AC-M1.7.F01 ("Node backend selects pg-boss; otherwise…") still state a condition that is now settled (pg-boss DECIDED, CF-03). Editorial fix: state pg-boss directly. Data-Contracts "jobs (if not pg-boss)" can be removed.
- **RCR-cand-M1-b:** FR-M1-074 says the shared queue carries "M3 watcher polling". If IMP-M3-001 picks a long-running watcher loop instead of a queue job per poll, FR-M1-074 needs the same change as FR-M3-012.

---

## M2 — Deployment & Registry (owner: Member 2)

### M2 requirements index
- **FR range:** FR-M2-001 … FR-M2-059 (59). **BR:** BR-006, BR-007, BR-008, BR-009, BR-010, BR-011, BR-012, BR-018, BR-019, BR-020, BR-022, BR-023 (archive refusal).
- **Features (8):** M2.1.F01–F03 (preparation), M2.2.F01–F02 (execution, confirmation), M2.3.F01 (history), M2.4.F01–F02 (Registry, contract evidence).
- **ACs:** one AC row per feature in `Acceptance-Criteria.md` (no line IDs) + failure-injection list.
- **Main S-REQ references:** `02-Modules/M2-Deployment-and-Registry/` (Requirements, Data-Contracts "Agreed lifecycle and uniqueness semantics", Interface-Contracts CAP-M2-*, Workflows FLOW-M2-001…006, Functional-Architecture status table, UI-Specification, Submodules/*); `08-Diagrams/State-Machines/D-STATE-003`, `D-STATE-004`; `FINAL-OPEN-DECISIONS.md §M2` and December additions; `FIGMA-CHANGES-REQUIRED.md` (DS-02, DS-04, DS-06, DS-10).

### M2 decision-register walk
| Record | Status in S-REQ | Classified as |
|---|---|---|
| DEC-M2-001 | OPEN | NOW **IMP-M2-001** |
| DEC-M2-002 (alias GAP-M4-001) | CONFIRMED INTERPRETATION (rejection veto); editorial formula clean-up OPEN | Decided. Editorial part → RCR-cand-M2-a |
| DEC-M2-003 | OPEN | NOW **IMP-M2-003**. Signer boundary → IMP-C/IMP-S |
| DEC-M2-004 | OPEN | LATER **LATER-M2-001**. The state names it uses are in IMP-M2-001 |
| DEC-M2-005 | OPEN | NOW **IMP-M2-004** |
| DEC-M2-006 | OPEN | NOW **IMP-M2-005** |
| DEC-M2-007 | OPEN | NOW **IMP-M2-008** |
| DEC-M2-008 (alias of DEC-M5-009) | OPEN | Handed to IMP-C |
| DEC-M2-009 | OPEN | NOW **IMP-M2-002** |
| DEC-M2-010 (alias of DEC-M1-007) | RESOLVED | Decided. Handoff payload → IMP-C |
| DEC-M2-011 (alias of DEC-M4-005) | RESOLVED IN PRINCIPLE | Decided (non-main never eligible) |
| DEC-M2-012 | OPEN | NOW **IMP-M2-002** |
| DEC-M2-013 | OPEN | NOW **IMP-M2-006** |
| GAP-M2-003 | OPEN design | LATER **LATER-M2-006** |
| GAP-M2-005 | OPEN design | Decided by DS-10 (remove "Verified"; the word means fingerprint integrity at most). No item |

### M2 feature-blocker walk
| Feature | Remaining blockers → where they went |
|---|---|
| M2.1.F01 | Run-list filter → LATER-M2-002. Non-main routing → decided. HTTP shape → IMP-X/LATER. Draft persistence → LATER-M2-002 (no drafts) |
| M2.1.F02 | ABI widgets and validation messages → LATER-M2-003. Payable value → IMP-M2-008 + LATER-M2-004. Environment status values → IMP-M1-012. Chain-ID/RPC mismatch → IMP-M1-012. Freeze timing → IMP-M2-002 |
| M2.1.F03 | Gas cap, fee form, payable inclusion → IMP-M2-008. Estimator library → IMP-X (blockchain client ADR). Estimate freshness → LATER-M2-005. Copy/faucet/RPC-error UI → LATER-M2-006 |
| M2.2.F01 | Shared payloads → IMP-C. Signed-tx return type → IMP-C. Idempotency, nonce, crash-safe send → IMP-M2-003. Status naming → IMP-M2-001. Fee-field serialization → IMP-X (wei as strings). Routes → LATER |
| M2.2.F02 | Submitted vs Pending → IMP-M2-001. Pending→Unknown timing → LATER-M2-001. Replacement/dropped and RPC retry budget → LATER-M2-001. Late receipt, reorg after confirmation → LATER-M2-012 |
| M2.3.F01 | Attempt creation boundary → IMP-M2-002. List filters/export → LATER-M2-007. Incomplete evidence, status history → LATER-M2-008. Deletion under project deletion → IMP-M5-002. Timestamps → IMP-X |
| M2.4.F01 | Version source and family key → IMP-M2-004. Reset detection and precedence → IMP-M2-005. Persistence failure → decided (sync-only retry) + IMP-M2-007. Project deletion → IMP-M5-002 |
| M2.4.F02 | Read contracts → IMP-C. Event preview size, staleness, no-watcher UI → LATER-M2-010. Report export → IMP-M5-004. ABI copy/download → LATER-M2-011 |

### M2 state machines (S-REQ names)
| Machine | States (exact S-REQ names) | Source | Conflict / gap |
|---|---|---|---|
| Deployment (D-STATE-003) | "Submitted / Pending" → Confirmed \| "Failed: reverted" \| Unknown | D-STATE-003 | **Conflict DEC-M2-001**: Submitted vs Pending → IMP-M2-001 |
| Deployment list/detail | List: Pending, Confirmed, Failed. Detail stages: Submitted, Confirming. Internal: "Unknown / Reconciliation Needed" | FR-M2-034, Functional-Architecture | Two labels for Unknown → IMP-M2-001 |
| Registry entry (D-STATE-004) | Active → Superseded; Active → "Local network reset". Data-Contracts store `active / superseded / reset` | D-STATE-004, Data-Contracts | Label vs stored-value casing → IMP-M2-007. Reset precedence → IMP-M2-005 |
| Registry sync | Sync Pending, Registered, Sync Failed | Data-Contracts, UI-Spec | Where it is stored → IMP-M2-007 |
| Watcher (as M2 sees it) | Six M3 states: Starting, Active, Lagging, Paused, Disconnected, Error | UI-Spec, FR-M3-009 | **Conflict**: Data-Contracts "Watcher: Starting, Active, Failed" and M2.4.F02 "Starting or Failed" → RCR-cand-M2-c. Summary → IMP-M2-006 |
| Transaction record | `transactions.status`: values not named | Data-Contracts | IMP-M2-001 |

### M2 NOW items

### IMP-M2-001 — What is the stored deployment status, and how do Submitted, Pending and Unknown relate? (DEC-M2-001)
Serves: FR-M2-030, FR-M2-032, FR-M2-034, FR-M2-035, FR-M2-036, FR-M2-037, FR-M2-038, FR-M5-090, BR-011, BR-019, DEC-M2-001, AC-M5.4.F03-A2
Options: A) Stored `status` = Pending | Confirmed | Failed | Unknown. While Pending, a `stage` = Queued | Submitted | Confirming. A Failed attempt has a `failure_reason` = Reverted | Blocked before signing | Signing failed | Dropped or replaced. The list shows Pending/Confirmed/Failed. Unknown is labelled "Unknown / Reconciliation Needed" and is never shown as Failed. B) Store Submitted as its own status next to Pending. C) Store only the three list statuses and keep Unknown as a flag.
Trade-offs: A follows FR-M2-034 exactly (list vs detail) and gives the archive check (BR-023 "Pending or Unknown") two plain values. B duplicates "waiting" states. C hides an important blocking condition in a flag.
Recommendation: A. Transitions: Pending(Queued) → Pending(Submitted) after broadcast; → Failed(Blocked before signing) if the worker recheck fails. Submitted → Confirming (successful receipt, not enough confirmations) → Confirmed. Submitted/Confirming → Failed(Reverted). Submitted/Confirming → Unknown when the result is unclear (LATER-M2-001 sets the timing). Unknown → Confirmed | Failed only through reconciliation. "Deployment submitted" stays a separate audit event (DEC-M2-001 next action).
Cross-module impact: M5 archive refusal (AC-M5.4.F03-A2). M1 Replace key guard (IMP-M1-010). M5 dashboard "latest deployment". IMP-D records the enum.
Scope: NOW (rule #2)
Needs owner decision: No (follows FR-M2-034)
Status: Proposed
Labels: PROPOSED names for the stages and failure reasons.

### IMP-M2-002 — When does a request become a deployment attempt, and can an attempt be edited or cancelled? (DEC-M2-009, DEC-M2-012)
Serves: FR-M2-012, FR-M2-026, FR-M2-041, FR-M2-043, FR-M2-046, DEC-M2-009, DEC-M2-012
Options: A) "Deploy now" → the server runs the preflight checks synchronously. If they fail, the user sees the reasons and nothing is stored. If they pass, the attempt is created as Pending(Queued), "Deployment requested" is audited and the job is queued. Attempts can't be edited. There is no cancel in MVP. B) Same as A, but cancel is allowed while stage Queued (→ Failed, reason "Cancelled"). C) Store every wizard submission as an attempt, including failed preflights.
Trade-offs: A is simple. The queue wait is seconds and there is no race with signing. It matches "constructor values cannot change" (FR-M2-012). B adds a race between cancel and signing. C fills history with noise and audit events for things that never happened.
Recommendation: A. A worker recheck failure ends the attempt as Failed with reason "Blocked before signing" (the attempt stays in history, FR-M2-043).
Cross-module impact: the M5 audit event "Deployment requested" is emitted at one point. M5 archive check.
Scope: NOW (rule #1: audit event timing; rule #2)
Needs owner decision: Yes (DEC-M2-012 is a product rule: no cancel in MVP)
Status: Open
Labels: none.

### IMP-M2-003 — How are nonces, signing, sending and crash recovery handled without ever creating a duplicate? (DEC-M2-003)
Serves: FR-M2-027, FR-M2-028, FR-M2-029, FR-M2-030, FR-M2-031, FR-M2-038, FR-M2-039, FR-M2-048, BR-010, BR-011, BR-019, DEC-M2-003, AC (M2.2.F01, M2.2.F02 rows)
Options: A) One submission in flight per environment wallet (queue singleton per environment). Steps: recheck → nonce = the wallet's pending transaction count → M1 signs → **store the signed raw transaction, its hash and nonce before broadcast** → broadcast → stage Submitted. After a crash, rebroadcast the same stored raw transaction (same hash), never re-sign. Idempotency anchor = deployment attempt ID. B) M2 keeps its own nonce counter per wallet in the database. C) Sign and broadcast in one step and reconcile only by searching the chain later.
Trade-offs: A is crash-safe and simple. One deploy at a time per environment is fine for a student platform. B is faster under concurrency but drifts from chain state (e.g. after a Local reset). C can't tell "never sent" from "sent", so it forces Unknown often.
Recommendation: A. If the node replies "already known" or "nonce too low" → reconcile by hash. If the hash is not found and the nonce is used by another transaction → Failed(Dropped or replaced). Never broadcast a second, different creation transaction while the attempt is Unknown (BR-019).
Cross-module impact: `signTransaction` must return the raw signed transaction and hash (IMP-C). Queue singleton key (IMP-X). M1 key replacement guard (IMP-M1-010).
Scope: NOW (rule #1, #3: signing; rule #6)
Needs owner decision: No (engineering; reviewed by IMP-S)
Status: Proposed
Labels: ASSUMPTION: the chosen blockchain client can compute the transaction hash from the signed raw bytes before broadcast (verify with the blockchain-client ADR, IMP-X).

### IMP-M2-004 — Who assigns the Registry version, and what is the supersession "family"? (DEC-M2-005)
Serves: FR-M2-049, FR-M2-051, FR-M5-020, FR-M5-064, BR-012, DEC-M2-005, AC (M2.4.F01 row)
Options (version): A) The system assigns a whole number per family (v1, v2, …) when the deployment is registered. B) The user types a version label in the wizard (free text or semver), which must be unique in the family. C) Read it from the repository (package.json version or a git tag).
Options (family key): A) project + environment + contract name. B) project + network + contract name. C) project + contract name (across networks).
Trade-offs: Version A needs no input and is always unique, but labels like "v1.4" (Figma sample) don't appear. B gives meaningful labels but adds a required field and a uniqueness error. C depends on repository conventions. Family A or B keeps Local and Sepolia histories separate (a Sepolia deploy shouldn't make the Local entry Superseded). C would mix them.
Recommendation: version A, with an optional display label added later. Family A (project, environment, contract name). There are only two environments per project, so A and B are almost the same; A is easier to explain.
Cross-module impact: M5 "latest release" and release report identity (IMP-M5-004). M3 watchers of Superseded entries (IMP-M3-003). Dashboard text.
Scope: NOW (rule #1: M5 report/dashboard depend on it)
Needs owner decision: Yes (product meaning of "version"; the task brief flags it)
Status: Open
Labels: none.

### IMP-M2-005 — How is a Local Hardhat reset detected, and which status wins? (DEC-M2-006)
Serves: FR-M2-052, BR-012, DEC-M2-006, AC (M2.4.F01 row)
Options: A) At registration, store the deployment block number and block hash. The entry is "reset" when one of these holds: the code at the address is empty, the block hash at that number differs, or the chain height is lower than the deployment block. Checked before each Local deployment, when the Registry/contract page loads, and when M3 reports a chain regression. B) Compare the genesis block hash with a stored value. C) Let the user mark a reset manually.
Trade-offs: A uses only standard RPC reads and works per contract. B might not change across Hardhat restarts (not verified). C is unreliable.
Recommendation: A. Precedence: "Local network reset" overrides both Active and Superseded and is final for that entry. The next deployment creates a new Active entry in the same family.
Cross-module impact: M3 watchers of reset entries go to Paused with the reason "Local network reset" (IMP-M3-003). M3 calls an M2 check (IMP-C). The M5 dashboard must not show a reset contract as the latest release.
Scope: NOW (rule #1)
Needs owner decision: No
Status: Proposed
Labels: ASSUMPTION: Hardhat node restarts lose state and the block hashes change. Confirm in a 30-minute spike. If genesis hashes do change on restart, B becomes a cheap extra check.

### IMP-M2-006 — How do M2 screens summarize the six watcher states? (DEC-M2-013)
Serves: FR-M2-055, FR-M3-009, FR-M3-010, BR-018, DEC-M2-013
Options: A) Show M3's exact state name (Starting, Active, Lagging, Paused, Disconnected, Error), plus "Not monitored" when no watcher exists. A Paused watcher shows its reason. B) Collapse into Healthy/Degraded/Off. C) Show only a health dot.
Trade-offs: A needs no mapping table, can't drift from M3, and keeps Lagging (working but behind) apart from Paused (stopped on purpose). B repeats the "Healthy/Degraded" wording that DS-07/DS-08 remove. C hides why something is wrong.
Recommendation: A.
Cross-module impact: M3 read interface returns state + pause reason (IMP-C).
Scope: NOW (rule #2)
Needs owner decision: No
Status: Proposed
Labels: "Not monitored" is a PROPOSED display label, not a watcher state.

### IMP-M2-007 — Where do Registry sync status and Registry lifecycle status live, and when is the M3 handoff sent?
Serves: FR-M2-048, FR-M2-051, FR-M2-052, FR-M2-058, BR-011, BR-018
Options: A) `registry_sync_status` (Sync Pending | Registered | Sync Failed) is a field on the deployment attempt, empty until Confirmed. The Registry entry is created when sync succeeds, with lifecycle status Active | Superseded | Local network reset. The M3 handoff is sent on the change to Registered, only if the environment's "Start a watcher…" setting is on at that moment. B) Put both on the Registry entry (an entry exists before sync succeeds). C) Merge them into one status.
Trade-offs: A keeps "one entry per confirmed deployment" simple (the entry exists only when registered) and the retry target clear. B needs half-created entries. C mixes two dimensions (BR-018).
Recommendation: A.
Cross-module impact: M3 reads Registry entries. The handoff payload (IMP-C). The M5 dashboard.
Scope: NOW (rule #2: M3 and M5 read these names)
Needs owner decision: No
Status: Proposed
Labels: stored-value casing follows the IMP-X enum convention.

### IMP-M2-008 — Fee model, gas cap and how "maximum cost" is calculated (DEC-M2-007)
Serves: FR-M2-014, FR-M2-015, FR-M2-016, FR-M2-017, FR-M2-018, FR-M2-019, BR-009, DEC-M2-007
Options: A) EIP-1559 (type-2) transactions on both networks. gasLimit = estimate × 1.2. maxFeePerGas = 2 × base fee + priority fee. Maximum cost = gasLimit × maxFeePerGas + value. The funding gate uses maximum cost. B) Legacy gasPrice transactions. C) Use the estimate without a buffer.
Trade-offs: A is the common modern form and gives a safe upper bound. B is simpler but is the old format. C fails on small estimate errors.
Recommendation: A. All amounts are wei integers. The UI shows ETH.
Cross-module impact: the transaction shape passed to `signTransaction` (IMP-C). Money handling (wei as strings in JSON, IMP-X).
Scope: NOW (rule #1, #6: money handling)
Needs owner decision: No
Status: Proposed
Labels: ASSUMPTION: the Hardhat node and Sepolia both accept type-2 transactions. Confirm in the blockchain-client ADR (IMP-X). The 1.2 and 2× factors are starting values.

### M2 LATER items

### LATER-M2-001 — When Pending becomes Unknown, and the reconciliation retry budget (DEC-M2-004)
Serves: FR-M2-034, FR-M2-037, FR-M2-038, FR-M2-039, DEC-M2-004 | Needed by: M2.2.F02
Constraints from NOW decisions: status machine (IMP-M2-001); no re-sign (IMP-M2-003); queue retry conventions (IMP-X)
Recommended starting option (non-binding): Local: Unknown after 30 s without a receipt. Sepolia: Unknown after 15 min not found or after 5 failed RPC checks. Reconcile every 5 min; rebroadcast the same raw transaction up to 3 times.

### LATER-M2-002 — Filter for eligible runs in the wizard; no draft storage
Serves: FR-M2-003, FR-M2-004, FR-M2-006 | Needed by: M2.1.F01
Constraints from NOW decisions: approval states and gate query (IMP-M4-001, IMP-C)
Recommended starting option (non-binding): list `main` runs with outcome Passed and Approved (any source); Sepolia shows only human-approved runs; the wizard is not saved as a draft.

### LATER-M2-003 — Constructor form widgets for ABI types and validation messages
Serves: FR-M2-010, FR-M2-011 | Needed by: M2.1.F02
Constraints from NOW decisions: handling of untrusted ABIs (IMP-S); blockchain client (IMP-X)
Recommended starting option (non-binding): support address, bool, uintN/intN, bytesN, bytes, string and arrays of these; tuples as JSON input; EIP-55 checksum warning for addresses.

### LATER-M2-004 — Value field for payable constructors
Serves: FR-M2-017 | Needed by: M2.1.F02
Constraints from NOW decisions: maximum cost formula (IMP-M2-008)
Recommended starting option (non-binding): the value field is shown only when the constructor is payable; it is entered in ETH and stored in wei.

### LATER-M2-005 — How long an estimate stays valid, and re-estimation in the worker
Serves: FR-M2-014, FR-M2-018, FR-M2-025 | Needed by: M2.1.F03
Constraints from NOW decisions: IMP-M2-008
Recommended starting option (non-binding): re-estimate in the worker; block if the new maximum cost is more than the balance.

### LATER-M2-006 — Copy address feedback, faucet link and Refresh balance errors (GAP-M2-003)
Serves: FR-M2-019, FR-M2-020, GAP-M2-003 | Needed by: M2.1.F03
Constraints from NOW decisions: configuration list (IMP-X) for the faucet URL
Recommended starting option (non-binding): a "Copied" toast; the faucet URL comes from configuration (shown for Sepolia only); Refresh shows an RPC error message on failure.

### LATER-M2-007 — Deployment history filters, sort, pagination and export
Serves: FR-M2-043, FR-M2-044, FR-M2-045 | Needed by: M2.3.F01
Constraints from NOW decisions: pagination and CSV escaping (IMP-X, IMP-S)
Recommended starting option (non-binding): newest first; filters for status and environment; no export in MVP.

### LATER-M2-008 — Status history of an attempt and display of incomplete evidence
Serves: FR-M2-044, FR-M2-045 | Needed by: M2.3.F01
Constraints from NOW decisions: IMP-M2-001
Recommended starting option (non-binding): a module-private attempt-events table (time, status, stage, note); show "not available" for missing fields.

### LATER-M2-009 — Registry list sort, version labels and actions after a reset
Serves: FR-M2-049, FR-M2-051, FR-M2-052 | Needed by: M2.4.F01
Constraints from NOW decisions: IMP-M2-004, IMP-M2-005
Recommended starting option (non-binding): group by family, newest version first; reset entries greyed out with a "Redeploy" link to the wizard.

### LATER-M2-010 — Contract page: event preview size, staleness marker and no-watcher state
Serves: FR-M2-054, FR-M2-055, FR-M2-056 | Needed by: M2.4.F02
Constraints from NOW decisions: M3 read interface (IMP-C); watcher summary (IMP-M2-006)
Recommended starting option (non-binding): the last 10 valid events; "as of <time>"; "Not monitored" with a link to Add Contract.

### LATER-M2-011 — ABI copy and download on the contract page
Serves: FR-M2-050, FR-M2-054 | Needed by: M2.4.F02
Constraints from NOW decisions: artifact read interface (IMP-C)
Recommended starting option (non-binding): copy the ABI JSON; download `<Contract>.abi.json`.

### LATER-M2-012 — A late receipt that conflicts with an Unknown/Failed attempt, and a reorg after Confirmed
Serves: FR-M2-039, FR-M2-048 | Needed by: M2.2.F02
Constraints from NOW decisions: IMP-M2-001, IMP-M2-003; M3 reorg approach (IMP-M3-005)
Recommended starting option (non-binding): chain evidence wins while Unknown; after Confirmed, don't revert automatically; log a warning (very unlikely with 2 confirmations on Sepolia).

### LATER-M2-013 — Double-click and duplicate Deploy now requests
Serves: FR-M2-031, FR-M2-046 | Needed by: M2.2.F01
Constraints from NOW decisions: Idempotency-Key convention (IMP-X)
Recommended starting option (non-binding): disable the button and send an Idempotency-Key per wizard session.

### LATER-M2-014 — Unknown and reconciliation audit and notification
Serves: FR-M2-041, FR-M2-042 | Needed by: M2.2.F02
Constraints from NOW decisions: audit event catalogue (IMP-C)
Recommended starting option (non-binding): audit "Deployment outcome unknown" and "Deployment reconciled"; no notification until the final outcome.

### LATER-M2-015 — Deployment endpoints and wizard API shape
Serves: FR-M2-003…FR-M2-021 | Needed by: sprint 2–3
Constraints from NOW decisions: API conventions (IMP-X)
Recommended starting option (non-binding): `POST /projects/{id}/deployments`, `GET …/deployments`, `GET …/deployments/{id}`, `POST …/deployments/preflight`.

### LATER-M2-016 — Showing per-environment eligibility of the selected run
Serves: FR-M2-009, FR-M4-048 | Needed by: M2.1.F02
Constraints from NOW decisions: approval source (IMP-M4-001)
Recommended starting option (non-binding): Sepolia row disabled with "Needs human approval" when the approval source is System.

### M2 handed to other areas
- `signTransaction` payload, raw-signed-tx return and caller restriction; nonce coordination boundary → IMP-C + IMP-S.
- M4 gate query ("is run R approved, by which source, deployable to E?") and denial reasons → IMP-C.
- Registry→M3 handoff payload and idempotency key; M3 read interface for the contract page → IMP-C.
- Audit/notification payloads (DEC-M2-008 = DEC-M5-009) → IMP-C.
- Shared tables `deployments`, `transactions`, `registry_entries` (fields, unique keys) → IMP-D.
- Blockchain client library (viem or another), fee/gas estimation library facts → IMP-X ADR.
- Wei/block numbers as strings in JSON; timestamps → IMP-X.
- Handling untrusted ABIs and constructor arguments → IMP-S.
- Archive block on deployments ("no deployments start") → IMP-C archive enforcement map.

### M2 RCR candidates
- **RCR-cand-M2-a (approver wording):** FR-M2-006 ("PM-approved Pipeline Run"), FR-M2-008 ("authorized PM approval"), CAP-M2-001 ("M4 run-level PM approval"), FLOW-M2-001 ("approved by an authorized PM other than the run initiator") and M2.1.F01 §10/§12 ("authorized PM approval", "PM other than the run initiator") conflict with RC-01 (self-approval option), RC-02 (listed Developers approve) and RC-04/BR-022 (automatic Local approval). The reconciliation did not change these lines. Fix: "an Approved run (human PM or listed Developer, or the system for Local only)".
- **RCR-cand-M2-b (mandatory handoff):** Data-Contracts "Once Registry status is Registered, M2 emits the **mandatory** M3 monitoring-initialization handoff" conflicts with C-04/RC-11 (the environment setting can turn it off).
- **RCR-cand-M2-c (watcher state names):** Data-Contracts "Watcher: `Starting`, `Active`, `Failed`" and M2.4.F02 §8 "Monitoring may be in `Starting` or `Failed`" conflict with RC-12 (six states; there is no "Failed").

---

## M3 — Monitoring, Events & Alerts (owner: Member 3)

### M3 requirements index
- **FR range:** FR-M3-001 … FR-M3-070 (70). **BR:** BR-013, BR-014, BR-015, BR-016, BR-018, BR-023 (archive pause).
- **Features (21):** M3.1.F01–F04 (watchers), M3.2.F01–F04 (indexing and recovery), M3.3.F01–F02 (overview), M3.4.F01–F02 (events), M3.5.F01–F02 (watcher failures), M3.6.F01–F03 (alert rules), M3.7.F01–F04 (alerts).
- **ACs:** AC-M3.1.F01-01 … AC-M3.7.F04-03 (65).
- **Main S-REQ references:** `02-Modules/M3-Monitoring-Events-and-Alerts/` (Requirements, State-Models, Data-Contracts, Interface-Contracts CAP-M3-01…10, Workflows, Open-Decisions incl. GAP-M3-001…013, UI-Specification, Submodules/*/Features.md); `08-Diagrams/State-Machines/D-STATE-005…007`; `FINAL-OPEN-DECISIONS.md §M3`; `FIGMA-CHANGES-REQUIRED.md` (GAP-M3-001/002, DS-07, DS-08).

### M3 decision-register walk
| Record | Status in S-REQ | Classified as |
|---|---|---|
| DEC-M3-001 (alias GAP-M3-010) | OPEN | NOW **IMP-M3-002** (threshold and precedence) |
| DEC-M3-002 | OPEN | LATER **LATER-M3-001** |
| DEC-M3-003 | OPEN | NOW **IMP-M3-004** (atomicity, confirmation boundary) + **IMP-M3-003** (initial block) |
| DEC-M3-004 | OPEN | NOW **IMP-M3-005** |
| DEC-M3-005 | OPEN | LATER **LATER-M3-002** (backoff, incident grouping, retention). Alternative RPC location → **IMP-M3-008** |
| DEC-M3-006 | OPEN | NOW **IMP-M3-006** |
| DEC-M3-007 | OPEN | LATER **LATER-M3-003** |
| DEC-M3-008 | PARTLY RESOLVED (C-07) | NOW **IMP-M3-007** (grouping, concurrency, notification frequency) |
| DEC-M3-009 | OPEN | LATER **LATER-M3-004** (module-private schema); shared read model → IMP-C |
| DEC-M3-010 (alias of DEC-M5-009) | OPEN | Handed to IMP-C |
| DEC-M3-011 (alias of DEC-M1-007) | RESOLVED | Decided (C-04). Stale wording → RCR-cand-M3-b |
| DEC-M3-012 (alias GAP-M3-012) | OPEN | NOW **IMP-M3-007** (guards, reopen/note roles) |
| DEC-M3-013 (alias GAP-M3-004) | OPEN | Live-update transport → IMP-X. Query/export semantics → LATER **LATER-M3-005**. CSV formula escaping → IMP-S |
| GAP-M3-001 (Email channel) | CONFIRMED CONFLICT | Decided: in-app only now (FR-M3-048). Design sync. No item |
| GAP-M3-002 (Reopen → Acknowledged) | CONFIRMED CONFLICT | Decided: Reopen → Open. Design sync |
| GAP-M3-003…007, 011, 012, 013 | Design gaps | LATER-M3-018 (design-sync list) |
| GAP-M3-008 (Infrastructure/Policy categories) | OPEN design scope | Decided by FR-M3-045 (Event/Transaction only). Remove/defer in design. LATER-M3-019 if ever added |
| GAP-M3-009 (Delete rule / Create similar) | OPEN design scope | LATER **LATER-M3-016** |

### M3 feature-blocker walk
| Feature | Remaining blockers → where they went |
|---|---|
| M3.1.F01 | Initial block → IMP-M3-003. Duplicate watcher policy → IMP-M3-003. Handoff payload/idempotency key → IMP-C. Default → decided (on) |
| M3.1.F02 | ABI sources/replacement → LATER-M3-006. Confirmation change effect → IMP-M3-004 + LATER-M3-007. Backfill on adding a subscription → LATER-M3-007. Advanced settings → LATER-M3-008 |
| M3.1.F03 | Resume target → IMP-M3-002. Test Connection timeout → LATER-M3-009. Pause/resume audit → LATER-M3-009 |
| M3.1.F04 | Accepted delay, precedence, transition graph, stored vs derived health → IMP-M3-002 |
| M3.2.F01 | Confirmation arithmetic, start block, empty-block progress, atomicity → IMP-M3-004/003. Batch size, catch-up range, lease → LATER-M3-010 + IMP-M3-001 |
| M3.2.F02 | Identity scope when watchers overlap → IMP-M3-003 (one watcher per entry). Reorg storage → IMP-M3-005. Raw-log/numeric formats → LATER-M3-011 |
| M3.2.F03 | All four blockers → IMP-M3-005 |
| M3.2.F04 | Backoff/retry count → LATER-M3-002. RPC alternative field → IMP-M3-008. Manual recovery → LATER-M3-002 |
| M3.3.F01 | Threshold → IMP-M3-002. Network aggregation, 24-hour basis, freshness → LATER-M3-001 |
| M3.3.F02 | Hourly buckets and refresh → LATER-M3-001 + IMP-X transport. Table sort/search → LATER-M3-012. Failure count/order → LATER-M3-012 |
| M3.4.F01 | Search matching, page size, CSV columns, selected vs filtered → LATER-M3-005. Live transport → IMP-X |
| M3.4.F02 | Release-context identifier → IMP-C (Registry read). Invalidated evidence display → IMP-M3-005 + LATER-M3-011. Number formatting → LATER-M3-011 |
| M3.5.F01 | Recurrence key, retention, Error↔Retrying → LATER-M3-002. Details schema → LATER-M3-004 |
| M3.5.F02 | Detail fields, sort, retention → LATER-M3-002/012 |
| M3.6.F01 | Field rules and units → LATER-M3-003. Recipient selector → LATER-M3-013. Rule change effect on alerts → LATER-M3-014. Email → decided (later phase) |
| M3.6.F02 | Amount units, window boundaries, field match → LATER-M3-003 |
| M3.6.F03 (BLOCKED) | Acquisition approach, persistence, failure-rate denominator, traces → IMP-M3-006 (+ LATER-M3-003 for the denominator) |
| M3.7.F01 | Grouping key → IMP-M3-007. Evaluation cadence and watermarks → LATER-M3-015 + IMP-M3-001. Atomic alert + notification → IMP-X outbox. Rule edits/recurrence → IMP-M3-007 + LATER-M3-014 |
| M3.7.F02 | Search, sort, time basis, network scope → LATER-M3-012 |
| M3.7.F03 | Guards, Open→Resolved, reopen role, recurrence → IMP-M3-007. Status-history storage → LATER-M3-004. Reopen/note audit → IMP-C catalogue |
| M3.7.F04 | Payloads, idempotency → IMP-C. Failure atomicity → IMP-X outbox. Notification frequency → IMP-M3-007 |

### M3 state machines (S-REQ names)
| Machine | States (exact S-REQ names) | Source | Conflict / gap |
|---|---|---|---|
| Watcher | Starting, Active, Lagging, Paused, Disconnected, Error. D-STATE-005 groups the running states as "Monitoring" (abstract, not stored). "Healthy" is an aggregate; "Synced" is a display condition | FR-M3-009, State-Models, D-STATE-005 | Transitions undefined → IMP-M3-002. **Conflict:** AC-M3.1.F01-01 says "tracked as M3 Failed" → RCR-cand-M3-a |
| Watcher failure incident (D-STATE-006) | Error → Retrying → Recovered | FR-M3-042, D-STATE-006 | **Name clash:** "Error" is used for both the incident and the watcher state; keep the two machines apart (separate columns/enums). Retrying→Error guard → LATER-M3-002 |
| Alert (D-STATE-007) | Open → Acknowledged; Open → Resolved (PROPOSED); Acknowledged → Resolved (PROPOSED); Resolved → Open (Reopen). "Reopened" is not a stored state | D-STATE-007, FR-M3-063/064 | Guards → IMP-M3-007. **Figma conflict GAP-M3-002** (Reopen → Acknowledged) |
| Subscription | enabled / disabled | FR-M3-005 | — |
| Alert rule | enabled / disabled; type Event \| Transaction; severity Critical \| Warning \| Info | FR-M3-045/046 | **Figma conflict GAP-M3-008** (Infrastructure/Policy). Severity names differ from M4 finding severities (IMP-M4-004) |
| Event validity | valid vs invalidated (implied by reorg; not named) | FR-M3-020/027 | → IMP-M3-005 |
| Pause reason | user Disconnect; "Project archived" (FR-M5-090) | FR-M3-008, FR-M5-090 | Add "Local network reset" → IMP-M3-003 |

### M3 NOW items

### IMP-M3-001 — Watcher poll interval and polling design under the Neon free plan
Serves: FR-M3-012, FR-M3-013, FR-M3-015, FR-M3-022, FR-M3-023, FR-M1-074, AC-M3.2.F01-01, AC-M3.2.F01-03
Options: A) As written: a pg-boss job per watcher every 2 s. B) One long-running watcher loop inside the worker process. It polls RPC on a timer (default 2 s for Local, 12 s for Sepolia, configurable per watcher via `poll_interval`). It touches the database only when it finds confirmed events, and otherwise saves the checkpoint no more often than every 30 minutes. pg-boss is used only to start, stop or recover watchers. C) Option B, plus monitoring only while someone views the project, or on a schedule (e.g. hourly catch-up).
Trade-offs: A creates about 43,200 jobs per watcher per day and keeps the database awake 24/7. Neon Free gives 100 CU-hours per project per month and suspends compute after 5 minutes idle (this can't be turned off on Free) [https://neon.com/docs/introduction/plans, Neon Free plan, checked 2026-12-02]. A database that is always awake at the minimum 0.25 CU uses about 0.25 × 720 h = 180 CU-hours, which is over the limit. B keeps the database idle when contracts are quiet. After a crash it may re-scan up to 30 min of blocks; event deduplication (FR-M3-018) makes that safe. C saves the most but weakens "continuous monitoring".
Recommendation: B. This needs an RCR: FR-M3-012 and AC-M3.2.F01-01 say "through the shared queue every configured 2 seconds", and FR-M1-074 lists watcher polling as a queue job. The lead must also check the IMP-X pg-boss polling budget: pg-boss's own job polling hits the database too, and may keep Neon awake by itself.
Cross-module impact: M1 queue ownership (FR-M1-074). IMP-X Neon budget. Archived projects pause their watchers, which reduces load.
Scope: NOW (rule #6; platform cost per S-DEC2 "free resources only, no keep-alive")
Needs owner decision: Yes (changes FR-M3-012 wording and the monitoring guarantee on the hosted instance)
Status: Open
Labels: ASSUMPTION: Neon's minimum compute is 0.25 CU (the docs' "0.25 CU for 400 hours" example). The 180 CU-h figure is an estimate. RCR-cand-M3-c.

### IMP-M3-002 — Watcher state transitions, accepted indexing delay and precedence (DEC-M3-001)
Serves: FR-M3-007, FR-M3-008, FR-M3-009, FR-M3-010, FR-M3-011, FR-M3-029, FR-M3-030, FR-M5-090, FR-M5-091, DEC-M3-001, AC-M3.1.F03-01, AC-M3.1.F03-02, AC-M3.1.F04-01, AC-M3.1.F04-03, AC-M5.4.F03-A3, AC-M5.4.F03-A4
Options: A) Transitions: Starting → Active or Lagging after the first successful poll. Active ↔ Lagging by threshold with hysteresis. Any running state → Disconnected after 3 consecutive RPC failures; back to Active/Lagging when the RPC recovers. Any running state → Error on a non-retryable fault. Any state → Paused on user Disconnect, project archive or Local reset, storing `pause_reason`. Paused → Starting on Resume or restore. Precedence when several apply: Paused > Error > Disconnected > Starting > Lagging > Active. Lagging when lag > 10 blocks (Sepolia) or > 5 blocks (Local); back to Active when lag ≤ half the threshold. "Healthy" = Active, derived and not stored. B) Time-based threshold (e.g. 2 minutes behind). C) No threshold: Lagging whenever lag > 0.
Trade-offs: A is simple and testable, and every module reads the same rule. B fits Sepolia's ~12 s blocks but not Local automine (blocks only appear on transactions). C flickers all the time.
Recommendation: A, with the threshold configurable per watcher.
Cross-module impact: M2 summary (IMP-M2-006). M5 dashboard and archive/restore. IMP-D records the enum and `pause_reason`.
Scope: NOW (rule #2)
Needs owner decision: No (proceeding; threshold values are PROPOSED)
Status: Proposed
Labels: PROPOSED threshold values.

### IMP-M3-003 — Watcher identity and lifecycle around the Registry: duplicates, start block, Superseded/reset entries, manual watching
Serves: FR-M3-001, FR-M3-002, FR-M3-003, FR-M3-004, FR-M3-015, FR-M2-051, FR-M2-052, FR-M2-058, FR-M1-059, DEC-M3-003, AC-M3.1.F01-01, AC-M3.1.F01-02
Options: A) At most one watcher per Registry entry (unique). The handoff and manual Add Contract both start at the entry's deployment block. When an entry becomes Superseded, its watcher keeps running until a user removes it. When an entry becomes "Local network reset", its watcher goes to Paused with the reason "Local network reset". B) Same as A, but a Superseded entry's watcher automatically goes to Paused (reason "Superseded") and the new version gets a new watcher. C) One watcher per contract family (moves to the new address).
Trade-offs: A never stops monitoring a contract that still exists on chain, but watchers pile up across versions and each costs RPC and database work. B saves resources and matches "the newer version is Active", but users may still want old versions watched. C breaks "a watcher follows one Registry contract" (FR-M3-001).
Recommendation: B for the hosted instance (cost), with "Resume" available on the old watcher. The meaning of "Also watch contracts added manually" (FR-M1-059, default off) is unclear because the Registry only holds M2 deployments. See the questions for the lead.
Cross-module impact: M2 handoff idempotency key = Registry entry ID (IMP-C). M2 reset detection calls (IMP-M2-005). M1 environment watcher options.
Scope: NOW (rule #1)
Needs owner decision: Yes (Superseded behaviour is a product choice)
Status: Open
Labels: OPEN: meaning of `watch_manually_added`.

### IMP-M3-004 — One confirmation rule for M2 and M3, and atomic event/checkpoint writes (DEC-M3-003)
Serves: FR-M3-006, FR-M3-014, FR-M3-015, FR-M3-029, FR-M2-032, FR-M2-033, BR-013, DEC-M3-003, AC-M3.2.F01-02, AC-M3.2.F01-03
Options: A) Block b has c = head − b + 1 confirmations and is eligible when c ≥ N. Confirmed height = head − N + 1. Lag = confirmed height − last indexed block. M2 uses the same formula for Confirmed (Local N = 1, Sepolia N = 2). The watcher's N defaults to the environment's confirmations and can only be raised. Events and the new checkpoint are written in one database transaction. B) Let each module define its own rule. C) Count N blocks after b (c = head − b).
Trade-offs: A gives one tested helper and no off-by-one disagreement between "deployment Confirmed" and "events indexed". B risks Confirmed contracts whose deployment block M3 calls unconfirmed. C makes "1 confirmation" on Local mean one extra block, which never appears with automine.
Recommendation: A, with the helper in the shared package.
Cross-module impact: M2 confirmation logic. Shared helper in packages (IMP-X).
Scope: NOW (rule #2: shared definition; rule #6)
Needs owner decision: No
Status: Proposed
Labels: none.

### IMP-M3-005 — How are reorgs detected and corrected? (DEC-M3-004)
Serves: FR-M3-017, FR-M3-020, FR-M3-021, FR-M3-027, FR-M2-055, FR-M5-085, DEC-M3-004, AC-M3.2.F03-01…03
Options: A) Store the block hash with each event and the checkpoint. Each poll checks the hash of the checkpoint block. On a mismatch, walk back up to 64 blocks to the last matching block. Mark events after it `invalidated` (never deleted). Re-index the range. Decrement occurrences of affected alerts and add a status-history note. Never auto-resolve, and never retract notifications already sent. B) Rely only on confirmations, with no detection. C) Delete and re-insert events.
Trade-offs: A keeps evidence and satisfies FR-M3-020/021 cheaply (one extra hash per poll). B fails FR-M3-020. C loses audit evidence that alerts may point to.
Recommendation: A. All readers (M2 contract page, M5 report, the overview "valid events" count) see only events that are not invalidated.
Cross-module impact: M3 read model for M2/M5 (IMP-C). Alert notes.
Scope: NOW (rule #6: schema shape; rule #1: readers' filter)
Needs owner decision: No
Status: Proposed
Labels: the 64-block depth is PROPOSED.

### IMP-M3-006 — Transaction-rule evidence: how transactions are collected, where they are stored and whether internal calls are covered (DEC-M3-006, M3.6.F03 BLOCKED)
Serves: FR-M3-052, FR-M3-053, FR-M3-054, FR-M3-055, FR-M3-056, BR-015, DEC-M3-006, AC-M3.6.F03-01…03
Options: A) For each confirmed block range, read full blocks, keep transactions whose `to` is the watched contract and fetch their receipts. Store them in an M3-owned table (`contract_transactions`, separate from M2's `transactions`). Decode the function selector with the ABI. Internal calls are not covered in MVP, and the UI says so. B) Use trace APIs for internal calls (needs a provider that supports them; free public Sepolia RPCs may not). C) Move Transaction rules out of MVP (only Event rules).
Trade-offs: A covers failed-count, failed-rate and function-called for direct calls using standard RPC, but costs one full-block read per block (RPC rate limits on free tiers). B is complete but depends on a provider. C is the cheapest but drops a confirmed feature (needs an RCR).
Recommendation: A, with internal calls explicitly excluded (FR-M3-055 says "may require traces"). Activate it only for watchers that have an enabled Transaction rule, to save RPC calls.
Cross-module impact: table naming (no reuse of M2 `transactions`, IMP-D). RPC budget (M1 environment).
Scope: NOW (rule #2 shared-table boundary; unblocks a BLOCKED feature)
Needs owner decision: Yes (scope: no internal-call coverage)
Status: Open
Labels: ASSUMPTION: the Sepolia RPC used by each install allows full-block reads at 12 s intervals within its free quota.

### IMP-M3-007 — Alert guards, grouping/dedup, reopen roles and notification frequency (DEC-M3-008, DEC-M3-012)
Serves: FR-M3-057, FR-M3-058, FR-M3-059, FR-M3-063, FR-M3-064, FR-M3-065, FR-M3-066, FR-M3-067, FR-M3-068, BR-016, DEC-M3-008, DEC-M3-012, AC-M3.7.F01-01…03, AC-M3.7.F03-01…05
Options: A) Guards: Open → Acknowledged; Open → Resolved; Acknowledged → Resolved; Resolved → Open (Reopen, manual). Actors: PM and Developer for all actions and notes. Dedup key = (rule ID, rule version, canonical event ID or window start). Grouping: while an alert for the same rule and target is Open or Acknowledged, a new occurrence adds to `occurrences` and `last_triggered`. After Resolved, a new occurrence creates a new alert (C-07). Notify on alert creation and on Reopen only, not on each occurrence. Transitions use compare-and-set. B) A time-window grouping (e.g. 1 hour) regardless of status. C) No grouping (one alert per occurrence).
Trade-offs: A follows C-07, avoids inbox floods and is easy to test. B can merge unrelated incidents. C floods the inbox (fails FR-M3-058).
Recommendation: A.
Cross-module impact: notification event types and frequency (M5, IMP-C). Audit of acknowledge/resolve (and PROPOSED reopen/note). Alert states shown on the M5 dashboard (IMP-D enum).
Scope: NOW (rule #1 notification behaviour; rule #2 alert state names)
Needs owner decision: No
Status: Proposed
Labels: the reopen/note role mapping (PM + Developer) is PROPOSED from §3/§7.6.

### IMP-M3-008 — Where do alternative RPC endpoints live?
Serves: FR-M3-024, FR-M1-059, FR-M1-062, DEC-M3-005
Options: A) No alternative RPC in MVP. FR-M3-024 says "may be used when configured", so offering none is compliant. B) An optional encrypted fallback RPC URL on the M1 environment, which M3 reads through the M1 environment interface. C) An RPC list in M3 watcher settings.
Trade-offs: A is the simplest. B keeps every RPC secret in one place (M1). C copies secrets into M3.
Recommendation: A now. If it is added later, use B. Never C.
Cross-module impact: M1 environment fields; secret handling (IMP-S).
Scope: NOW (rule #1, #3: RPC URLs are secret)
Needs owner decision: No
Status: Proposed
Labels: none.

### M3 LATER items

### LATER-M3-001 — Overview metrics: network "last indexed block", 24-hour window, hourly buckets and time zone (DEC-M3-002)
Serves: FR-M3-026, FR-M3-027, FR-M3-028, FR-M3-031, DEC-M3-002 | Needed by: M3.3.F01/F02
Constraints from NOW decisions: invalidated events excluded (IMP-M3-005); UTC storage (IMP-X)
Recommended starting option (non-binding): bucket by indexing time in UTC, show it in the browser's time zone; empty buckets = 0; network value = minimum last-indexed block across active watchers.

### LATER-M3-002 — Backoff schedule, failure incident grouping, Retrying→Error and retention (DEC-M3-005)
Serves: FR-M3-022, FR-M3-025, FR-M3-041, FR-M3-042, FR-M3-044 | Needed by: M3.2.F04, M3.5.F01
Constraints from NOW decisions: watcher states (IMP-M3-002); queue retry conventions (IMP-X)
Recommended starting option (non-binding): exponential backoff 2 s → 5 min cap; one open incident per watcher and failure type; back to Error after 10 failed retries; keep incidents for 90 days.

### LATER-M3-003 — Exact condition semantics: windows, amount units, field match, failed-rate denominator (DEC-M3-007)
Serves: FR-M3-051, FR-M3-052, FR-M3-047 | Needed by: M3.6.F02/F03
Constraints from NOW decisions: transaction evidence scope (IMP-M3-006); dedup key (IMP-M3-007)
Recommended starting option (non-binding): tumbling windows aligned to UTC minutes; amounts in raw token units with an optional decimals field; failed rate = failed / all direct calls in the window.

### LATER-M3-004 — Module-private schema: status history, notes, alert↔evidence links, failure details (DEC-M3-009)
Serves: FR-M3-019, FR-M3-057, FR-M3-065, DEC-M3-009 | Needed by: M3.7.F03
Constraints from NOW decisions: ORM/migration tool and ID format (IMP-X); invalidated flag (IMP-M3-005)
Recommended starting option (non-binding): `alert_status_history`, `alert_evidence (alert_id, event_id | tx_id)`, `watcher_failures.details` as JSON.

### LATER-M3-005 — Event search, default order, page size and CSV export scope (DEC-M3-013 part)
Serves: FR-M3-035, FR-M3-036, FR-M3-038 | Needed by: M3.4.F01
Constraints from NOW decisions: CSV formula escaping (IMP-S); pagination (IMP-X)
Recommended starting option (non-binding): exact match on tx hash, prefix match on event name; newest first; selected rows win over the filter; export cap 10,000 rows.

### LATER-M3-006 — Supported ABI sources and validation when the ABI is replaced
Serves: FR-M3-006, FR-M3-016 | Needed by: M3.1.F02
Constraints from NOW decisions: untrusted ABI handling (IMP-S); artifact read (IMP-C)
Recommended starting option (non-binding): artifact ABI only in MVP; no custom upload.

### LATER-M3-007 — Effect of changing confirmations; backfill after adding or enabling a subscription
Serves: FR-M3-005, FR-M3-006, FR-M3-014 | Needed by: M3.1.F02
Constraints from NOW decisions: confirmation rule (IMP-M3-004)
Recommended starting option (non-binding): a change applies from the next poll and never un-indexes; a new subscription backfills from the deployment block.

### LATER-M3-008 — Advanced watcher settings (poll interval, starting block, retry policy) and how saving them works
Serves: FR-M3-006 | Needed by: M3.1.F02
Constraints from NOW decisions: IMP-M3-001 interval bounds; IMP-M3-003 start block
Recommended starting option (non-binding): poll interval within [2, 60] s; starting block read-only; retry policy not editable in MVP.

### LATER-M3-009 — Test Connection timeout and result; audit of pause/resume
Serves: FR-M3-007 | Needed by: M3.1.F03
Constraints from NOW decisions: environment status values (IMP-M1-012); audit catalogue (IMP-C)
Recommended starting option (non-binding): 5 s timeout; show chain ID and head block; audit "Watcher paused/resumed" (PROPOSED event).

### LATER-M3-010 — RPC batch size, maximum catch-up range per poll, empty-block progress
Serves: FR-M3-013, FR-M3-015, FR-M3-023 | Needed by: M3.2.F01
Constraints from NOW decisions: IMP-M3-001 (checkpoint flush), IMP-M3-004
Recommended starting option (non-binding): eth_getLogs over at most 500 blocks per call; empty ranges move the in-memory cursor and are flushed with the checkpoint.

### LATER-M3-011 — Raw log storage, decoded number formatting, display of invalidated evidence
Serves: FR-M3-019, FR-M3-039, FR-M3-040 | Needed by: M3.4.F02
Constraints from NOW decisions: wei/big numbers as strings (IMP-X); IMP-M3-005
Recommended starting option (non-binding): store the raw log as JSON; decoded uint/int as decimal strings; invalidated events shown with a strike-through and reason.

### LATER-M3-012 — Sorting, search and pagination of the overview, watcher, failure and alert tables; alert time basis
Serves: FR-M3-033, FR-M3-034, FR-M3-044, FR-M3-060, FR-M3-061, FR-M3-062 | Needed by: M3.3.F02, M3.5.F02, M3.7.F02
Constraints from NOW decisions: pagination convention (IMP-X)
Recommended starting option (non-binding): the alert time filter uses last_triggered; default sort newest first; 15 rows per page.

### LATER-M3-013 — How rule-named recipients are stored and validated
Serves: FR-M3-050, FR-M3-068 | Needed by: M3.6.F01
Constraints from NOW decisions: M5 recipient resolution (IMP-C); member removal side effects (IMP-M5-005)
Recommended starting option (non-binding): store user IDs; skip users who are no longer members at send time; empty list = default PMs + Developers.

### LATER-M3-014 — Effect of editing a rule on existing alerts
Serves: FR-M3-046, FR-M3-049 | Needed by: M3.6.F01
Constraints from NOW decisions: dedup key includes the rule version (IMP-M3-007)
Recommended starting option (non-binding): an edit creates a new rule version; open alerts stay attached to the old version.

### LATER-M3-015 — Evaluation cadence, watermarks and late data
Serves: FR-M3-056, FR-M3-057 | Needed by: M3.7.F01
Constraints from NOW decisions: IMP-M3-001 (no per-poll queue jobs); IMP-M3-005
Recommended starting option (non-binding): evaluate inside the watcher loop right after new confirmed events are written; windowed rules evaluated when a window closes.

### LATER-M3-016 — "Delete rule" and "Create a similar rule" (GAP-M3-009)
Serves: FR-M3-046, GAP-M3-009 | Needed by: post-MVP or M3.6.F01
Constraints from NOW decisions: audit catalogue (IMP-C)
Recommended starting option (non-binding): Create similar = copy into a new disabled rule; Delete = soft delete when there are no open alerts.

### LATER-M3-017 — Whether the Live toggle preference is saved
Serves: FR-M3-037, BR-014 | Needed by: M3.4.F01
Constraints from NOW decisions: live-update transport (IMP-X)
Recommended starting option (non-binding): browser-local preference; default on.

### LATER-M3-018 — Design-sync list for Monitoring screens
Serves: GAP-M3-003, GAP-M3-004, GAP-M3-005, GAP-M3-006, GAP-M3-007, GAP-M3-011, GAP-M3-012, GAP-M3-013 | Needed by: M3 UI sprints
Constraints from NOW decisions: watcher states and pause reasons (IMP-M3-002)
Recommended starting option (non-binding): build from S-REQ requirements; the M3 owner raises a design-sync note per gap (no Figma edits by agents).

### LATER-M3-019 — Infrastructure/Policy rule categories (GAP-M3-008)
Serves: FR-M3-045, GAP-M3-008 | Needed by: post-MVP only
Constraints from NOW decisions: rule types limited to Event/Transaction (FR-M3-045)
Recommended starting option (non-binding): not built; tabs hidden.

### LATER-M3-020 — Removing a watcher: what happens to its data
Serves: FR-M3-004, FR-M3-005 | Needed by: M3.1.F02
Constraints from NOW decisions: IMP-M3-003; project deletion policy (IMP-M5-002)
Recommended starting option (non-binding): soft remove; events and alerts kept read-only; audit "Watcher removed".

### LATER-M3-021 — Monitoring endpoints and the read model for M2/M5
Serves: FR-M3-070 | Needed by: sprint 3
Constraints from NOW decisions: IMP-C read contract; API conventions (IMP-X)
Recommended starting option (non-binding): M3 exposes `getMonitoringSummary(registryEntryId)` in-process; HTTP endpoints designed per feature.

### M3 handed to other areas
- M2→M3 handoff payload and idempotency key; M3 read interface for M2/M5 (DEC-M3-010 part) → IMP-C.
- Live-update transport (DEC-M3-013 part) → IMP-X.
- CSV export formula-injection escaping; ABI and log data as untrusted input → IMP-S.
- Audit/notification payloads and failure atomicity (DEC-M3-010 = DEC-M5-009) → IMP-C + IMP-X outbox.
- Archive/restore enforcement (pause with "Project archived", stop rules, resume from checkpoint) → IMP-C archive map.
- pg-boss polling budget on Neon (the main driver of compute hours) → IMP-X.
- Shared enums (watcher state, alert state, pause reason) → IMP-D.

### M3 RCR candidates
- **RCR-cand-M3-a:** AC-M3.1.F01-01 says "Given **any** successful deployment registered … M3 initializes a watcher" (it ignores the C-04 environment setting) and "Watcher startup failure is tracked as M3 **Failed**" (not one of the six RC-12 states). Fix: "when the environment's setting is on" and "Error".
- **RCR-cand-M3-b:** CAP-M3-01 ("M2 **mandatory** successful-deployment handoff") and Open-Decisions DEC-M3-011 ("Watcher initialization is **mandatory**") were not updated for C-04/RC-11.
- **RCR-cand-M3-c:** FR-M3-012, AC-M3.2.F01-01, CAP-M3-02 and FLOW-M3-002 ("polling … through the shared queue every configured 2 seconds") conflict with S-DEC2 (Neon free plan; no keep-alive; deliberate polling intervals) if IMP-M3-001 option B or C is chosen. FR-M1-074 too (RCR-cand-M1-b).

---

## M4 — Security & Governance (owner: Kaveesha, design lead)

### M4 requirements index
- **FR range:** FR-M4-001 … FR-M4-049 (49). **BR:** BR-002, BR-005, BR-006, BR-007, BR-021, BR-022, BR-023 (approvals frozen when archived).
- **Features (12):** M4.1.F01–F02 (Slither analysis), M4.2.F01–F02 (findings), M4.3.F01–F02 (release policy), M4.4.F01–F03 (run approval), M4.5.F01–F03 (audit, notifications, gate).
- **ACs:** AC-M4.1.F01-01 … AC-M4.5.F03-R1 (55, incl. R1/R2 additions).
- **Main S-REQ references:** `02-Modules/M4-Security-and-Governance/` (Requirements incl. FR-M4-048/049, Open-Decisions incl. GAP-M4-001…011, Data-Contracts "Owned truth versus shared storage", Interface-Contracts IF-M4-001…005, Workflows FLOW-M4-001…005, UI-Specification, Submodules/*/Features.md); `08-Diagrams/State-Machines/D-STATE-002`, `D-STATE-008`, `D-STATE-009`; `FINAL-OPEN-DECISIONS.md §M4` + December additions; `FIGMA-CHANGES-REQUIRED.md` (DS-01, DS-02, DS-03, DS-06, DS-09, GAP-M4-005).

### M4 decision-register walk
| Record | Status in S-REQ | Classified as |
|---|---|---|
| DEC-M4-001 (alias of DEC-M1-004) | OPEN | Handed to IMP-C |
| DEC-M4-002 | RESOLVED IN PRINCIPLE (F7-F1) | Exact correlation → NOW **IMP-M4-005** |
| DEC-M4-003 | OPEN | NOW **IMP-M4-005** |
| DEC-M4-004 | PARTIALLY RESOLVED (F7-C) | NOW **IMP-M4-003** (binding, precedence, defaults). Concurrent-save timing → LATER-M4-008 |
| DEC-M4-005 | RESOLVED IN PRINCIPLE (F7-E) | Decided |
| DEC-M4-006 (alias DEC-M5-008, GAP-M5-003) | PARTIALLY RESOLVED (F7-D: one decision in MVP) | Decided for MVP. Concurrency → **IMP-M4-002**. Future voting → LATER-M4-014 |
| DEC-M4-007 (alias of DEC-M5-009) | RESOLVED IN PRINCIPLE | Payloads → IMP-C |
| DEC-M4-008 | RESOLVED | Decided ("—" display → IMP-M4-001) |
| DEC-M4-009 | DECIDED; storage/audit OPEN | Storage → IMP-D (`projects.allow_self_approval`). Audit event names → IMP-C |
| DEC-M4-010 | DECIDED; audit of changes OPEN | Storage → IMP-D. Audit → IMP-C |
| DEC-M4-011 | DECIDED; state names + rejection effect OPEN | NOW **IMP-M4-001** |
| DEC-M4-012 | OPEN (PROPOSED yes) | NOW **IMP-M4-008** |
| GAP-M4-001 (alias of DEC-M2-002) | resolved | Decided. Stale wording → RCR-cand-M4-a |
| GAP-M4-002 (alias of DEC-M5-001) | permission ambiguity | Handed to IMP-S (the "Yes*" scope for policy editing) |
| GAP-M4-003 | OPEN design | NOW **IMP-M4-006** |
| GAP-M4-004…010 | design gaps/conflicts | Design sync (DS-01/02/03/09; GAP-M4-009 reject reason → LATER-M4-011) |
| GAP-M4-011 | OPEN design scope | NOW **IMP-M4-007** |

### M4 feature-blocker walk
| Feature | Remaining blockers → where they went |
|---|---|
| M4.1.F01 | Direct call vs job → IMP-C. Failure payload, timeout, tool version → IMP-C + IMP-M1-005 + LATER-M1-020. Independent scan popup → IMP-M4-006 |
| M4.1.F02 | Severity enum and mapping → IMP-M4-004. Result schema, malformed output, per-scan relation → LATER-M4-001/002 |
| M4.2.F01 | Correlation → IMP-M4-005. Reappearance, acknowledgement → IMP-M4-005. Week/time zone → LATER-M4-003 |
| M4.2.F02 | Acknowledgement reversal, note, storage, overlap → IMP-M4-005 + LATER-M4-004 |
| M4.3.F01 | Policy edit role → IMP-S (DEC-M5-001). Defaults, version time, reevaluation, concurrency → IMP-M4-003 + LATER-M4-008 |
| M4.3.F02 | Precedence, version instant → IMP-M4-003. Missing evidence / evaluator crash mapping → IMP-M1-002. Non-main → decided |
| M4.4.F01 | Non-main → decided. Diff baseline → LATER-M4-005. Developer read-only view of the queue → IMP-C permission catalogue |
| M4.4.F02 | Concurrent Approve/Reject, terminality → IMP-M4-002. Veto for every target → decided |
| M4.4.F03 | Approval count → decided (one). Reviewer uniqueness → IMP-M4-002. Settings change during review → IMP-M4-002 (no snapshot needed with one decision) |
| M4.5.F01 | Action names, atomicity, dedup → IMP-C + IMP-X outbox |
| M4.5.F02 | Payload/dedup → IMP-C. Listed-Developer recipients → IMP-M4-008. Aggregate timing → n/a in MVP |
| M4.5.F03 | §10.1 formula vs veto → decided (DEC-M2-002). Gate payload, concurrency, snapshot → IMP-C + IMP-M4-001/002 |

### M4 state machines (S-REQ names)
| Machine | States (exact S-REQ names) | Source | Conflict / gap |
|---|---|---|---|
| Run approval (D-STATE-002) | "Pending Approval" → Approved \| Rejected; "Approved automatically (Local only)" → Approved (later human approval) | D-STATE-002 | **Conflicts:** FR-M4-048 label "Auto-approved (Local only) · Awaiting human approval for Sepolia"; FR-M4-023 filter "Pending"; M1 Workflows "Not needed"; DEC-M4-008 "—" placeholder. Rejection effect OPEN (DEC-M4-011) → IMP-M4-001 |
| Policy result (D-STATE-009) | Allowed, "Review required" (reason kept), Blocked | D-STATE-009, FR-M4-018…020 | Precedence → IMP-M4-003 |
| Finding presence (D-STATE-008) | New, "Still present", Fixed; plus Acknowledged (risk acceptance, separate) | D-STATE-008, FR-M4-007…015 | **Figma conflict:** Findings table uses Open / Acknowledged / Fixed → IMP-M4-005 |
| Scan | `security_scans.status`: values not named; Figma shows a "Queued" row | Data-Contracts | → IMP-M4-004 |
| Policy version | integer versions; reevaluation prompt on save | FR-M4-016, FR-M4-049 | — |
| Self-approval / approver list / human-approval toggle | settings (booleans, list) | FR-M4-030/031/033/048 | Storage → IMP-D |

### M4 NOW items

### IMP-M4-001 — Approval state names, approval source, and what rejecting an auto-approved run does (DEC-M4-011)
Serves: FR-M4-022, FR-M4-023, FR-M4-027, FR-M4-028, FR-M4-038, FR-M4-044, FR-M4-048, FR-M1-049, FR-M2-006, BR-006, BR-007, BR-022, DEC-M4-011, DEC-M4-008, AC-M4.3.F01-R1, AC-M4.5.F03-R1
Options: A) `approval_status` = Pending Approval | Approved | Rejected, empty for runs that never enter approval (shown as "—"). `approval_source` = Human | System (set when Approved). "Auto-approved (Local only)" = Approved + System. A later human approval adds a human decision record and changes the source to Human (Sepolia-eligible). Gate: Local needs Approved (any source); Sepolia needs Approved with source Human. A human may Reject an auto-approved run: it becomes Rejected and loses Local eligibility too (BR-007 veto). B) One five-value enum: Not applicable, Pending Approval, Auto-approved (Local only), Approved, Rejected. C) Like A, but an auto-approved run can't be rejected.
Trade-offs: A has the fewest values, and the signer checks two plain fields ("persisted approval state", §1.3). It needs one rule for "Approved + System still shows in the queue". B is explicit for UI filters but gives consumers more cases to handle. C leaves no way to stop a Local deployment of a run a human considers bad.
Recommendation: A. The approval queue lists Pending Approval and Approved+System (the FR-M4-048 label). Filters: Pending (= Pending Approval or Approved+System), Approved, Rejected.
Cross-module impact: M1 run projection. M2 gate and signer check. M5 dashboard and report. IMP-D shared enum. RCR-cand-M4-a.
Scope: NOW (rule #2, #3: the signer trusts this state)
Needs owner decision: Yes (DEC-M4-011 names an owner decision; the rejection effect is a product rule)
Status: Open
Labels: PROPOSED field `approval_source`.

### IMP-M4-002 — How is "one decision per run" enforced under concurrency, reevaluation and archive?
Serves: FR-M4-025, FR-M4-026, FR-M4-028, FR-M4-029, FR-M4-030, FR-M4-033, FR-M4-049, FR-M5-090, BR-002, DEC-M4-006, AC-M4.4.F02-01…05, AC-M4.4.F03-04, AC-M4.4.F03-05
Options: A) A single conditional update: set status only where it is still Pending Approval (or Approved+System for a human approval). It runs in the same transaction as the approval record and the audit/outbox row. A losing second attempt gets "already decided". Each check is done again inside the transaction: approver role or list membership, self-approval option, project not archived, policy result still not Blocked. B) An application lock per run. C) Allow many decisions and take the latest.
Trade-offs: A is the "atomic first-valid decisive transition" S-REQ recommends (F7-023), with no extra locking infrastructure. B is more code. C breaks FR-M4-028.
Recommendation: A. A policy reevaluation that turns a pending run Blocked uses the same conditional update, so it never overwrites a decision.
Cross-module impact: the M2 signer reads the persisted state only. M5 archive freezes decisions. M5 audit outbox (IMP-X).
Scope: NOW (rule #3: approval integrity)
Needs owner decision: No
Status: Proposed
Labels: none.

### IMP-M4-003 — Which policy version applies, how rules combine, and what the default policy is (DEC-M4-004)
Serves: FR-M4-016, FR-M4-017, FR-M4-018, FR-M4-019, FR-M4-020, FR-M4-021, FR-M4-048, FR-M4-049, DEC-M4-004, AC-M4.3.F01-01…04, AC-M4.3.F02-01…05
Options (binding): A) The version that is current when the Policy stage starts; it is recorded on the result. Reevaluation (FR-M4-049) creates a new result row with the newer version and keeps the old one. B) Bind at run creation, like the config (IMP-M1-004).
Options (precedence): A) Blocked > Review required > Allowed (any blocking rule wins). B) First matching rule wins (ordered list).
Options (default policy v1, created with each new project): A) Block on High findings; Review required on Medium findings; "Require human approval" on. B) Empty policy (everything Allowed). C) A) plus "Require all tests pass".
Trade-offs: binding at evaluation is natural with save-time reevaluation, and needs no rebinding later. Ordered rules are flexible but harder to explain. An empty default lets risky runs through. Test failures already end the run as Test failed, so a tests rule adds nothing.
Recommendation: binding A, precedence A, default A (matches the S-REQ example rules in M4.3.F01 inputs).
Cross-module impact: M5 project creation must create policy v1 through M4 (IMP-C). M1 Policy stage. The M5 report shows the policy version.
Scope: NOW (rule #1, #5: project creation in sprint 1 needs a default)
Needs owner decision: Yes (default rules are a product choice)
Status: Open
Labels: none.

### IMP-M4-004 — Finding severity and scan status values
Serves: FR-M4-002, FR-M4-004, FR-M4-010, FR-M5-065, FR-M5-085, AC-M4.1.F01-02, AC-M4.1.F02-01, AC-M4.1.F02-02
Options: A) Finding severity = Slither's own levels: High, Medium, Low, Informational, Optimization. Confidence is stored separately. Scan status = Running | Succeeded | Failed, with a failure reason (Timeout, Tool error, Unreadable output). Runs that stopped before Slither have no scan record. B) A ChainOps scale (Critical/High/Medium/Low/Info) mapped from Slither. C) Store Slither's raw values only, with no enum.
Trade-offs: A needs no mapping and stays faithful to the tool. Figma's "Block release on critical severity findings" has no Slither equivalent, so it should be removed (design sync). B looks like other tools but invents a "Critical" level. C gives policy rules nothing reliable.
Recommendation: A. Keep finding severities clearly separate from M3 alert severities (Critical/Warning/Info, FR-M3-045); they are different enums.
Cross-module impact: M5 dashboard and report. Policy rules. IMP-D enums.
Scope: NOW (rule #2)
Needs owner decision: No
Status: Proposed
Labels: Slither detector severities High, Medium, Low, Informational, Optimization and confidence High/Medium (others may exist) [https://github.com/crytic/slither/wiki/Detector-Documentation, wiki page current on 2026-12-02 (not versioned), checked 2026-12-02]. Pin the Slither version in the runner image (IMP-S) and re-check then.

### IMP-M4-005 — Finding identity, presence vs acknowledgement, branch baseline and reappearance (DEC-M4-002, DEC-M4-003)
Serves: FR-M4-007, FR-M4-008, FR-M4-009, FR-M4-010, FR-M4-012, FR-M4-014, FR-M4-015, BR-005, DEC-M4-002, DEC-M4-003, AC-M4.2.F01-01…04, AC-M4.2.F02-01…04
Options: A) Two separate dimensions. `presence` = New | Still present | Fixed, computed only from successful, complete scans of `main` runs, compared with the previous successful `main` scan. `acknowledged` = a flag with by/at/note, PM only, reversible by the PM (audited). It stays until the finding is Fixed. Identity = hash of (detector, contract, normalized source location/code evidence), as F7-F1 says. A finding that comes back after Fixed becomes New again under the same identity, with a history entry "reappeared". "Open" (Figma) = presence ≠ Fixed. Non-main runs show their scan findings without changing presence. B) One status field New/Still present/Fixed/Acknowledged. C) Track presence per branch.
Trade-offs: A follows D-STATE-008 (independent concepts) and is simple for main-only releases. B can't show "acknowledged and still present". C multiplies the records.
Recommendation: A.
Cross-module impact: M5 dashboard "open findings" and report. The approval review screen.
Scope: NOW (rule #2: names shown by M5; rule #6: schema)
Needs owner decision: Yes (DEC-M4-003 is marked as a product decision; main-only baseline)
Status: Open
Labels: ASSUMPTION: Slither JSON output gives enough location data for a stable identity. Verify in the Slither spike.

### IMP-M4-006 — Is there an independent "Run security scan" outside a pipeline run? (GAP-M4-003)
Serves: FR-M4-001, FR-M1-037, FR-M1-033, GAP-M4-003
Options: A) No. In MVP the only scan is the Slither stage of a run; "rescan" = start a new run (manual run on `main`). The popup is removed or becomes a shortcut to "Run pipeline". B) Rescan a finished run's commit in a new container, stored as an extra scan that doesn't change the run's policy or approval. C) A rescan that updates the run's evidence.
Trade-offs: A keeps one sandbox path and immutable evidence. B adds a second execution path for untrusted code and a second evidence type. C breaks immutability.
Recommendation: A.
Cross-module impact: the M1 sandbox (one path). Design sync for Figma 5266:42791.
Scope: NOW (rule #3: running untrusted code)
Needs owner decision: Yes (removes a designed feature)
Status: Open
Labels: none.

### IMP-M4-007 — Minimum test coverage (80%) and fork-test evidence: in scope? (GAP-M4-011)
Serves: FR-M4-017, FR-M1-036, GAP-M4-011
Options: A) Out of MVP: remove them from the policy UI. B) Coverage in scope: the Test stage runs coverage, and the policy has a minimum-coverage rule. C) Show only, no gate.
Trade-offs: A matches the PDF baseline. B adds work in M1 (coverage tool, longer runs, new evidence) and M4 (rule). C shows numbers nobody acts on.
Recommendation: A.
Cross-module impact: M1 Test stage evidence. M4 policy rules.
Scope: NOW (rule #1: would change M1's stage output)
Needs owner decision: Yes (scope)
Status: Open
Labels: none.

### IMP-M4-008 — Do Developers on the run-approver list get "run waiting for approval"? (DEC-M4-012)
Serves: FR-M4-041, FR-M5-071, DEC-M4-012, DEC-M4-010
Options: A) Yes: PMs and listed Developers, excluding the person who started the run unless self-approval is on. B) PMs only (as FR-M4-041 is written). C) PMs, plus listed Developers only when no PM is a candidate approver.
Trade-offs: A tells everyone who can act. B may leave runs waiting when PMs are busy. C is complicated.
Recommendation: A (S-REQ already says PROPOSED yes). Needs an RCR on FR-M4-041 and FR-M5-071 wording if accepted.
Cross-module impact: M5 recipient resolution (IMP-C).
Scope: NOW (rule #1)
Needs owner decision: Yes
Status: Open
Labels: RCR-cand-M4-c.

### M4 LATER items

### LATER-M4-001 — Parsing Slither JSON, mapping detector IDs to finding codes (e.g. SLT-001), malformed output
Serves: FR-M4-004, FR-M4-005 | Needed by: M4.1.F02
Constraints from NOW decisions: severity/scan status (IMP-M4-004); stage contract (IMP-C)
Recommended starting option (non-binding): parse `--json` output; unreadable output → scan Failed (Unreadable output) → run Execution error.

### LATER-M4-002 — Per-scan observation records (scan ↔ finding)
Serves: FR-M4-011, FR-M4-012 | Needed by: M4.1.F02
Constraints from NOW decisions: finding identity (IMP-M4-005)
Recommended starting option (non-binding): a module-private `scan_findings (scan_id, finding_id, location)` table.

### LATER-M4-003 — Security overview metrics: week boundary and time zone
Serves: FR-M4-010 | Needed by: M4.2.F01
Constraints from NOW decisions: UTC storage (IMP-X)
Recommended starting option (non-binding): ISO week in UTC; "open now" = presence ≠ Fixed.

### LATER-M4-004 — Acknowledge/undo dialog, required note and display
Serves: FR-M4-014, FR-M4-015 | Needed by: M4.2.F02
Constraints from NOW decisions: IMP-M4-005; audit catalogue (IMP-C)
Recommended starting option (non-binding): note required (10–500 characters); undo by the PM, audited.

### LATER-M4-005 — "Changes since last approved run" baseline on the review screen
Serves: FR-M4-024 | Needed by: M4.4.F01
Constraints from NOW decisions: approval states (IMP-M4-001)
Recommended starting option (non-binding): compare with the latest human-Approved `main` run; show a commit list and changed findings; "no baseline" for the first approval.

### LATER-M4-006 — Policy rule format, operators and editor
Serves: FR-M4-016, FR-M4-021 | Needed by: M4.3.F01
Constraints from NOW decisions: precedence and defaults (IMP-M4-003); severity enum (IMP-M4-004)
Recommended starting option (non-binding): a fixed set of rules with toggles (block on severity ≥ X, review on severity = Y); stored as JSON with a schema version.

### LATER-M4-007 — Showing source lines in finding detail (no source copy is kept)
Serves: FR-M4-013, FR-M1-010 | Needed by: M4.2.F02
Constraints from NOW decisions: no stored repository copy (FR-M1-010); masking (IMP-S)
Recommended starting option (non-binding): capture a ±5-line snippet per finding during the Slither stage, stored with the scan.

### LATER-M4-008 — Concurrent policy saves and running the reevaluation
Serves: FR-M4-049 | Needed by: M4.3.F01
Constraints from NOW decisions: IMP-M4-002 conditional updates; queue conventions (IMP-X)
Recommended starting option (non-binding): unique (project, version); reevaluation as one pg-boss job per save; it skips runs that are no longer pending.

### LATER-M4-009 — Approvals list columns, search, page size
Serves: FR-M4-023 | Needed by: M4.4.F01
Constraints from NOW decisions: IMP-M4-001 filters
Recommended starting option (non-binding): columns from the Figma header (run, status, decided by, decided at, note, action); 15 per page.

### LATER-M4-010 — Scan list "vs previous scan" comparison
Serves: FR-M4-011 | Needed by: M4.1.F02
Constraints from NOW decisions: IMP-M4-005
Recommended starting option (non-binding): +new / −fixed counts against the previous successful scan of the same branch.

### LATER-M4-011 — Reject reason input and validation UI (GAP-M4-009); Back-to-Approvals target (GAP-M4-008)
Serves: FR-M4-026, GAP-M4-008, GAP-M4-009 | Needed by: M4.4.F02
Constraints from NOW decisions: API error format (IMP-X)
Recommended starting option (non-binding): a modal with a required textarea (min 10 chars); server validation is the authority.

### LATER-M4-012 — Read-only Slither configuration shown in M1 settings
Serves: FR-M1-037, GAP-M1-009 | Needed by: M4.1.F01
Constraints from NOW decisions: runner image (IMP-S)
Recommended starting option (non-binding): fixed detectors (Slither defaults) in MVP; no repository `slither.config.json`.

### LATER-M4-013 — Policy endpoints and review page data assembly
Serves: FR-M4-024, FR-M4-016 | Needed by: sprint 3
Constraints from NOW decisions: API conventions (IMP-X); M1 run evidence reads (IMP-C)
Recommended starting option (non-binding): one review endpoint returning the composed evidence; M1 data through the M1 service interface.

### LATER-M4-014 — Multi-approver voting after MVP (DEC-M4-006 remainder)
Serves: FR-M4-028, DEC-M4-006 | Needed by: post-MVP
Constraints from NOW decisions: IMP-M4-001/002 (single decision)
Recommended starting option (non-binding): not built; `required_approvals` stays 1.

### M4 handed to other areas
- M1↔M4 Slither/Policy invocation (DEC-M4-001 = DEC-M1-004) → IMP-C.
- Deployment-gate query, reevaluation trigger, policy-evaluation record contract → IMP-C.
- Who may edit the policy (Owner/Admin "Yes*" vs PM; GAP-M4-002 = DEC-M5-001) → IMP-S.
- Storage of `allow_self_approval`, the run-approver list and the human-approval toggle (DEC-M4-009/010) → IMP-D. Their audit events → IMP-C.
- Governance audit and notification payloads (DEC-M4-007 = DEC-M5-009) → IMP-C.
- Permission catalogue rows: Developer read-only access to Approvals; acknowledge = PM only → IMP-C.
- Audit integrity for denied approvals (FR-M4-035) → IMP-S.

### M4 RCR candidates
- **RCR-cand-M4-a:** GAP-M4-001 text ("every target requires run-level **PM** approval … **no Local approval exception**") and the M4 Data-Contracts `approvals` row ("Created by: Authorized **PM** decision") conflict with C-44/BR-022 (automatic Local approval by the system) and RC-02 (listed Developers decide).
- **RCR-cand-M4-b:** FIGMA-CHANGES-REQUIRED GAP-M4-005 says "preserve valid configured multi-approval count". This conflicts with F7-D (one decision per run) and with M4 Open-Decisions' updated GAP-M4-005 text.
- **RCR-cand-M4-c:** FR-M4-041 and FR-M5-071 ("waiting → project PMs") must be changed if IMP-M4-008 is accepted.

---

## M5 — Platform & Access (owner: Member 5)

### M5 requirements index
- **FR range:** FR-M5-001 … FR-M5-093 (93). **BR:** BR-001, BR-017, BR-021 (settings), BR-023, BR-024.
- **Features (20):** M5.1.F01; M5.2.F01–F04 (identity); M5.3.F01–F03 (organizations); M5.4.F01–F03 (projects incl. archive/delete); M5.5.F01–F03 (roles, invitations, members); M5.6.F01 (dashboard); M5.7.F01–F02 (notifications); M5.8.F01–F02 (audit); M5.9.F01 (release report).
- **ACs:** 20 feature sections in `Acceptance-Criteria.md` + AC-M5.3.F03-A1, AC-M5.4.F03-A1…A4, AC-M5.5.F03-A1.
- **Main S-REQ references:** `02-Modules/M5-Platform-and-Access/` (Requirements incl. FR-M5-089…093, Interface-Contracts IF-M5-001…021, Data-Contracts, Workflows FLOW-M5-001…020, Open-Decisions, Figma-Gaps GAP-M5-001…009, Submodules/*/README.md); `01-Requirements/Permissions-and-RBAC.md`; `FINAL-OPEN-DECISIONS.md §M5` + December additions; `FIGMA-CHANGES-REQUIRED.md` (DS-01, DS-07, DS-09, DS-11, DS-12).

### M5 decision-register walk
| Record | Status in S-REQ | Classified as |
|---|---|---|
| DEC-M5-001 (aliases GAP-M4-002, DEC-M1-010) | OPEN | Handed to IMP-S (authorization, "Yes*" safe default) + IMP-C permission catalogue |
| DEC-M5-002, DEC-M5-007 | RESOLVED | Decided |
| DEC-M5-003 (alias GAP-M5-008) | OPEN for deletion | NOW **IMP-M5-002** |
| DEC-M5-004 | OPEN | Handed to IMP-S (sessions, hashing, throttling) |
| DEC-M5-005 (alias GAP-M5-004) | OPEN | Handed to IMP-S (reset tokens, e-mail transport). Invalid-token UI → LATER-M5-003 |
| DEC-M5-006 | OPEN | NOW **IMP-M5-001** |
| DEC-M5-008 (alias of DEC-M4-006) | PARTIALLY RESOLVED | Decided for MVP (one decision) |
| DEC-M5-009 (aliases DEC-M1-005, DEC-M2-008, DEC-M3-010, DEC-M4-007) | OPEN | Handed to IMP-C (audit/notification API and event catalogue) + IMP-X (outbox) |
| DEC-M5-010 | OPEN | NOW **IMP-M5-004** |
| DEC-M5-011 | OPEN | Handed to IMP-S (audit integrity, redaction, system actor). Retention period → LATER-M5-011 |
| DEC-M5-012 | OPEN | NOW **IMP-M5-006** |
| DEC-M5-013 | DECIDED; storage OPEN | Storage → IMP-D (projects archived state). Enforcement → IMP-C |
| DEC-M5-014 | DECIDED; audit entries + deletion cascade OPEN | Cascade → NOW **IMP-M5-003**. Audit entries → IMP-C |
| GAP-M5-001, 002, 003, 006 | fixed/superseded in design | Decided (DS-01, DS-09, DS-11) |
| GAP-M5-005 | design gap | LATER-M5-008 |
| GAP-M5-007 | OPEN design | LATER **LATER-M5-004** (editor). Sign-out invalidation → IMP-S |
| GAP-M5-009 | fixture inconsistency | Covered by IMP-M5-004 ("latest release" definition) |

### M5 feature-blocker walk
| Feature | Remaining blockers → where they went |
|---|---|
| M5.1.F01 | Content, copy, accessibility, routes → LATER-M5-001 + IMP-X route layout |
| M5.2.F01 | Email normalization, hash algorithm, session → IMP-S. Terms versioning → LATER-M5-002. Verification policy → IMP-S |
| M5.2.F02 | Session vs token, expiry, throttling, error wording → IMP-S |
| M5.2.F03 | Provider, token lifetime/format, enumeration → IMP-S. Invalid-token UI → LATER-M5-003 |
| M5.2.F04 | Editable fields, e-mail change → LATER-M5-004 (+IMP-S for verification). Sign-out scope → IMP-S |
| M5.3.F01 | Slug rules, team size → LATER-M5-005. Ownership transaction → IMP-D |
| M5.3.F02 | Owner/Admin visibility → IMP-S (DEC-M5-001). Selection persistence → LATER-M5-006. After access removal → IMP-M5-005 |
| M5.3.F03 | Transfer/delete → decided (BR-024) + IMP-M5-003. Editable fields, integration errors → LATER-M5-007 |
| M5.4.F01 | Creator role → decided. Developer wording → decided. Failed first-run enqueue → IMP-C. Non-main default → IMP-M1-007 |
| M5.4.F02 | Approval count → decided (none). Settings authority → IMP-S. Integration operations → LATER-M5-007 |
| M5.4.F03 (BLOCKED) | Delete semantics → IMP-M5-002. Archive → decided; storage → IMP-D |
| M5.5.F01 | Matrix vs prose → IMP-S. Authorization interface payload → IMP-C. Revocation caching → IMP-M5-005 + IMP-S |
| M5.5.F02 | Channel, token, expiry, matching, resend/revoke → IMP-M5-001 (+LATER-M5-009 UI) |
| M5.5.F03 | Owner transfer/removal → decided. Role changes during active work, pending invitations → IMP-M5-005. E-mail changes → LATER-M5-004 |
| M5.6.F01 | Refresh cadence, partial errors, empty states → LATER-M5-010. Latest release → IMP-M5-004 |
| M5.7.F01 | Payloads, producer trust, dedup, retry → IMP-C + IMP-X. Resource access on click → IMP-S |
| M5.7.F02 | Mark-read rules, bulk scope, pagination, states → LATER-M5-008 |
| M5.8.F01 | System actor, immutability, retention, append rights, coupling, redaction → IMP-S + IMP-X outbox (retention → LATER-M5-011) |
| M5.8.F02 | Org vs project scope, dates, search, export, historical links → LATER-M5-012 + IMP-S (CSV) |
| M5.9.F01 | Release identity, version, permission, export, snapshot → IMP-M5-004 |

### M5 state machines (S-REQ names)
| Machine | States (exact S-REQ names) | Source | Conflict / gap |
|---|---|---|---|
| Invitation | `status` field; only "Pending" is named; `expires_at` exists | FR-M5-013, FR-M5-060, Data-Contracts | Full set OPEN (DEC-M5-006) → IMP-M5-001 |
| Project lifecycle | active (implicit) → archived → restored (BR-023); delete semantics OPEN | FR-M5-090/091, FR-M5-011 | → IMP-M5-002; storage → IMP-D |
| Organization | exists → deleted (Owner only, typed confirmation) | FR-M5-092 | Cascade → IMP-M5-003 |
| Organization role | owner, admin, member (exactly one Owner) | FR-M5-051, BR-024 | — |
| Project role | pm, developer (+ run-approver list) | FR-M5-052/053 | — |
| Notification | unread / read (`read_at`) | FR-M5-078 | — |
| Membership | active → removed (records kept; can be re-invited) | FR-M5-093 | Effects → IMP-M5-005 |

### M5 NOW items

### IMP-M5-001 — Invitation states, delivery, identity matching and lifetime (DEC-M5-006)
Serves: FR-M5-013, FR-M5-044, FR-M5-057, FR-M5-058, FR-M5-059, FR-M5-060, FR-M5-062, FR-M5-063, DEC-M5-006
Options: A) States: Pending → Accepted | Revoked | Expired (Expired is derived from `expires_at`, 7 days). Delivery: the inviter gets a copyable invitation link, and an e-mail is also sent when the install has e-mail configured (the same transport as password reset, IMP-S). Acceptance requires a signed-in user whose normalized e-mail equals the invitation e-mail. Re-inviting the same e-mail + scope replaces the pending invitation. B) E-mail only. C) Accept by link alone, without matching the e-mail.
Trade-offs: A works for self-hosters without e-mail and keeps the "one e-mail, one role" rule (FR-M5-057). B fails when no e-mail provider is set up. C lets a forwarded link grant access to the wrong person (security).
Recommendation: A. A "Declined" state is not added (not in S-REQ).
Cross-module impact: the IMP-S e-mail transport and token design; e-mail normalization (IMP-S); organization deletion removes pending invitations (IMP-M5-003).
Scope: NOW (rule #3: grants access)
Needs owner decision: Yes (delivery channel and lifetime are product choices)
Status: Open
Labels: PROPOSED state names Accepted/Revoked/Expired.

### IMP-M5-002 — What does "Delete project" do? (DEC-M5-003, M5.4.F03 BLOCKED)
Serves: FR-M5-010, FR-M5-011, FR-M5-049, FR-M5-050, FR-M1-048, FR-M1-054, FR-M2-043, BR-003, BR-023, DEC-M5-003, AC-M5.4.F03-A1…A4
Options: A) Delete is a tombstone. Only an archived project can be deleted (typed confirmation, PM/Owner/Admin). The project then disappears from all lists and reads. All records are kept (runs, artifacts, Registry, audit) and only the audit trail keeps referring to it. Wallet keys are destroyed (crypto-shred) after the deletion is confirmed. B) Hard delete with cascade, allowed only when the project has no deployments. C) Remove Delete from MVP; Archive only (needs an RCR on FR-M5-011/049/050).
Trade-offs: A satisfies "runs never deleted" and "delete is in scope", and is cheap (one flag that every module's queries respect). Storage is never freed. B frees storage but contradicts immutable history and breaks audit links. C is the simplest but changes requirements.
Recommendation: A, reusing the archive machinery (BR-023): archive first, then delete = archive + hidden + keys destroyed.
Cross-module impact: every module's project-scoped queries must exclude deleted projects (the permission guard / project context in IMP-C). M1 keys (IMP-M1-010). M3 watchers stay paused. Audit "Project deleted".
Scope: NOW (rule #1, #6)
Needs owner decision: Yes (BLOCKED feature; product semantics)
Status: Open
Labels: GAP-M5-008 copy ("artifacts/records may disappear") must change to match.

### IMP-M5-003 — What does organization deletion remove? (DEC-M5-014 cascade)
Serves: FR-M5-092, FR-M5-093, FR-M5-037, BR-024, DEC-M5-014, AC-M5.3.F03-A1
Options: A) Org deletion = tombstone of the org and all its projects (each archived + deleted per IMP-M5-002). Memberships and pending invitations are removed. The GitHub installation record is marked Disconnected, and the Owner is told to uninstall the App on GitHub. Watchers stop. Wallet keys are destroyed. Refused while any deployment in the org is Pending or Unknown. B) Hard delete of all org data. C) Same as A, but keep keys.
Trade-offs: A matches FR-M5-092 ("removes its projects, members and GitHub connection") as far as users can see, and keeps immutable evidence consistent with IMP-M5-002. B is GDPR-like cleanliness but breaks immutability rules. C leaves usable keys belonging to a deleted org.
Recommendation: A.
Cross-module impact: M1 (installation, keys), M2 (refusal check), M3 (watchers), M5 audit. Who can still read the audit of a deleted org (nobody in-app; operators only) → IMP-S.
Scope: NOW (rule #1, #3: keys)
Needs owner decision: Yes
Status: Open
Labels: none.

### IMP-M5-004 — What is a "release" for the report and the dashboard? (DEC-M5-010)
Serves: FR-M5-020, FR-M5-064, FR-M5-085, FR-M5-086, FR-M5-087, FR-M5-088, FR-M2-057, DEC-M5-010, GAP-M5-009
Options: A) One release = one Registry entry (a confirmed, registered deployment). The report is identified by the Registry entry ID and shows the family version (IMP-M2-004). "Latest release" on the dashboard = the newest Active entry per environment. The report shows live data with a "generated at" time (monitoring health is live). Export = a printable HTML page saved as PDF by the browser, plus JSON. Permission = any project member. B) Release = run. C) A stored snapshot report table.
Trade-offs: A needs no new entity and follows FR-M5-020's chain (commit → … → Registry → monitoring). B misses which address was deployed. C adds storage and goes stale.
Recommendation: A.
Cross-module impact: M2 identity/version (IMP-M2-004). M3 monitoring read. M1/M4 evidence reads (IMP-C). The dashboard (DS-07 "latest validated candidate" rename).
Scope: NOW (rule #1: composition across all modules)
Needs owner decision: Yes (export format and permission)
Status: Open
Labels: none.

### IMP-M5-005 — What happens to someone's work when they are removed or their role changes?
Serves: FR-M5-014, FR-M5-061, FR-M5-062, FR-M5-093, FR-M4-033, FR-M3-050, BR-024, AC-M5.5.F03-A1
Options: A) On project-member removal or a role change: remove them from the run-approver list if they are no longer a Developer (PMs don't need the list) and from alert-rule named recipients. Keep their runs, approvals and audit records. Their in-flight runs continue. Every request re-checks membership; nothing is cached in a session. On org-member removal, apply the same to every project in that org. B) Freeze their in-flight runs. C) Cache permissions per session.
Trade-offs: A is consistent and immediate. B punishes the project. C leaves removed users with access until their session expires.
Recommendation: A.
Cross-module impact: M4 approver list. M3 recipients. The permission guard (IMP-C/IMP-S).
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed
Labels: none.

### IMP-M5-006 — Hide or disable actions the user can't perform? (DEC-M5-012)
Serves: FR-M5-055, FR-M1-031, FR-M4-037, DEC-M5-012
Options: A) Hide actions the user's role can never perform in this context. Disable (with a short reason) actions that are temporarily not allowed by state: archived project, run not eligible, self-approval off, deployment Unknown. The backend always checks anyway. B) Always disable with a reason. C) Always hide.
Trade-offs: A avoids clutter and explains temporary blocks. B shows clutter to read-only users. C confuses users who can't tell why a button is missing.
Recommendation: A, written as a platform UI convention with one correct and one incorrect example.
Cross-module impact: every module's UI; the permission check endpoint (IMP-C).
Scope: NOW (rule #4: platform-wide convention)
Needs owner decision: No
Status: Proposed
Labels: none.

### M5 LATER items

### LATER-M5-001 — Public page content, copy, routes and accessibility target
Serves: FR-M5-001, FR-M5-021, FR-M5-022 | Needed by: M5.1.F01
Constraints from NOW decisions: app route layout (IMP-X)
Recommended starting option (non-binding): static pages under `/`, `/workflow`, `/security`, `/docs`; WCAG 2.1 AA as the target.

### LATER-M5-002 — Terms/privacy acceptance versioning
Serves: FR-M5-023 | Needed by: M5.2.F01
Constraints from NOW decisions: none
Recommended starting option (non-binding): store `terms_accepted_at` and a `terms_version` string.

### LATER-M5-003 — Reset-token screens: new password, invalid/expired/used token (GAP-M5-004)
Serves: FR-M5-028, FR-M5-029, FR-M5-030 | Needed by: M5.2.F03
Constraints from NOW decisions: token design and anti-enumeration (IMP-S)
Recommended starting option (non-binding): one generic "link invalid or expired" screen with a "send a new link" action.

### LATER-M5-004 — Own account editor: editable fields, e-mail change, password change (GAP-M5-007)
Serves: FR-M5-005, FR-M5-031, FR-M5-032 | Needed by: M5.2.F04
Constraints from NOW decisions: session revocation and re-authentication (IMP-S); invitation e-mail matching (IMP-M5-001)
Recommended starting option (non-binding): name and password editable; e-mail change needs the current password and confirmation through e-mail (or is disabled where no e-mail is configured).

### LATER-M5-005 — Organization slug rules, reserved names, meaning of team size
Serves: FR-M5-033 | Needed by: M5.3.F01
Constraints from NOW decisions: URL/path scoping (IMP-X)
Recommended starting option (non-binding): lowercase `[a-z0-9-]{3,40}`, a reserved list (api, admin, settings…); team size is informational only.

### LATER-M5-006 — Remembering the selected organization and project
Serves: FR-M5-036 | Needed by: M5.3.F02
Constraints from NOW decisions: route layout (IMP-X)
Recommended starting option (non-binding): the org slug in the URL; the last used org in browser storage.

### LATER-M5-007 — Editable organization/project fields; Integrations page errors
Serves: FR-M5-038, FR-M5-039, FR-M5-046 | Needed by: M5.3.F03, M5.4.F02
Constraints from NOW decisions: repository immutable (DEC-M1-019); connection statuses (IMP-M1-012)
Recommended starting option (non-binding): name/description editable; slug fixed after creation.

### LATER-M5-008 — Notification inbox: mark-read on open, bulk scope, order, pagination, filters (GAP-M5-005)
Serves: FR-M5-017, FR-M5-076, FR-M5-077, FR-M5-078 | Needed by: M5.7.F02
Constraints from NOW decisions: live-update transport (IMP-X)
Recommended starting option (non-binding): opening an item marks it read; "Mark all read" = all of the user's notifications in the current org; newest first; 20 per page.

### LATER-M5-009 — Invitation management screens: pending list, revoke, resend
Serves: FR-M5-060 | Needed by: M5.5.F02
Constraints from NOW decisions: IMP-M5-001
Recommended starting option (non-binding): a Team Info table with Copy link / Revoke actions.

### LATER-M5-010 — Dashboard refresh cadence, partial-source errors, empty states, metrics
Serves: FR-M5-064, FR-M5-065, FR-M5-066, FR-M5-067 | Needed by: M5.6.F01
Constraints from NOW decisions: read contracts (IMP-C); "latest release" (IMP-M5-004); Neon budget (IMP-X)
Recommended starting option (non-binding): load on view and refresh every 30 s while visible; each card shows its own error.

### LATER-M5-011 — Notification and audit retention periods
Serves: FR-M5-078, FR-M5-080, DEC-M5-011 | Needed by: before the hosted launch
Constraints from NOW decisions: audit integrity (IMP-S); Neon 1 GB storage limit (IMP-X)
Recommended starting option (non-binding): notifications 90 days; audit kept for the project's life.

### LATER-M5-012 — Audit search: scope, dates and time zone, matching, sort, export, links to deleted resources
Serves: FR-M5-019, FR-M5-082, FR-M5-083, FR-M5-084 | Needed by: M5.8.F02
Constraints from NOW decisions: audit read permission (IMP-C); CSV escaping (IMP-S); deleted-project rule (IMP-M5-002)
Recommended starting option (non-binding): org-level view for Owner/Admin, project view for PM; UTC dates shown locally; links to deleted resources shown as plain text.

### LATER-M5-013 — Wizard draft/cancel behaviour and partial failure of invitations at project creation
Serves: FR-M5-009, FR-M5-041, FR-M5-044 | Needed by: M5.4.F01
Constraints from NOW decisions: first-run scheduling contract (IMP-C)
Recommended starting option (non-binding): no drafts; the project is created even if an invitation fails, and the failure is listed on the dashboard.

### LATER-M5-014 — Archive/restore and transfer-ownership dialogs and banners
Serves: FR-M5-090, FR-M5-091, FR-M5-092, FR-M5-093, DS-12 | Needed by: M5.4.F03, M5.3.F03
Constraints from NOW decisions: hide/disable convention (IMP-M5-006)
Recommended starting option (non-binding): a read-only banner on archived projects; typed confirmation for org delete only.

### LATER-M5-015 — Governance tab UI (run-approver list, self-approval, human approval toggle)
Serves: FR-M5-047, FR-M5-089, FR-M4-031, FR-M4-048, DS-01 | Needed by: M5.4.F02
Constraints from NOW decisions: settings storage (IMP-D); approval states (IMP-M4-001)
Recommended starting option (non-binding): the PM edits, others view read-only; each change is audited.

### LATER-M5-016 — Platform endpoints (auth, org, project, members, notifications, audit)
Serves: FR-M5-002…FR-M5-093 | Needed by: sprint 1–3
Constraints from NOW decisions: API conventions (IMP-X); auth ADR (IMP-S)
Recommended starting option (non-binding): designed per feature following the API conventions.

### M5 handed to other areas
- Authentication, sessions, password hashing, throttling, sign-out invalidation (DEC-M5-004, GAP-M5-007 part) → IMP-S.
- Password-reset tokens and e-mail transport (DEC-M5-005) → IMP-S.
- Audit integrity, system actor, redaction (DEC-M5-011) → IMP-S.
- "Yes*" Owner/Admin project scope; authorization guard; access re-checks (DEC-M5-001) → IMP-S + IMP-C permission catalogue.
- recordAudit and notification APIs, event catalogue, dedup, outbox (DEC-M5-009 and aliases) → IMP-C + IMP-X.
- Shared tables (users, orgs, memberships, invitations, projects incl. archived/governance fields, notifications, audit_events) → IMP-D.
- Archive enforcement across modules → IMP-C.
- First-run scheduling contract with M1 and failure compensation → IMP-C.
- App route layout from the Finalized sidebar → IMP-X.

### M5 RCR candidates
- **RCR-cand-M5-a:** IF-M5-010 still lists "required approval count" as an input and "invalid approval count once limits defined" as an error. This conflicts with F7-D/FR-M5-089 (no count in MVP).
- **RCR-cand-M5-b:** M5 Data-Contracts `organizations` still says "deletion/ownership-transfer unspecified". This is now decided (BR-024, FR-M5-092). Editorial.
- **RCR-cand-M5-c:** FR-M5-011, FR-M5-049 and FR-M5-050 (delete) only need an RCR if the owner picks IMP-M5-002 option C (no delete in MVP).

---

## Questions for the lead

1. **S-CTX / S-DEC2 access.** I could not read them (this sub-agent has no Projects tool). Please confirm that nothing in them changes the M1–M5 items beyond the master prompt §1.3 summary. In particular: is any limit or default already fixed (DEC-M1-002), and was the watcher poll interval discussed?
2. **Neon budget owner.** IMP-M3-001 depends on the IMP-X pg-boss polling estimate. If pg-boss polling alone keeps Neon awake, the watcher design matters less, and the owner faces one larger choice (e.g. a longer pg-boss poll interval, or the hosted instance using the Compose postgres). Please merge IMP-M3-001 with the IMP-X item.
3. **Editorial misses vs RCRs.** RCR-cand-M2-a/b/c, M3-a/b, M4-a/b and M5-a/b are reconciliation misses (texts RC-01/02/04/11/12 should have changed). Should they go to Requirement-Change-Requests.md, or to a separate "reconciliation errata" list that doesn't need a gate?
4. **Who records shared enums.** I proposed run status/outcome, deployment status, Registry statuses, watcher states, alert states, approval states/source, finding presence and severity. IMP-D should own the final list. Please make sure the two agree when merging.
5. **DEC-M1-002 split.** I put the numeric values here (IMP-M1-005, owner decision) and left the enforcement mechanism to IMP-S. Please keep one item at Gate 1.
6. **"Also watch contracts added manually" (FR-M1-059, default off).** Its meaning is unclear: the Registry contains only M2 deployments, and M3 manual "Add Contract" already picks Registry contracts (FR-M3-003). Is it meant for a future "import an external contract" feature? It needs an owner answer or a wording RCR.
7. **Hardhat facts not yet verified:** whether a Hardhat node restart changes block/genesis hashes (IMP-M2-005), and whether type-2 transactions work on the stack's Hardhat node (IMP-M2-008). I recommend adding both to the week-1 spikes.
