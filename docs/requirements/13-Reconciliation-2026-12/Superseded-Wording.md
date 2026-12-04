# Superseded wording — December 2026 reconciliation

Every edit made to the 21 Nov 2026 package, in the order applied. **Previous** is the exact original text (verbatim); **Now** is the replacement. Entries are referenced from the edited files as (Updated Dec 2026 — RC-xx, E-nnnn). CSV edits show the original cell; full original rows are in [Superseded-CSV-Rows.csv](Superseded-CSV-Rows.csv). Original diagram sources are in [Superseded-Diagrams](Superseded-Diagrams/). The untouched original package is `ChainOps-Documentation-Final-2026-11-21.zip`.

Total entries: 400.


## E-0001 · RC-01 · replace

`01-Requirements/Business-Rules.md`, line 6

**Previous:**

```text
| BR-002 | Run initiator cannot approve their own run; an authorized different PM must approve; duplicate approval records cannot count twice | Agreed M2 decision (2026-11-19); §8.4 p16
```

**Now:**

```text
| BR-002 | Duplicate approval records never count twice. The run initiator can approve their own run only when the project's self-approval option is on (BR-021) | Agreed M2 decision (2026-11-19); F7-B (27 Nov 2026); owner decision 30 Nov 2026; §3 p4; §8.4 p16
```


## E-0002 · RC-02/RC-04 · replace

`01-Requirements/Business-Rules.md`, line 10

**Previous:**

```text
| BR-006 | PM approval is attached to the Pipeline Run and is required for deployment to any policy-allowed target; no separate approval per network/deployment; M2 rechecks at signing | Agreed M2 decision (2026-11-19)
```

**Now:**

```text
| BR-006 | One approval decision is attached to the Pipeline Run and is required for deployment to every target; no separate approval per network/deployment; M2 rechecks at signing. Approvers are the project PM and Developers on the project's run-approver list; for Local Hardhat only, Approved may also be set automatically (BR-022) | Agreed M2 decision (2026-11-19); F7-A (27 Nov 2026); owner decisions 30 Nov 2026
```


## E-0003 · RC-13 · replace

`01-Requirements/Business-Rules.md`, line 20

**Previous:**

```text
| BR-016 | Repeat evaluation avoids unnecessary alert duplicates; grouping/reopen policy must be defined | §7.6 pp14–15
```

**Now:**

```text
| BR-016 | Repeat evaluation avoids unnecessary alert duplicates. A new occurrence after resolution creates a new alert; reprocessing the same rule version and canonical event never creates a duplicate (C-07, 26 Nov 2026). Grouping policy must still be defined (DEC-M3-008) | §7.6 pp14–15; C-07
```


## E-0004 · RC-11 · replace

`01-Requirements/Business-Rules.md`, line 25

**Previous:**

```text
| BR-018 | Deployment, Registry sync and watcher health are independent status dimensions; M2 completes after Registry registration; mandatory M3 watcher initialization/recovery is asynchronous | Agreed M2/M3 decision (2026-11-19)
```

**Now:**

```text
| BR-018 | Deployment, Registry sync and watcher health are independent status dimensions; M2 completes after Registry registration; M3 watcher start follows the environment's watcher setting (default on) and, like watcher recovery, is asynchronous | Agreed M2/M3 decision (2026-11-19); C-04 (26 Nov 2026), confirmed by M3
```


## E-0005 · RC-01/RC-04/OD-01/OD-02 · add

`01-Requirements/Business-Rules.md`

**Previous:** (nothing — addition)

**Added:**

```text

| BR-021 | Each project has an "Allow self-approval" option, toggled only by that project's PM and off by default. Off: the person who started a run cannot approve it. On: anyone allowed to approve runs in the project (the PM or a Developer on the run-approver list) may make the single approval on a run they started. Each self-approval is permission-checked and recorded in the audit trail as a self-approval; it grants no other rights and bypasses no pipeline, Slither, policy or deployment-preflight check | F7-B (27 Nov 2026); owner decision 30 Nov 2026 (added Dec 2026, RC-01) |
| BR-022 | Every deployment needs a run in the Approved state, on every environment. Approved comes from one human decision (PM or listed Developer) or, for Local Hardhat only, from the system when the PM has turned off the release policy's "Require human approval" (default on). An automatically approved run can deploy to Local Hardhat only; Sepolia always needs a human approval, which can be added later to the same run. The signer and M2 preflight check the persisted approval state and its source, never a UI flag | F7-A, F7-010 (27 Nov 2026); C-44, Q-16 (30 Nov 2026) (added Dec 2026, RC-04) |
| BR-023 | Archiving a project makes it read-only without deleting anything: watchers pause, alert rules stop evaluating, queued/running runs are cancelled, pushes start no runs, pending approvals can't be decided, and no deployments start. Archive is refused while any deployment attempt is Pending or Unknown. Existing alerts keep their state (never auto-resolved). Restoring resumes watchers from their checkpoints and re-enables alert rules | Owner decision 2 Dec 2026 (added Dec 2026, OD-01) |
| BR-024 | An organization has exactly one Owner at a time. Only the Owner can delete the organization (typed confirmation) or transfer ownership; after a transfer the previous Owner stays as an Admin. The Owner can't leave the organization until ownership is transferred | Owner decision 2 Dec 2026 (added Dec 2026, OD-02) |
```


## E-0006 · RC-02 · replace

`01-Requirements/Permissions-and-RBAC.md`, line 17

**Previous:**

```text
| Approve/reject runs | No | No | No | Yes | No
```

**Now:**

```text
| Approve/reject runs | No | No | No | Yes | Only if on the project's run-approver list
```


## E-0007 · RC-02/RC-04/OD-01/OD-02 · add

`01-Requirements/Permissions-and-RBAC.md`

**Previous:** (nothing — addition)

**Added:**

```text
| Toggle the project's self-approval option (added Dec 2026, RC-01) | No | No | No | Yes | No |
| Edit the project's run-approver list (added Dec 2026, RC-02) | No | No | No | Yes | No |
| Change the release policy's "Require human approval" (Local Hardhat only) (added Dec 2026, RC-04) | No | No | No | Yes | No |
| Archive / restore a project (added Dec 2026, OD-01) | Yes | Yes | No | Yes | No |
| Delete the organization; transfer ownership (added Dec 2026, OD-02) | Yes | No | No | No | No |
| Remove organization members (added Dec 2026, OD-02) | Yes | Yes (not the Owner) | No | No | No |

```


## E-0008 · RC-02 · replace

`01-Requirements/Permissions-and-RBAC.md`, line 25

**Previous:**

```text
Preserve explicit matrix grants and PM-only approval, but clarify
```

**Now:**

```text
Preserve explicit matrix grants and the run-approver rules (PM plus listed Developers), but clarify
```


## E-0009 · RC-01 · replace

`01-Requirements/Permissions-and-RBAC.md`, line 27

**Previous:**

```text
Separation of duties for this project: the run initiator cannot approve their own Pipeline Run. A different authorized PM must record the approval. The previously described configurable self-approval exception is not part of the agreed M2 workflow.
```

**Now:**

```text
Separation of duties for this project: each project has an "Allow self-approval" option, toggled only by that project's PM and off by default. With it off, the run initiator cannot approve their own Pipeline Run and another authorized approver (the PM or a Developer on the run-approver list) must record the decision. With it on, an authorized initiator may make the single approval; it is audited as a self-approval (BR-021).
```


## E-0010 · CF-02/CF-05/OD-02 · add

`01-Requirements/Permissions-and-RBAC.md`

**Previous:** (nothing — addition)

**Added:**

```text


## December 2026 reconciliation notes

- **Run-approver list (CF-02).** Roles stay fixed and there are no custom roles or per-person permission grants, with one exception: the project's run-approver list, edited only by the project PM, lets named Developers approve or reject runs in that project (owner decision 30 Nov 2026; Q-18).
- **Release-policy authority (CF-05).** The "Yes*" Owner/Admin entry for release policy stays UNRESOLVED (DEC-M5-001). Exception decided 30 Nov 2026: only the project PM can change "Require human approval".
- **Organization rules (OD-02, owner decision 2 Dec 2026).** One Owner at a time; only the Owner deletes the organization or transfers ownership; the previous Owner becomes an Admin; the Owner can't leave before transferring. Owner and Admin can remove members, but an Admin can't remove the Owner, and nobody can be removed while they are the only PM of a project until another PM is assigned. Removed members' past runs, approvals and audit records are kept; they can be invited again.
- **Archive (OD-01).** Project PM, Org Owner and Org Admin can archive and restore a project (BR-023).

```


## E-0011 · RC-02/RC-04 · replace

`11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md`, line 8

**Previous:**

```text
| Every deployment target requires the selected Pipeline Run to have PM approval; approval is run/artifact-bound, not network- or deployment-request-bound | Agreed M2 decision (2026-11-19) | Once a run is approved, the Developer/PM may select any network permitted by that run’s Release Policy; Local and Sepolia do not receive separate approvals.
```

**Now:**

```text
| Every deployment target requires the selected Pipeline Run to be Approved by one run-level decision (the PM or a Developer on the run-approver list; for Local Hardhat only, automatically when the PM has turned off "Require human approval"); approval is run/artifact-bound, not network- or deployment-request-bound | Agreed M2 decision (2026-11-19); F7-A (27 Nov 2026); C-44 (30 Nov 2026) | Once a run is Approved, the Developer/PM may deploy it to any target the environment rules allow; an automatically approved run can deploy to Local Hardhat only until a human approves it for Sepolia. Local and Sepolia do not receive separate approvals.
```


## E-0012 · CF-03 · replace

`11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md`, line 13

**Previous:**

```text
| PostgreSQL supplies shared job infrastructure, owned by M1 | §2 p2; §5.7 p8 | Logical owners are not independent microservices; no Redis required.
```

**Now:**

```text
| PostgreSQL supplies shared job infrastructure, owned by M1 | §2 p2; §5.7 p8; owner decision 2 Dec 2026 | Logical owners are not independent microservices; the queue library is pg-boss (Node/NestJS backend); Redis/BullMQ is not used.
```


## E-0013 · RC-11/RC-12 · replace

`11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md`, line 14

**Previous:**

```text
| Watcher startup is mandatory after every successful deployment and is asynchronous to M2 | Agreed M2/M3 decision (2026-11-19) | After Registry registration, M2 sends deployment context to M3 and completes its workflow; M3 tracks Starting/Active/Failed and owns watcher recovery. Watcher failure never changes the Confirmed deployment or Registered Registry status.
```

**Now:**

```text
| Watcher start after a deployment follows the environment's "Start a watcher for contracts deployed here" setting (default on; can be turned off; applies to later deployments) and is asynchronous to M2 | Agreed M2/M3 decision (2026-11-19); C-04 (26 Nov 2026), confirmed by M3 (F6) | When the setting is on, M2 sends the registered deployment context to M3 after Registry registration and completes its workflow; M3 starts the watcher, reports the six M3 watcher states (Starting, Active, Lagging, Paused, Disconnected, Error) and owns watcher recovery. When it is off, the deployment stays in the Registry and can be monitored later through Monitoring › Add Contract. Watcher problems never change the Confirmed deployment or Registered Registry status.
```


## E-0014 · RC-08/OD-01 · add

`11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md`

**Previous:** (nothing — addition)

**Added:**

```text
| The signer and deployment worker authorize only from the persisted run approval (and its source) and eligibility, never from an artifact label or a frontend `approved` flag (added Dec 2026, RC-08) | F7-010 (27 Nov 2026) | Revalidated immediately before signing for every attempt. |
| M4 is the only approval owner; M2's deployment review is a user confirmation plus backend preflight, not an approval (added Dec 2026, RC-08) | F7-005, F7-035 (27 Nov 2026) | M2 must not build a second approval subsystem; no Deployment Request approval exists. |
| Archiving a project pauses its watchers and alert rules and stops runs and deployments without deleting history (added Dec 2026, OD-01) | Owner decision 2 Dec 2026 | See BR-023; archive is refused while a deployment attempt is Pending or Unknown. |

```


## E-0015 · RC-02 · replace

`11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md`, line 26

**Previous:**

```text
- **Run approval:** PM approval attaches to the specific Pipeline Run and its validated artifacts.
```

**Now:**

```text
- **Run approval:** The single run approval (by the PM or a Developer on the run-approver list, or automatic for Local Hardhat only per BR-022) attaches to the specific Pipeline Run and its validated artifacts.
```


## E-0016 · RC-01 · replace

`11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md`, line 27

**Previous:**

```text
- **Approval separation:** The requester cannot approve their own run. Approval must be recorded by an authorized PM other than the run initiator. M2 consumes M4 approval evidence and never creates or changes approval.
```

**Now:**

```text
- **Approval separation:** The run initiator can approve their own run only when the project's self-approval option is on (PM-controlled, off by default); otherwise another authorized approver must record the decision. M2 consumes M4 approval evidence and never creates or changes approval.
```


## E-0017 · RC-12 · replace

`11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md`, line 31

**Previous:**

```text
and watcher status (`Starting`, `Active`, `Failed`) are separate.
```

**Now:**

```text
and watcher status (the six M3 states `Starting`, `Active`, `Lagging`, `Paused`, `Disconnected`, `Error`; "Healthy" only as an aggregate; the M2 summary mapping is OPEN, DEC-M2-013) are separate.
```


## E-0018 · RC-11 · replace

`11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md`, line 32

**Previous:**

```text
- **M2–M3 handoff:** M2 marks the blockchain deployment `Confirmed` after required confirmations. After Registry registration it hands the registered deployment context to M3 and considers the M2 workflow complete.
```

**Now:**

```text
- **M2–M3 handoff:** M2 marks the blockchain deployment `Confirmed` after required confirmations. After Registry registration it hands the registered deployment context to M3 when the environment's watcher setting is on (default) and considers the M2 workflow complete.
```


## E-0019 · RC-01/RC-04/RC-11 · replace

`02-Modules/M1-Pipeline-and-Execution/Acceptance-Criteria.md`, line 174

**Previous:**

```text
every deployment target requires run-level PM approval; the run initiator cannot self-approve; rejected/blocked runs are vetoed for every target; mandatory M3 watcher initialization follows Registry registration asynchronously; no artifact approval lifecycle is introduced.
```

**Now:**

```text
every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced.
```


## E-0020 · RC-01/RC-04/RC-11 · replace

`02-Modules/M1-Pipeline-and-Execution/Interface-Contracts.md`, line 36

**Previous:**

```text
every deployment target requires run-level PM approval; the run initiator cannot self-approve; rejected/blocked runs are vetoed for every target; mandatory M3 watcher initialization follows Registry registration asynchronously; no artifact approval lifecycle is introduced.
```

**Now:**

```text
every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced.
```


## E-0021 · RC-01/RC-04/RC-11 · replace

`02-Modules/M1-Pipeline-and-Execution/Workflows.md`, line 92

**Previous:**

```text
every deployment target requires run-level PM approval; the run initiator cannot self-approve; rejected/blocked runs are vetoed for every target; mandatory M3 watcher initialization follows Registry registration asynchronously; no artifact approval lifecycle is introduced.
```

**Now:**

```text
every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced.
```


## E-0022 · RC-01/RC-04/RC-11 · replace

`02-Modules/M3-Monitoring-Events-and-Alerts/Acceptance-Criteria.md`, line 176

**Previous:**

```text
every deployment target requires run-level PM approval; the run initiator cannot self-approve; rejected/blocked runs are vetoed for every target; mandatory M3 watcher initialization follows Registry registration asynchronously; no artifact approval lifecycle is introduced.
```

**Now:**

```text
every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced.
```


## E-0023 · RC-01/RC-04/RC-11 · replace

`02-Modules/M3-Monitoring-Events-and-Alerts/Interface-Contracts.md`, line 24

**Previous:**

```text
every deployment target requires run-level PM approval; the run initiator cannot self-approve; rejected/blocked runs are vetoed for every target; mandatory M3 watcher initialization follows Registry registration asynchronously; no artifact approval lifecycle is introduced.
```

**Now:**

```text
every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced.
```


## E-0024 · RC-01/RC-04/RC-11 · replace

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`, line 145

**Previous:**

```text
every deployment target requires run-level PM approval; the run initiator cannot self-approve; rejected/blocked runs are vetoed for every target; mandatory M3 watcher initialization follows Registry registration asynchronously; no artifact approval lifecycle is introduced.
```

**Now:**

```text
every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced.
```


## E-0025 · RC-01/RC-04/RC-11 · replace

`02-Modules/M4-Security-and-Governance/Interface-Contracts.md`, line 22

**Previous:**

```text
every deployment target requires run-level PM approval; the run initiator cannot self-approve; rejected/blocked runs are vetoed for every target; mandatory M3 watcher initialization follows Registry registration asynchronously; no artifact approval lifecycle is introduced.
```

**Now:**

```text
every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced.
```


## E-0026 · RC-01/RC-04/RC-11 · replace

`02-Modules/M5-Platform-and-Access/Acceptance-Criteria.md`, line 256

**Previous:**

```text
every deployment target requires run-level PM approval; the run initiator cannot self-approve; rejected/blocked runs are vetoed for every target; mandatory M3 watcher initialization follows Registry registration asynchronously; no artifact approval lifecycle is introduced.
```

**Now:**

```text
every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced.
```


## E-0027 · RC-01/RC-04/RC-11 · replace

`02-Modules/M5-Platform-and-Access/Interface-Contracts.md`, line 309

**Previous:**

```text
every deployment target requires run-level PM approval; the run initiator cannot self-approve; rejected/blocked runs are vetoed for every target; mandatory M3 watcher initialization follows Registry registration asynchronously; no artifact approval lifecycle is introduced.
```

**Now:**

```text
every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced.
```


## E-0028 · RC-01/RC-04/RC-11 · replace

`02-Modules/M5-Platform-and-Access/Workflows.md`, line 327

**Previous:**

```text
every deployment target requires run-level PM approval; the run initiator cannot self-approve; rejected/blocked runs are vetoed for every target; mandatory M3 watcher initialization follows Registry registration asynchronously; no artifact approval lifecycle is introduced.
```

**Now:**

```text
every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced.
```


## E-0029 · RC-01/RC-04/RC-11 · replace

`02-Modules/M2-Deployment-and-Registry/Acceptance-Criteria.md`, line 25

**Previous:**

```text
every target requires run-level PM approval; the initiator cannot self-approve; watcher initialization is mandatory and asynchronous after Registry registration.
```

**Now:**

```text
every target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the initiator may self-approve only when the project's self-approval option is on (BR-021); watcher start is asynchronous after Registry registration when the environment's watcher setting is on (default).
```


## E-0030 · RC-01/RC-04 · replace

`02-Modules/M4-Security-and-Governance/Workflows.md`, line 26

**Previous:**

```text
Every deployment target requires run-level PM approval; the initiator cannot self-approve; rejected/blocked runs are vetoed for every target; no artifact approval lifecycle is introduced.
```

**Now:**

```text
Every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; no artifact approval lifecycle is introduced.
```


## E-0031 · RC-01/RC-03 · replace

`00-System-Overview/Functional-Decomposition.md`, line 67

**Previous:**

```text
Enforce distinct approvals and prohibit initiator self-approval
```

**Now:**

```text
Enforce the single run decision and the self-approval option
```


## E-0032 · RC-01/RC-03 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 67

**Previous:**

```text
Enforce distinct approvals and prohibit initiator self-approval
```

**Now:**

```text
Enforce the single run decision and the self-approval option
```


## E-0033 · RC-01/RC-03 · replace

`01-Requirements/Use-Case-Catalog.md`, line 61

**Previous:**

```text
Enforce distinct approvals and controlled self-approval
```

**Now:**

```text
Enforce the single run decision and the self-approval option
```


## E-0034 · RC-01/RC-03 · replace

`10-Development-Planning/Proposed-GitHub-Issues.md`, line 951

**Previous:**

```text
Enforce distinct approvals and controlled self-approval
```

**Now:**

```text
Enforce the single run decision and the self-approval option
```


## E-0035 · RC-01/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`, line 93

**Previous:**

```text
Enforce distinct approvals and controlled self-approval
```

**Now:**

```text
Enforce the single run decision and the self-approval option
```


## E-0036 · RC-01/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 14 (3 occurrences)

**Previous:**

```text
Enforce distinct approvals and controlled self-approval
```

**Now:**

```text
Enforce the single run decision and the self-approval option
```


## E-0037 · RC-01/RC-03 · csv row substring

`00-System-Overview/Feature-Catalog.csv`, row key M4.4.F03

**Previous:**

```text
Enforce distinct approvals and prohibit initiator self-approval
```

**Now:**

```text
Enforce the single run decision and the self-approval option
```


## E-0038 · RC-01/RC-03 · csv row substring

`10-Development-Planning/Proposed-GitHub-Issues.csv`, row key ISSUE-M4.4.F03

**Previous:**

```text
Enforce distinct approvals and prohibit initiator self-approval
```

**Now:**

```text
Enforce the single run decision and the self-approval option
```


## E-0039 · RC-07 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 14

**Previous:**

```text
| Repeated report retains first-seen run. | Correlation algorithm unresolved.
```

**Now:**

```text
| Repeated report retains first-seen run. | Resolved in principle 27 Nov 2026 (F7-F1, DEC-M4-002): correlate by normalized detector, contract/source context and stable code evidence; exact fingerprint still to verify.
```


## E-0040 · RC-07 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 15

**Previous:**

```text
| A successful later scan without the issue marks it Fixed. | Branch baseline/reappearance unresolved.
```

**Now:**

```text
| A successful later scan without the issue marks it Fixed. | Only a successful, complete, comparable scan can mark Fixed; failed, skipped, cancelled, incomplete or incomparable scans never do (F7-031). Branch baseline and reappearance schema still to verify.
```


## E-0041 · CF-05 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 22

**Previous:**

```text
| Save creates/preserves versioned project policy. | §3 table also grants Owner/Admin policy-setting rights; clarify scope.
```

**Now:**

```text
| Save creates/preserves versioned project policy. | §3 table also grants Owner/Admin policy-setting rights; clarify scope (DEC-M5-001). Exception decided 30 Nov 2026: only the project PM can change "Require human approval" (FR-M4-048).
```


## E-0042 · RC-06 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 29

**Previous:**

```text
| Named filters operate on eligible run set. | How non-main manual runs reach required approval is unresolved.
```

**Now:**

```text
| Named filters operate on eligible run set. | Resolved in principle 27 Nov 2026 (F7-E, DEC-M4-005): non-release-branch runs never enter the approval queue; release branch = `main` (30 Nov 2026).
```


## E-0043 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 34

**Previous:**

```text
| FR-M4-028 | Support several approvals when configured by project. | M4.4.F03 | 4,16; §3;8.4 | M5 required_approvals | A project can require more than one approval. | Default count and concurrent changes unresolved.
```

**Now:**

```text
| FR-M4-028 | In MVP each run receives exactly one decisive approval or rejection (Pending Approval → Approved \| Rejected); no quorum or second reviewer. `required_approvals` is kept; its MVP meaning is one decision. | M4.4.F03 | 4,16; §3;8.4; F7-D | M5 required_approvals | One authorized decision makes the run Approved or Rejected. | Future multi-approver voting is not decided (DEC-M4-006).
```


## E-0044 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 35

**Previous:**

```text
| FR-M4-029 | Never count the same approval twice. | M4.4.F03 | 16; §8.4 | Approval persistence | Replayed approval does not increment count again. | Distinct-reviewer criterion not explicit.
```

**Now:**

```text
| FR-M4-029 | Never count the same approval twice. | M4.4.F03 | 16; §8.4 | Approval persistence | Replayed approval does not increment count again. | RECOMMENDED: an atomic first-valid decisive transition so concurrent or stale attempts can't overwrite a final outcome (F7-023).
```


## E-0045 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 36

**Previous:**

```text
| FR-M4-030 | The run initiator cannot approve their own Pipeline Run; approval must be recorded by a different authorized PM. | M4.4.F03 | 4; §3 | M1 triggered_by; M5 project membership | Initiating PM is always denied; a different authorized PM must approve. | None identified for this obligation.
```

**Now:**

```text
| FR-M4-030 | When the project's self-approval option is off, the run initiator cannot approve their own Pipeline Run; another authorized approver (the PM or a Developer on the run-approver list) must record the decision. | M4.4.F03 | 4; §3; F7-B | M1 triggered_by; M5 project membership | Option off: initiator denied, another approver succeeds. Option on: authorized initiator succeeds and the audit entry is marked as a self-approval. | None identified for this obligation.
```


## E-0046 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 37

**Previous:**

```text
| FR-M4-031 | Self-approval is prohibited for this project; no project setting may enable it. | M4.4.F03 | 4; §3 | M5 projects | New project default false unless explicit decision changes baseline. | None identified for this obligation.
```

**Now:**

```text
| FR-M4-031 | Self-approval is a per-project option, toggled only by the project PM, off by default. | M4.4.F03 | 4; §3; F7-B; owner decision 30 Nov 2026 | M5 projects | New project defaults to off; Developer, Org Owner and Org Admin toggle attempts are denied and audited. | Storage and audit details OPEN (DEC-M4-009).
```


## E-0047 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 38

**Previous:**

```text
| FR-M4-032 | Record run approval actor, target run, decision and timestamp in the shared audit trail; self-approval is rejected. | M4.4.F03 | 4,16; §3;8.5 | M5 audit | Self-approval is prohibited; denied attempts are handled as authorization/security events where applicable.
```

**Now:**

```text
| FR-M4-032 | Record run approval actor, target run, decision, timestamp and whether it was a self-approval in the shared audit trail. | M4.4.F03 | 4,16; §3;8.5 | M5 audit | Self-approvals are marked; attempts denied while the option is off are handled as authorization/security events where applicable.
```


## E-0048 · RC-02 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 39

**Previous:**

```text
| FR-M4-033 | Approve/reject is PM-only and every permission is enforced on backend. | M4.4.F02 | 3,4; §3 | M5 access | Org-only or Developer decision request denied.
```

**Now:**

```text
| FR-M4-033 | Approve/reject is limited to the project PM and Developers on that project's run-approver list; only the PM edits the list; every permission is enforced on backend. | M4.4.F02 | 3,4; §3; owner decision 30 Nov 2026 | M5 access | Unlisted Developer and org-only actors are denied; a listed Developer can approve and reject; a Developer editing the list is denied.
```


## E-0049 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 40

**Previous:**

```text
| FR-M4-034 | Write policy changed, approved/rejected, and finding acknowledged through shared audit; self-approval is prohibited.
```

**Now:**

```text
| FR-M4-034 | Write policy changed, run approved/rejected, self-approval used, self-approval setting changed, run-approver list changed and finding acknowledged through shared audit.
```


## E-0050 · RC-04 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 44

**Previous:**

```text
| Unapproved Pipeline Run denied for both Local and Sepolia; network eligibility and confirmation depth are checked separately. The earlier Local formula ambiguity is superseded by the agreed project decision.
```

**Now:**

```text
| Unapproved Pipeline Run denied for both Local and Sepolia; network eligibility and confirmation depth are checked separately. The earlier Local formula ambiguity is superseded by the agreed project decision. Approved may be automatic for Local Hardhat only (FR-M4-048, BR-022); Sepolia needs a human approval.
```


## E-0051 · CF-06 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 47

**Previous:**

```text
| Recipients resolve to project PMs. | None identified for this obligation.
```

**Now:**

```text
| Recipients resolve to project PMs. | PROPOSED (not decided): also notify Developers on the run-approver list (DEC-M4-012).
```


## E-0052 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 48

**Previous:**

```text
| Author receives decision event. | Aggregate multi-approval timing undefined.
```

**Now:**

```text
| Author receives decision event. | Not applicable in MVP: one decision per run (F7-D).
```


## E-0053 · RC-04 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 50

**Previous:**

```text
| FR-M4-044 | M2 checks run outcome/artifact kind/fingerprint/environment approval requirement right before signing.
```

**Now:**

```text
| FR-M4-044 | M2 checks run outcome/artifact kind/fingerprint/the approval source the environment requires (human for Sepolia) right before signing.
```


## E-0054 · CF-02 · replace

`02-Modules/M4-Security-and-Governance/Requirements.md`, line 53

**Previous:**

```text
| FR-M4-047 | Permissions are fixed; custom or per-person permissions are not supported. | M4.3.F01 | 3; §3 | M5 | Policy/approval access uses approved role model only.
```

**Now:**

```text
| FR-M4-047 | Permissions are fixed; custom or per-person permissions are not supported, with one exception: the project's run-approver list, edited only by the PM, lets named Developers approve or reject runs. | M4.3.F01 | 3; §3; owner decision 30 Nov 2026 | M5 | Policy/approval access uses the approved role model plus the run-approver list only.
```


## E-0055 · RC-04/RC-05 · add

`02-Modules/M4-Security-and-Governance/Requirements.md`

**Previous:** (nothing — addition)

**Added:**

```text
| FR-M4-048 | The release policy's "Require human approval" is on by default and can be changed only by the project PM; it applies to Local Hardhat only. When it is off, ChainOps sets an eligible run (Passed, policy allows, release branch) to Approved automatically, records the system as actor and writes "automatic approval — human approval disabled by policy version N" to the audit trail; the approval queue and the self-approval option don't apply. An automatically approved run can deploy to Local Hardhat only. Sepolia always needs a human approval by the PM or a listed Developer; an auto-approved run stays in Approvals labelled "Auto-approved (Local only) · Awaiting human approval for Sepolia" and becomes Sepolia-eligible when a human approves it, without a new run. Both entries are kept and audited. | M4.3.F01 / M4.4.F02 | C-44, Q-16 (owner decision 30 Nov 2026) | M5 audit; M2 gate | Toggle off: eligible run auto-approved, deploys to Local, refused on Sepolia until a human approves; toggle change by non-PM denied. | OPEN: exact state names; how rejecting an auto-approved run affects Local eligibility (DEC-M4-011). Added Dec 2026 (RC-04). |
| FR-M4-049 | Saving a release policy creates a new version and asks whether to reevaluate runs waiting for approval. Yes: every pending run is reevaluated; a newly blocked run leaves the queue and can't be approved or deployed on its old evaluation; a still-eligible run stays pending under the new evaluation. No: pending runs keep their evaluation. Approved runs (including auto-approved) are excluded, never deleted or revoked automatically; rejected, blocked and other non-pending runs are not silently reevaluated. | M4.3.F01 / M4.3.F02 | F7-C (27 Nov 2026) | M1 runs; audit | Yes/No paths behave as stated; approved runs unchanged. | Rule precedence, concurrent-save timing, other re-evaluations and future manual revocation OPEN (DEC-M4-004). Added Dec 2026 (RC-05). |
```


## E-0056 · RC-01/RC-04 · replace

`02-Modules/M4-Security-and-Governance/Functional-Architecture.md`, line 22

**Previous:**

```text
| Run approval | Not needed, Pending, Approved, Rejected | PM decisions are run-level; the run initiator cannot approve their own run and an authorized different PM must approve. Rejected run requires a new run for subsequent deployment.
```

**Now:**

```text
| Run approval | Not needed, Pending, Approved, Rejected | One run-level decision by the PM or a Developer on the run-approver list; the run initiator may approve only when the project's self-approval option is on. For Local Hardhat only, the system sets Approved when the PM has turned off "Require human approval" (BR-022). Rejected run requires a new run for subsequent deployment.
```


## E-0057 · RC-01/RC-02/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Functional-Architecture.md`, line 28

**Previous:**

```text
**Agreed project decision (2026-11-19):** PM only; the run initiator cannot approve their own run; an authorized different PM must approve. The configurable self-approval exception is not part of this project workflow.
```

**Now:**

```text
**Agreed project decisions (updated 27–30 Nov 2026):** the PM and Developers on the project's run-approver list can approve or reject; exactly one decision per run in MVP (F7-D); the run initiator may approve only when the project's PM-controlled self-approval option is on (off by default, F7-B).
```


## E-0058 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Functional-Architecture.md`, line 28

**Previous:**

```text
**DERIVED:** aggregate status remains insufficient for Sepolia until configured count is met. “Distinct reviewers” is a useful PROPOSED interpretation, but the PDF explicitly says same approval, so reviewer uniqueness needs confirmation.
```

**Now:**

```text
With one decision per run, there is no aggregate count in MVP; future multi-approver voting is not decided (DEC-M4-006).
```


## E-0059 · RC-04 · replace

`02-Modules/M4-Security-and-Governance/Functional-Architecture.md`, line 55

**Previous:**

```text
| Approval Not needed | Run-state value listed; all deployment targets require run-level PM approval | Exact assignment rule unresolved
```

**Now:**

```text
| Approval Not needed | Run-state value listed; all deployment targets require an Approved run. "Not needed" is not used for deployment eligibility (DEC-M4-008); with "Require human approval" off, Local runs become Approved automatically instead (BR-022) | Exact assignment rule unresolved
```


## E-0060 · RC-02/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Functional-Architecture.md`, line 56

**Previous:**

```text
| PM decisions can contribute to Approved or Rejected subject to rules | Observed 1 of 2 reviews pending
```

**Now:**

```text
| One authorized decision (PM or listed Developer) moves it to Approved or Rejected | Observed 1 of 2 reviews pending (design example; not MVP behaviour, F7-024)
```


## E-0061 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Functional-Architecture.md`, line 57

**Previous:**

```text
| Approval Approved | Required approvals recorded for run | Authorized PM decisions plus aggregate logic
```

**Now:**

```text
| Approval Approved | One authorized decision recorded for the run, or automatic approval for Local Hardhat only | One authorized decision; system actor for automatic Local approval
```


## E-0062 · RC-01/RC-02/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Interface-Contracts.md`, line 10

**Previous:**

```text
| PM only; rejection reason; run initiator cannot self-approve; approval by a different authorized PM is mandatory; required approvals | Backend decision transaction/locking unspecified. Same approval never counted twice. Concurrent mixed decisions unresolved.
```

**Now:**

```text
| PM or a Developer on the run-approver list; rejection reason; run initiator may approve only when the project's self-approval option is on; one decision per run (MVP) | Backend decision transaction/locking unspecified; RECOMMENDED atomic first-valid decisive transition (F7-023). Same approval never counted twice.
```


## E-0063 · RC-01/RC-02/RC-03 · replace

`02-Modules/M4-Security-and-Governance/UI-Specification.md`, line 15

**Previous:**

```text
| Record PM/time; note optional; apply count/self-approval constraints | PM; self-approval check; duplicate counting prevention | Approval record; aggregate status; audit; author notification
```

**Now:**

```text
| Record approver/time; note optional; apply the self-approval option; one decision per run | PM or listed Developer; self-approval check; duplicate prevention | Approval record; run status; audit (self-approval marked); author notification
```


## E-0064 · RC-01/RC-02/RC-03 · replace

`02-Modules/M4-Security-and-Governance/UI-Specification.md`, line 38

**Previous:**

```text
| Project approval settings (M5-owned) | Required approvals | Run initiator self-approval is prohibited; multiple approvals may be required | Required approvals default (proposed 1 only), bounds, snapshot/recheck during active review.
```

**Now:**

```text
| Project approval settings (M5-owned; Project Settings › Governance) | Run-approver list; Allow self-approval | PM only edits both; self-approval off by default; one decision per run in MVP | Snapshot/recheck when settings change during an active review.
```


## E-0065 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/UI-Specification.md`, line 60

**Previous:**

```text
This supports a multi-approval example; no backend persistence/count guarantee is demonstrated.
```

**Now:**

```text
This is a multi-approval design example only; MVP is one decision per run (F7-D), so this copy is a design-sync item.
```


## E-0066 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/UI-Specification.md`, line 69

**Previous:**

```text
| Wrong role label; two approvals are a valid example count, but the role must be PM.
```

**Now:**

```text
| Wrong role label; the role must be PM; "2" conflicts with one decision per run in MVP (F7-D) and is a design-sync item.
```


## E-0067 · RC-01/RC-02/RC-06 · replace

`02-Modules/M4-Security-and-Governance/Workflows.md`, line 19

**Previous:**

```text
Objective: provide human release approval as a property of the run. Actor: project PM. Preconditions: run eligible for the current M4 review queue (main-branch path is the evidenced workflow); full evidence; PM role and approval-count checks. Manual non-main run approval routing remains unresolved. The run initiator cannot approve their own run.
```

**Now:**

```text
Objective: provide the single release approval as a property of the run. Actor: the project PM or a Developer on the run-approver list. Preconditions: run eligible for the M4 review queue (release branch `main` only; non-release-branch runs never enter it, F7-E); full evidence; approver checks. The run initiator may approve only when the project's self-approval option is on.
```


## E-0068 · RC-01/RC-02/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Workflows.md`, line 19

**Previous:**

```text
→ M4 backend checks that reviewer is an authorized PM other than the run initiator → record attributable decision without double counting → update aggregate status as permitted by configured count →
```

**Now:**

```text
→ M4 backend checks that the reviewer is an authorized approver and applies the self-approval option → record one attributable decision without double counting → set the run Approved or Rejected →
```


## E-0069 · RC-01/RC-04 · replace

`02-Modules/M4-Security-and-Governance/Workflows.md`, line 19

**Previous:**

```text
The same approval applies to Local and Sepolia and to repeat deployments from that run; the initiator cannot self-approve. Failure: wrong role, prohibited self-approval, missing reason/evidence denied.
```

**Now:**

```text
The same approval applies to Local and Sepolia and to repeat deployments from that run (an automatic Local-only approval needs a later human approval for Sepolia). Failure: wrong role, self-approval while the option is off, missing reason/evidence denied.
```


## E-0070 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Data-Contracts.md`, line 17

**Previous:**

```text
M5 owns `projects.required_approvals`, role membership, `audit_events` and `notifications`. No configurable `projects.allow_self_approval` field is used under the agreed project rule.
```

**Now:**

```text
M5 owns `projects.required_approvals` (MVP: one decision), `projects.allow_self_approval` (per-project, PM-controlled, default false), the project run-approver list, role membership, `audit_events` and `notifications`.
```


## E-0071 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Governance-Integration/Features.md`, line 27

**Previous:**

```text
| 5. Entry point | Policy change, approval/rejection, self-approval, finding acknowledgement and unauthorized approval attempt.
```

**Now:**

```text
| 5. Entry point | Policy change, approval/rejection, self-approval used, self-approval setting change, run-approver list change, automatic Local approval, finding acknowledgement and unauthorized approval attempt.
```


## E-0072 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Governance-Integration/Features.md`, line 34

**Previous:**

```text
| 12. Alternative flows | A self-approval attempt is rejected; audit the denied attempt
```

**Now:**

```text
| 12. Alternative flows | A self-approval attempt while the project's option is off is rejected; audit the denied attempt
```


## E-0073 · CF-06 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Governance-Integration/Features.md`, line 80

**Previous:**

```text
| 25. Acceptance criteria | 1. A waiting run notifies project PMs.
```

**Now:**

```text
| 25. Acceptance criteria | 1. A waiting run notifies project PMs (PROPOSED: also listed Developers, DEC-M4-012).
```


## E-0074 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Governance-Integration/Features.md`, line 81

**Previous:**

```text
| 26. Unresolved details | Precise publication/deduplication payload and aggregate Approved notification timing for multiple approvals require definition.
```

**Now:**

```text
| 26. Unresolved details | Precise publication/deduplication payload requires definition. Aggregate notification timing is not applicable in MVP (one decision per run, F7-D).
```


## E-0075 · RC-08 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Governance-Integration/Features.md`, line 114

**Previous:**

```text
| 26. Unresolved details | Reconcile §10.1 formula with rejected-run veto. Exact M4→M2 gate payload and concurrency/snapshot semantics are undefined.
```

**Now:**

```text
| 26. Unresolved details | Reconcile §10.1 formula with rejected-run veto. Contract obligations resolved in principle (F7-F2, DEC-M4-007); exact M4→M2 gate payload, endpoints and concurrency/snapshot semantics remain OPEN.
```


## E-0076 · RC-01/RC-02 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 5 (2 occurrences)

**Previous:**

```text
Provide one evidence-based approval queue and enforce PM decisions, prohibition on initiator self-approval and required approval constraints.
```

**Now:**

```text
Provide one evidence-based approval queue and enforce the single run decision by the PM or a listed Developer, and the project's self-approval option.
```


## E-0077 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 90

**Previous:**

```text
| 2. Purpose | Apply project approval-count requirements while preventing accidental self-approval and double counting.
```

**Now:**

```text
| 2. Purpose | Enforce one decision per run, the project's self-approval option and the run-approver list, without double counting.
```


## E-0078 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 91

**Previous:**

```text
| 3. User problem solved | A repeated request or a run initiator approving themselves must not silently defeat separation of duties.
```

**Now:**

```text
| 3. User problem solved | A repeated request must not count twice, and a run initiator may approve themselves only when the project has chosen to allow it (e.g. solo projects).
```


## E-0079 · RC-01/RC-02 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 92

**Previous:**

```text
| 4. Intended actor or role | PM reviewer; project settings administrator.
```

**Now:**

```text
| 4. Intended actor or role | PM or a Developer on the run-approver list; the project PM manages the settings.
```


## E-0080 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 93

**Previous:**

```text
| 5. Entry point | Review decision; M5 project settings supplies Self-approval is prohibited and required approvals.
```

**Now:**

```text
| 5. Entry point | Review decision; M5 project settings supply the self-approval option and the run-approver list.
```


## E-0081 · RC-02 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 94

**Previous:**

```text
| 6. Preconditions | Project has approval settings; actor is a PM and run initiator identity is known.
```

**Now:**

```text
| 6. Preconditions | Project has approval settings; actor is the PM or a listed Developer and run initiator identity is known.
```


## E-0082 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 97

**Previous:**

```text
| 9. Validation | Reject if reviewer is the person who started the run; compare against triggered_by, not merely commit author.
```

**Now:**

```text
| 9. Validation | If the self-approval option is off, reject when the reviewer is the person who started the run; compare against triggered_by, not merely commit author.
```


## E-0083 · RC-01/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 98

**Previous:**

```text
| 10. Business rules | Self-approval is prohibited; no project flag can enable it. Multiple approvals may be required when configured. Default required_approvals is not finalized (proposed 1).
```

**Now:**

```text
| 10. Business rules | Self-approval is a per-project option, PM-controlled, off by default (BR-021). One decision per run in MVP (F7-D); multi-approver voting is not decided.
```


## E-0084 · RC-01/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 99

**Previous:**

```text
| 11. Main execution flow | Fetch reviewer/run identities and project approval requirement; reject the run initiator; accept an authorized different PM decision; count without duplicates; expose resulting run approval status and audit decision.
```

**Now:**

```text
| 11. Main execution flow | Fetch reviewer/run identities and project settings; reject the run initiator unless the self-approval option is on; accept one authorized decision; ignore duplicates; expose the resulting run approval status and audit the decision (marked as self-approval when applicable).
```


## E-0085 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 100

**Previous:**

```text
| 12. Alternative flows | A solo developer who initiated the run cannot self-approve it; the run remains unapproved until a different authorized PM reviews it.
```

**Now:**

```text
| 12. Alternative flows | In a solo project the PM can turn the self-approval option on and approve their own run; with it off, the run stays pending until another authorized approver decides.
```


## E-0086 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 102

**Previous:**

```text
| 14. Outputs | Approval count and status consistent with configured requirement; reviewer identity and decision audit evidence.
```

**Now:**

```text
| 14. Outputs | Run approval status (Approved or Rejected); reviewer identity, self-approval marker and decision audit evidence.
```


## E-0087 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 104

**Previous:**

```text
| 16. UI behavior | Review must explain that the run initiator cannot approve their own run; no self-approval setting is offered. Count progress UI remains separately defined by project configuration.
```

**Now:**

```text
| 16. UI behavior | Review explains whether the initiator can approve (depends on the project's self-approval option); Project Settings › Governance offers the option and the run-approver list to the PM.
```


## E-0088 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 107

**Previous:**

```text
| 19. Notifications | No separate self-approval event notification is specified; normal approval author notification still applies.
```

**Now:**

```text
| 19. Notifications | No separate self-approval notification; normal approval author notification still applies; the self-approval is visible in the audit trail.
```


## E-0089 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 108

**Previous:**

```text
| 20. Audit implications | Record the approving PM, run, decision and timestamp in the shared audit evidence; rejected self-approval attempts are denied.
```

**Now:**

```text
| 20. Audit implications | Record the approver, run, decision, timestamp and self-approval marker; attempts denied while the option is off are recorded as authorization events.
```


## E-0090 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 110

**Previous:**

```text
M2 relies on aggregate status and must not infer permission from an incomplete count.
```

**Now:**

```text
M2 relies on the persisted run approval status and its source.
```


## E-0091 · RC-03/RC-01 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 114

**Previous:**

```text
| 26. Unresolved details | Default approval count is open; do not hardcode proposed 1 as confirmed. Whether distinct approval records or distinct reviewers are counted, and changing required approvals while review is in progress, remain unresolved. Self-approval is settled as prohibited.
```

**Now:**

```text
| 26. Unresolved details | One decision per run in MVP (F7-D); multi-approver voting not decided (DEC-M4-006). Self-approval option decided 30 Nov 2026; storage/audit details OPEN (DEC-M4-009). Changing settings while a review is in progress needs a snapshot/recheck decision.
```


## E-0092 · RC-06 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 48

**Previous:**

```text
| 26. Unresolved details | Non-main manual run approval path conflicts with universal routing shorthand.
```

**Now:**

```text
| 26. Unresolved details | Non-release-branch runs never enter the queue (F7-E, resolved in principle).
```


## E-0093 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`, line 95

**Previous:**

```text
- **AC-M4.4.F03-01**: A PM who started a run is always denied approval; a different authorized PM must approve.
```

**Now:**

```text
- **AC-M4.4.F03-01**: With the self-approval option off, the person who started a run is denied approval; another authorized approver must decide. With it on, an authorized initiator can approve and the audit entry is marked as a self-approval.
```


## E-0094 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`, line 97

**Previous:**

```text
- **AC-M4.4.F03-03**: Self-approval is always denied; a different authorized PM must approve the run.
```

**Now:**

```text
- **AC-M4.4.F03-03**: Only the project PM can change the self-approval option or the run-approver list; other actors are denied.
```


## E-0095 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`, line 99

**Previous:**

```text
- **AC-M4.4.F03-05**: A project can require several approvals without treating one as sufficient.
```

**Now:**

```text
- **AC-M4.4.F03-05**: One authorized decision makes the run Approved or Rejected (MVP, F7-D); a second decision can't overwrite it.
```


## E-0096 · RC-03/RC-01 · replace

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`, line 103

**Previous:**

```text
Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Default approval count is open; do not hardcode proposed 1 as confirmed. Are distinct approval records or distinct reviewers counted? Text prevents same approval twice but does not explicitly define reviewer uniqueness. Changing required approvals/self-approval while review is in progress needs a snapshot/recheck decision.
```

**Now:**

```text
Readiness: **PARTIALLY DEFINED**. Blocking/partial details: One decision per run in MVP; voting not decided (DEC-M4-006). Self-approval option storage/audit details OPEN (DEC-M4-009). Changing settings while a review is in progress needs a snapshot/recheck decision.
```


## E-0097 · CF-06 · replace

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`, line 118

**Previous:**

```text
- **AC-M4.5.F02-01**: A waiting run notifies project PMs.
```

**Now:**

```text
- **AC-M4.5.F02-01**: A waiting run notifies project PMs (PROPOSED: also listed Developers, DEC-M4-012).
```


## E-0098 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`, line 125

**Previous:**

```text
Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Precise publication/deduplication payload and aggregate Approved notification timing for multiple approvals require definition.
```

**Now:**

```text
Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Precise publication/deduplication payload requires definition; aggregate timing not applicable in MVP.
```


## E-0099 · RC-04/RC-05/RC-02 · add

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`

**Previous:** (nothing — addition)

**Added:**

```text

## December 2026 additions (RC-02, RC-04, RC-05)

- **AC-M4.4.F02-R1**: A Developer on the run-approver list can approve and reject; an unlisted Developer is denied (FR-M4-033).
- **AC-M4.3.F01-R1**: With "Require human approval" off (PM only), an eligible run is Approved automatically with the system as actor and an audit entry naming the policy version; it deploys to Local Hardhat and is refused on Sepolia until a human approves it (FR-M4-048).
- **AC-M4.3.F01-R2**: Saving a policy asks whether to reevaluate pending runs; Yes reevaluates only pending runs, No leaves them; approved runs are never changed (FR-M4-049).
- **AC-M4.5.F03-R1**: The signer refuses any deployment without a persisted Approved state of the required source (F7-010).

```


## E-0100 · RC-19 · replace

`ASSUMPTIONS-AND-DECISIONS.md`, line 21

**Previous:**

```text
## Agreed M2 decisions — 2026-11-19
```

**Now:**

```text
## Agreed M2 decisions — 2026-11-19

> **Partly superseded (Dec 2026 reconciliation).** Self-approval is now a per-project option (F7-B, 30 Nov), Developers on the run-approver list can approve, one decision per run (F7-D), automatic Local-only approval when the PM turns off "Require human approval" (C-44), and watcher start is a per-environment setting (C-04). See "Decisions applied — December 2026" below. The 19 Nov bullets are kept as dated history.
```


## E-0101 · RC-19 · replace

`EXECUTIVE-SUMMARY.md`, line 21

**Previous:**

```text
These are product decisions, not evidence that the implementation is complete or tested.
```

**Now:**

```text
These are product decisions, not evidence that the implementation is complete or tested. **Dec 2026:** the self-approval ban and the mandatory watcher start were later replaced (F7-B, C-04, owner decisions 26–30 Nov); see ASSUMPTIONS-AND-DECISIONS, "Decisions applied — December 2026".
```


## E-0102 · RC-19 · replace

`REVIEW-SUMMARY.md`, line 27

**Previous:**

```text
Original source-extraction artifacts remain unchanged as historical evidence.
```

**Now:**

```text
Original source-extraction artifacts remain unchanged as historical evidence. **Dec 2026:** the self-approval ban, PM-only approval, configurable approval counts and mandatory watcher start in this paragraph were later replaced; see [13-Reconciliation-2026-12](13-Reconciliation-2026-12/Reconciliation-Log.md).
```


## E-0103 · RC-01/RC-02 · replace

`00-System-Overview/End-to-End-Lifecycle.md`, line 5

**Previous:**

```text
PM approval is attached to the Pipeline Run and its validated artifacts, not to a deployment request or target network. The run initiator cannot approve their own run; an authorized different PM must approve.
```

**Now:**

```text
One approval decision (the PM or a Developer on the run-approver list; automatic for Local Hardhat only when the PM turns off "Require human approval") is attached to the Pipeline Run and its validated artifacts, not to a deployment request or target network. The run initiator may approve only when the project's self-approval option is on.
```


## E-0104 · RC-01/RC-02/RC-03 · replace

`07-Workflows/Security-and-Approval.md`, line 7

**Previous:**

```text
A PM opens the main-branch review queue and exact commit/build/test/scan/policy/artifact evidence. Approve permits an optional note; Reject requires a reason. Backend authority and configured approval count govern the run-level decision. The run initiator cannot approve their own run; a different authorized PM must approve.
```

**Now:**

```text
A PM or a Developer on the run-approver list opens the main-branch review queue and exact commit/build/test/scan/policy/artifact evidence. Approve permits an optional note; Reject requires a reason. Backend authority governs the single run-level decision (one per run in MVP). The run initiator may approve only when the project's self-approval option is on. If the PM has turned off "Require human approval", eligible runs are approved automatically for Local Hardhat only and wait here for a human approval before Sepolia.
```


## E-0105 · RC-01/RC-02 · replace

`07-Workflows/Pipeline-Lifecycle.md`, line 12

**Previous:**

```text
| 6 | M4 PM reviews eligible run and records the run-level decision | Approval is distinct from policy/outcome; the run initiator cannot approve their own run
```

**Now:**

```text
| 6 | M4 approver (PM or listed Developer) reviews eligible run and records the single run-level decision | Approval is distinct from policy/outcome; the run initiator may approve only when the project's self-approval option is on
```


## E-0106 · RC-01/RC-03 · replace

`05-Data/Entity-Catalog.md`, line 82

**Previous:**

```text
| Confirmed field labels | id, organization_id, name, description, framework, required_approvals (allow_self_approval source field superseded; no user-configurable self-approval) |
```

**Now:**

```text
| Confirmed field labels | id, organization_id, name, description, framework, required_approvals (MVP: one decision), allow_self_approval (per-project, PM-controlled, default false; storage/audit details OPEN, DEC-M4-009); project run-approver list (logical record, fields PROPOSED, DEC-M4-010); archived state (OD-01, fields PROPOSED) |
```


## E-0107 · RC-01 · replace

`05-Data/Entity-Catalog.md`, line 86

**Previous:**

```text
| Update conditions | Authorized project settings; run-initiator self-approval prohibited; required-approval default open |
```

**Now:**

```text
| Update conditions | Authorized project settings; only the PM changes the self-approval option and the run-approver list; archive/restore by PM, Org Owner or Org Admin (BR-023) |
```


## E-0108 · RC-01 · replace

`05-Data/Entity-Catalog.md`, line 424

**Previous:**

```text
| Confirmed field labels | id, run_id, reviewer_id, decision, note, created_at (no successful self-approval record; initiator attempts are denied) |
```

**Now:**

```text
| Confirmed field labels | id, run_id, reviewer_id, decision, note, created_at; self-approval marker and approval source (human / system for automatic Local approval) PROPOSED, DEC-M4-009/DEC-M4-011 |
```


## E-0109 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/Data-Contracts.md`, line 46

**Previous:**

```text
- Baseline fields: `id, organization_id, name, description, framework, required_approvals (no self-approval setting or persisted override)`.
```

**Now:**

```text
- Baseline fields: `id, organization_id, name, description, framework, required_approvals (MVP: one decision), allow_self_approval (PM-controlled, default false)`; plus a project run-approver list and archived state (fields PROPOSED).
```


## E-0110 · RC-01/RC-02 · replace

`06-Interfaces/API-Capability-Catalog.md`, line 284

**Previous:**

```text
| Authorization | PM; run initiator cannot approve their own run; a different authorized PM must approve; backend refusal recorded |
```

**Now:**

```text
| Authorization | PM or a Developer on the run-approver list; the run initiator may approve only when the project's self-approval option is on; backend refusal recorded |
```


## E-0111 · RC-01 · replace

`06-Interfaces/API-Capability-Catalog.md`, line 285

**Previous:**

```text
| Errors / recovery | Missing rejection reason; unauthorized/self approval; blocked/missing evidence |
```

**Now:**

```text
| Errors / recovery | Missing rejection reason; unauthorized approver; self-approval while the option is off; blocked/missing evidence |
```


## E-0112 · RC-01 · replace

`06-Interfaces/Events-and-Jobs.md`, line 41

**Previous:**

```text
| M4 | Policy changed; run approved/rejected; finding acknowledged; initiator self-approval denied |
```

**Now:**

```text
| M4 | Policy changed; policy reevaluation of pending runs; run approved/rejected (human or automatic); self-approval used; self-approval setting / run-approver list changed; finding acknowledged; self-approval denied while option off |
```


## E-0113 · RC-01 · replace

`06-Interfaces/Proposed-Command-and-Result-Contracts.md`, line 68

**Previous:**

```text
Explicit source rules are enforced: run initiator self-approval is prohibited;
```

**Now:**

```text
Explicit rules are enforced: run initiator self-approval is refused unless the project's self-approval option is on;
```


## E-0114 · RC-01 · replace

`06-Interfaces/Proposed-Command-and-Result-Contracts.md`, line 124

**Previous:**

```text
| Approval | Wrong role; run-initiator self-approval attempt;
```

**Now:**

```text
| Approval | Wrong role (not PM or listed Developer); self-approval attempt while the option is off;
```


## E-0115 · RC-01/RC-03 · replace

`04-Architecture/Atomicity-and-Recovery-Review.md`, line 36

**Previous:**

```text
Confirmed project decision: one Pipeline Run is reviewed by a PM other than the run initiator; self-approval is prohibited. Configurable approval count, no repeated counting,
```

**Now:**

```text
Confirmed project decisions (updated 27–30 Nov 2026): one decision per Pipeline Run by the PM or a listed Developer; the initiator may decide only when the project's self-approval option is on. RECOMMENDED atomic first-valid decisive transition, no repeated counting,
```


## E-0116 · RC-01/RC-03 · replace

`04-Architecture/Security-Architecture.md`, line 12

**Previous:**

```text
| Governance | PM approval, run initiator self-approval prohibited, configured multiple approvals, no duplicate counting;
```

**Now:**

```text
| Governance | One run approval (PM or listed Developer; automatic for Local Hardhat only when the PM disables human approval), self-approval only when the project option is on, no duplicate counting; signer trusts only persisted approval state;
```


## E-0117 · RC-01/RC-03 · replace

`04-Architecture/Shared-Services.md`, line 12

**Previous:**

```text
| Run approval status | M4 | M2 | PM decisions, required approvals, prohibition on run-initiator self-approval, dedup | Count/rejection race and config-change semantics |
```

**Now:**

```text
| Run approval status | M4 | M2 | One decision (PM or listed Developer, or automatic Local-only), approval source, self-approval option, dedup | Concurrent decision and config-change semantics |
```


## E-0118 · RC-02/CF-02/OD-01 · replace

`02-Modules/M5-Platform-and-Access/Requirements.md`, line 18

**Previous:**

```text
| FR-M5-010 | M5.4.F02 | Manage project settings and governance controls: Project settings include General, Integrations and Danger zone; no custom per-person permissions
```

**Now:**

```text
| FR-M5-010 | M5.4.F02 | Manage project settings and governance controls: Project settings include General, Integrations, Governance and Danger zone (Archive and Delete); no custom per-person permissions except the PM-managed run-approver list
```


## E-0119 · RC-02 · replace

`02-Modules/M5-Platform-and-Access/Requirements.md`, line 54

**Previous:**

```text
| FR-M5-046 | M5.4.F02 | Provide General, Integrations and Danger zone project settings.
```

**Now:**

```text
| FR-M5-046 | M5.4.F02 | Provide General, Integrations, Governance and Danger zone project settings.
```


## E-0120 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/Requirements.md`, line 55

**Previous:**

```text
| FR-M5-047 | M5.4.F02 | Expose the project’s approval requirement/count settings only; do not expose a self-approval override.
```

**Now:**

```text
| FR-M5-047 | M5.4.F02 | Expose the project's governance settings to the PM: the run-approver list and the self-approval option (off by default).
```


## E-0121 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/Requirements.md`, line 56

**Previous:**

```text
| FR-M5-048 | M5.4.F02 | Enforce that the run initiator cannot approve their own run; no setting can enable self-approval.
```

**Now:**

```text
| FR-M5-048 | M5.4.F02 | Provide the per-project self-approval option to M4; with it off, the run initiator cannot approve their own run.
```


## E-0122 · CF-02 · replace

`02-Modules/M5-Platform-and-Access/Requirements.md`, line 61

**Previous:**

```text
| FR-M5-053 | M5.5.F01 | Do not provide custom or per-person permissions.
```

**Now:**

```text
| FR-M5-053 | M5.5.F01 | Roles are fixed (Org Owner/Admin/Member; project PM/Developer). No custom roles and no per-person permission grants, with one exception: the project's run-approver list, edited only by the project PM, lets named Developers approve or reject runs in that project.
```


## E-0123 · RC-02/OD-01/OD-02 · add

`02-Modules/M5-Platform-and-Access/Requirements.md`

**Previous:** (nothing — addition)

**Added:**

```text
| FR-M5-089 | M5.4.F02 | Project Settings › Governance holds the run-approver list and the self-approval option; only the project PM can change them; every change is audited. (Added Dec 2026, RC-02; owner decision 30 Nov 2026; Figma 05 · governance) |
| FR-M5-090 | M5.4.F03 | Archive a project (PM, Org Owner or Org Admin) with confirmation: the project becomes read-only; watchers pause with reason "Project archived"; alert rules stop evaluating; queued/running runs are cancelled; pushes start no runs and are logged "Project archived"; pending approvals can't be decided; no deployments start; existing alerts keep their state; runs, artifacts, Registry, audit and the Sepolia wallet are kept. Archive is refused while any deployment attempt is Pending or Unknown. The action is audited. (Added Dec 2026, OD-01; owner decision 2 Dec 2026) |
| FR-M5-091 | M5.4.F03 | Restore an archived project (PM, Org Owner or Org Admin): watchers resume from their checkpoints, alert rules are re-enabled and runs/deployments are allowed again; audited. (Added Dec 2026, OD-01) |
| FR-M5-092 | M5.3.F03 | An organization has exactly one Owner. Only the Owner can transfer ownership (the previous Owner stays as Admin) or delete the organization (typed confirmation; removes its projects, members and GitHub connection). The Owner can't leave before transferring ownership. All actions audited. (Added Dec 2026, OD-02; owner decision 2 Dec 2026) |
| FR-M5-093 | M5.5.F03 | Owner and Admin can remove organization members; an Admin can't remove the Owner; a member who is the only PM of a project can't be removed until another PM is assigned. Removed members lose access; their past runs, approvals and audit records are kept; they can be invited again. Members other than the Owner can leave the organization. (Added Dec 2026, OD-02) |
```


## E-0124 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/Workflows.md`, line 156

**Previous:**

```text
- Data passed: Project details; required approvals; initiator self-approval is prohibited; membership management handed to M5.5 → Updated project and governance configuration.
```

**Now:**

```text
- Data passed: Project details; run-approver list; self-approval option (PM only, off by default); membership management handed to M5.5 → Updated project and governance configuration.
```


## E-0125 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/Workflows.md`, line 158

**Previous:**

```text
- UI: Show the required-approvals control only; do not expose a self-approval override. Default approval count remains undecided.
```

**Now:**

```text
- UI: Project Settings › Governance shows the run-approver list and the self-approval option to the PM; one decision per run in MVP.
```


## E-0126 · RC-02/OD-01 · replace

`02-Modules/M5-Platform-and-Access/Workflows.md`, line 160

**Previous:**

```text
- State changes: Project settings include General, Integrations and Danger zone; no custom per-person permissions; no additional enum/transition asserted.
```

**Now:**

```text
- State changes: Project settings include General, Integrations, Governance and Danger zone; no custom per-person permissions except the run-approver list; Archive/Restore adds an archived project state (BR-023).
```


## E-0127 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/Submodules/Project-Lifecycle/README.md`, line 56

**Previous:**

```text
| 3. User problem solved | A project administrator needs approval-count settings that M4 can enforce; the run initiator is never permitted to self-approve. |
```

**Now:**

```text
| 3. User problem solved | The PM needs governance settings M4 can enforce: who can approve runs (run-approver list) and whether an initiator may approve their own run (self-approval option). |
```


## E-0128 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/Submodules/Project-Lifecycle/README.md`, line 62

**Previous:**

```text
| 9. Validation | Run initiator cannot self-approve; role checks backend; exact required-approval range unspecified |
```

**Now:**

```text
| 9. Validation | Only the PM changes governance settings; role checks backend; one decision per run in MVP |
```


## E-0129 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/Submodules/Project-Lifecycle/README.md`, line 69

**Previous:**

```text
| 16. UI behavior | Show the required-approvals control only; no self-approval override is exposed. Default approval count remains undecided;
```

**Now:**

```text
| 16. UI behavior | Governance tab shows the run-approver list and the self-approval option (off by default);
```


## E-0130 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/Submodules/Project-Lifecycle/README.md`, line 75

**Previous:**

```text
| 22. Cross-module interactions | M4 rejects run-initiator self-approval and enforces approval requirements;
```

**Now:**

```text
| 22. Cross-module interactions | M4 applies the self-approval option and the run-approver list;
```


## E-0131 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/Figma-Gaps.md`, line 8

**Previous:**

```text
| GAP-M5-002 | SPEC/FIGMA CONFLICT | Invite-step text says run initiators cannot approve their own runs; this matches the agreed project rule. | §3 p.4; §8.4 p.16; 5266:41488 | No Figma change required for self-approval; retain backend denial of initiator approval. |
```

**Now:**

```text
| GAP-M5-002 | SPEC/FIGMA CONFLICT | Invite-step text says run initiators cannot approve their own runs. **Superseded Dec 2026:** self-approval is a per-project option (F7-B); the Finalized frame 12 already says the PM can turn it on in Governance. | §3 p.4; §8.4 p.16; 5266:41488 | Keep the copy conditional on the option; backend denies initiator approval only while the option is off. |
```


## E-0132 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/Figma-Gaps.md`, line 9

**Previous:**

```text
| GAP-M5-003 | DESIGN GAP | Project general settings lacks an observed required-approval-count control; no self-approval override is required under the agreed project rule. | §9.4 p.17; §12 pp.22–23; 5266:45371 | No self-approval control is needed; decide required approval count default/range with M4. |
```

**Now:**

```text
| GAP-M5-003 | DESIGN GAP | Project general settings lacks an observed required-approval-count control. **Superseded Dec 2026:** the Finalized page adds a Governance tab with the run-approver list and the self-approval option; one decision per run in MVP, so no count control is needed. | §9.4 p.17; §12 pp.22–23; 5266:45371; Finalized 6800:22578 | Remove "Require two approvals" from the Governance tab (design sync, CF-01). |
```


## E-0133 · RC-02 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 220

**Previous:**

```text
| permission | Project PM; self-approval only when project allows it |
```

**Now:**

```text
| permission | Project PM or a Developer on the run-approver list; self-approval only when the project's option is on |
```


## E-0134 · RC-03 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 224

**Previous:**

```text
| validation | Backend checks PM, self-approval default off, configured count, no double counting |
```

**Now:**

```text
| validation | Backend checks approver (PM or listed Developer), self-approval option (default off), one decision per run, no double counting |
```


## E-0135 · RC-03 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 225

**Previous:**

```text
| state_changes | Record attributable decision; Approved when required count satisfied |
```

**Now:**

```text
| state_changes | Record attributable decision; run becomes Approved |
```


## E-0136 · RC-03 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 229

**Previous:**

```text
| loading | SPEC-CONFIRMED aggregate approval may remain Pending until required count satisfied;
```

**Now:**

```text
| loading | One decision per run in MVP (F7-D);
```


## E-0137 · RC-03 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 230

**Previous:**

```text
| success | Reviewer/time/note retained; approval state reflects count, not artifact or deployment approval |
```

**Now:**

```text
| success | Reviewer/time/note retained; approval state is the run's, not artifact or deployment approval |
```


## E-0138 · RC-03 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 235

**Previous:**

```text
| acceptance | No same approval counted twice; default self approval denied; allowed exception audited; partial count not final approval |
```

**Now:**

```text
| acceptance | No same approval counted twice; self-approval denied while the option is off; allowed self-approval audited; first valid decision is final |
```


## E-0139 · RC-03 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 236

**Previous:**

```text
| unresolved | Settings changes, mixed decisions, aggregate notification timing, non-main review |
```

**Now:**

```text
| unresolved | Settings changes during review; concurrent decisions (RECOMMENDED atomic first-valid transition); non-main runs never reviewed (F7-E) |
```


## E-0140 · RC-02 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 639

**Previous:**

```text
| required_input | Allow self-approval, required approvals, project details |
```

**Now:**

```text
| required_input | Allow self-approval, run-approver list, project details |
```


## E-0141 · RC-02/RC-03 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 636

**Previous:**

```text
| permission | PM plus explicit Org configuration scope unresolved |
| enabled_conditions | DERIVED: authorized actor and Scoped project and valid agreed settings |
```

**Now:**

```text
| permission | Project PM only for the self-approval option and run-approver list; other settings: PM plus explicit Org configuration scope unresolved |
| enabled_conditions | DERIVED: authorized actor and Scoped project and valid agreed settings |
```


## E-0142 · RC-03 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 640

**Previous:**

```text
| validation | Self-approval default off; count can exceed one but default/range/in-flight impact unresolved; no custom roles |
```

**Now:**

```text
| validation | Self-approval default off; one decision per run in MVP; no custom roles beyond the run-approver list |
```


## E-0143 · RC-03 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 651

**Previous:**

```text
| acceptance | Default prevents self-approval; enabling permits authorized exception with audit; count not guessed one |
```

**Now:**

```text
| acceptance | Default prevents self-approval; enabling permits authorized exception with audit; only the PM can change these settings |
```


## E-0144 · RC-03 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 652

**Previous:**

```text
| unresolved | Approval count range/default and effect of changed settings |
```

**Now:**

```text
| unresolved | Effect of changed settings on reviews in progress |
```


## E-0145 · RC-02/RC-03 · replace

`03-UI-UX/Form-Specifications.md`, line 57

**Previous:**

```text
| validation | PM; self-approval off unless enabled; distinct count; exact note limits unresolved |
```

**Now:**

```text
| validation | PM or listed Developer; self-approval off unless enabled; one decision per run; exact note limits unresolved |
```


## E-0146 · RC-02 · replace

`03-UI-UX/Form-Specifications.md`, line 81

**Previous:**

```text
| fields | Allow self-approval; required approvals |
```

**Now:**

```text
| fields | Allow self-approval; run-approver list (Developer toggles) |
```


## E-0147 · RC-02 · replace

`03-UI-UX/Form-Specifications.md`, line 82

**Previous:**

```text
| types | Boolean and count |
```

**Now:**

```text
| types | Boolean; per-Developer Boolean |
```


## E-0148 · RC-03 · replace

`03-UI-UX/Form-Specifications.md`, line 83

**Previous:**

```text
| requiredness | Count validation bounds unresolved |
```

**Now:**

```text
| requiredness | None required; PM always approves |
```


## E-0149 · RC-03 · replace

`03-UI-UX/Form-Specifications.md`, line 84

**Previous:**

```text
| defaults | Allow self-approval off; count default 1 only proposed |
```

**Now:**

```text
| defaults | Allow self-approval off; no Developers on the approver list |
```


## E-0150 · RC-03 · replace

`03-UI-UX/Form-Specifications.md`, line 85

**Previous:**

```text
| validation | Multiple approvals allowed; backend PM/self-count checks; pending-run setting effects open |
```

**Now:**

```text
| validation | Only the PM can save; one decision per run in MVP; pending-run setting effects open |
```


## E-0151 · RC-01/RC-02/RC-03 · csv row substring

`03-UI-UX/Action-Behavior-Contracts.csv`, row key ACT-M4-002

**Previous:**

```text
Project PM; self-approval only when project allows it
```

**Now:**

```text
Project PM or a Developer on the run-approver list; self-approval only when the project's option is on
```


## E-0152 · RC-01/RC-02/RC-03 · csv row substring

`03-UI-UX/Action-Behavior-Contracts.csv`, row key ACT-M4-002

**Previous:**

```text
configured count
```

**Now:**

```text
one decision per run
```


## E-0153 · RC-01/RC-02/RC-03 · csv row substring

`03-UI-UX/Supplemental-Form-Contracts.csv`, row key FORM-REVIEW

**Previous:**

```text
distinct count
```

**Now:**

```text
one decision per run
```


## E-0154 · RC-01/RC-02/RC-03 · csv row substring

`03-UI-UX/Supplemental-Form-Contracts.csv`, row key FORM-GOV

**Previous:**

```text
count default 1 only proposed
```

**Now:**

```text
no Developers on the approver list
```


## E-0155 · RC-03 · replace

`10-Development-Planning/Proposed-GitHub-Issues.md`, line 953

**Previous:**

```text
Purpose: Apply project approval-count requirements while preventing accidental self-approval and double counting.
```

**Now:**

```text
Purpose: Enforce one decision per run, the project's self-approval option and the run-approver list, without double counting.
```


## E-0156 · RC-01 · replace

`10-Development-Planning/Proposed-GitHub-Issues.md`, line 1181

**Previous:**

```text
- Self-approval is prohibited; no override setting exists.
```

**Now:**

```text
- Self-approval is a per-project option, PM-only, off by default.
```


## E-0157 · RC-02 · replace

`10-Development-Planning/Proposed-GitHub-Issues.md`, line 1182

**Previous:**

```text
- Provide General, Integrations and Danger zone project settings.
- Expose required-approval-count setting only; no self-approval override.
- Enforce that the run initiator cannot approve their own run.
```

**Now:**

```text
- Provide General, Integrations, Governance and Danger zone project settings.
- Governance: run-approver list and self-approval option, PM-only, audited.
- With the option off, the run initiator cannot approve their own run.
```


## E-0158 · RC-18/CF-03 · replace

`FINAL-OPEN-DECISIONS.md`, line 13

**Previous:**

```text
| DEC-M1-001 / High | Backend language/framework; pg-boss versus jobs table — §12 p.22 — OPEN: product/engineering choice not approved
```

**Now:**

```text
| DEC-M1-001 / High | Backend language/framework; pg-boss versus jobs table — §12 p.22 — PARTLY RESOLVED 2 Dec 2026: queue = PostgreSQL with pg-boss (owner decision; M1 owns it; Redis/BullMQ not used). Backend NestJS is the current working choice, not finalized
```


## E-0159 · RC-18/CF-03 · replace

`FINAL-OPEN-DECISIONS.md`, line 13

**Previous:**

```text
| PostgreSQL queue confirmed; Node/NestJS or queue library not finalized |
```

**Now:**

```text
| Pin a pg-boss version compatible with the chosen Node runtime (current pg-boss releases need Node 22.12+ and PostgreSQL 13+, checked 2 Dec 2026); finalize NestJS |
```


## E-0160 · RC-18/RC-11 · replace

`FINAL-OPEN-DECISIONS.md`, line 18

**Previous:**

```text
| DEC-M1-007 / Medium | Mandatory watcher initialization after every successful Registry registration; asynchronous M2→M3 handoff — RESOLVED BY PROJECT DECISION (2026-11-19)
```

**Now:**

```text
| DEC-M1-007 / Medium | Watcher start after Registry registration — RESOLVED 26 Nov 2026 (C-04, confirmed by M3), replacing the 19 Nov "mandatory" decision: per-environment setting "Start a watcher for contracts deployed here", default on, can be turned off, asynchronous M2→M3 handoff
```


## E-0161 · RC-18/RC-06 · replace

`FINAL-OPEN-DECISIONS.md`, line 19

**Previous:**

```text
| DEC-M1-009 / High | GitHub default branch versus literal main — OPEN: product/engineering choice not approved
```

**Now:**

```text
| DEC-M1-009 / High | GitHub default branch versus literal main — PARTLY RESOLVED 30 Nov 2026: project default, trigger and release branch = `main`; repositories whose GitHub default branch isn't `main` remain OPEN
```


## E-0162 · RC-18/RC-13 · replace

`FINAL-OPEN-DECISIONS.md`, line 58

**Previous:**

```text
| DEC-M3-008 / High | Decide alert deduplication/grouping/reopening policy. — OPEN: product/engineering choice not approved
```

**Now:**

```text
| DEC-M3-008 / High | Decide alert deduplication/grouping/reopening policy. — PARTLY RESOLVED 26 Nov 2026 (C-07): manual Reopen returns a resolved alert to Open; a new occurrence after resolution creates a new alert; reprocessing the same rule version and canonical event never duplicates. Grouping policy OPEN
```


## E-0163 · RC-18/RC-07 · replace

`FINAL-OPEN-DECISIONS.md`, line 70

**Previous:**

```text
| DEC-M4-002 / High | Cross-scan finding identity, branch baseline, partial scan handling and reappearance semantics are not defined. — OPEN: product/engineering choice not approved
```

**Now:**

```text
| DEC-M4-002 / High | Cross-scan finding identity, branch baseline, partial scan handling and reappearance semantics. — RESOLVED IN PRINCIPLE 27 Nov 2026 (F7-F1): correlate by normalized Slither detector, contract/source context and stable code evidence (not line number or one naive hash); only a successful, complete, comparable scan can mark Fixed; keep evidence, first/last seen, uncertainty and reappearance history. Exact fingerprint, remapping, thresholds and schema still to verify
```


## E-0164 · RC-18/RC-05 · replace

`FINAL-OPEN-DECISIONS.md`, line 71

**Previous:**

```text
| DEC-M4-004 / High | Policy version selection instant, reevaluation behavior and rule precedence/defaults are not defined. — OPEN: product/engineering choice not approved
```

**Now:**

```text
| DEC-M4-004 / High | Policy version selection instant, reevaluation behavior and rule precedence/defaults. — PARTIALLY RESOLVED 27 Nov 2026 (F7-C): policy save asks whether to reevaluate runs waiting for approval; approved runs excluded (FR-M4-049). Rule precedence, concurrent-save timing, other re-evaluations and manual revocation OPEN
```


## E-0165 · RC-18/RC-06 · replace

`FINAL-OPEN-DECISIONS.md`, line 72

**Previous:**

```text
| DEC-M4-005 / High | Generic Allowed/Review required routing conflicts in scope with the main-branch-only approval list; non-main manual run approval path is undefined. — OPEN: product/engineering choice not approved
```

**Now:**

```text
| DEC-M4-005 / High | Non-main manual run approval path. — RESOLVED IN PRINCIPLE 27 Nov 2026 (F7-E): non-release-branch runs may build, test, scan and be evaluated but can't be approved or deployed; release branch = `main` (30 Nov 2026); backend checks the recorded branch reference. Edge cases (renamed branch, force-push, protected branch, detached commit) need an M1/M4 spec
```


## E-0166 · RC-18/RC-03 · replace

`FINAL-OPEN-DECISIONS.md`, line 73

**Previous:**

```text
| DEC-M4-006 / High | Default required approval count remains proposed 1; distinct-reviewer counting, mixed concurrent decisions and settings changes during review are unspecified. — OPEN: product/engineering choice not approved
```

**Now:**

```text
| DEC-M4-006 / High | Approval count. — PARTIALLY RESOLVED 27 Nov 2026 (F7-D): exactly one decisive approval or rejection per run in MVP (Pending Approval → Approved \| Rejected); no quorum or second reviewer. Future multi-approver voting not decided; settings changes during review OPEN
```


## E-0167 · RC-18/RC-04 · replace

`FINAL-OPEN-DECISIONS.md`, line 76

**Previous:**

```text
| DEC-M4-008 / Medium | Resolved by project decision: run-level approval is required for every target; Local and Sepolia share the same approval.
```

**Now:**

```text
| DEC-M4-008 / Medium | Resolved by project decision, confirmed 27 Nov 2026 (F7-A): run-level approval is required for every target; Local and Sepolia share the same approval. With "Require human approval" off, Local approval is automatic (C-44, DEC-M4-011).
```


## E-0168 · RC-18/OD-01 · replace

`FINAL-OPEN-DECISIONS.md`, line 85

**Previous:**

```text
| DEC-M5-003 / High | Project deletion confirmation conflicts with any assumed cascade over immutable run records; deletion semantics are undefined. — OPEN: product/engineering choice not approved
```

**Now:**

```text
| DEC-M5-003 / High | Project deletion confirmation conflicts with any assumed cascade over immutable run records; deletion semantics are undefined. — OPEN for deletion; archive is now decided separately (DEC-M5-013)
```


## E-0169 · RC-18 · replace

`FINAL-OPEN-DECISIONS.md`, line 3

**Previous:**

```text
One authoritative register for this package: **63 canonical review records**,
```

**Now:**

```text
One authoritative register for this package: **72 canonical review records** (63 from 21 Nov plus 9 added in the December 2026 reconciliation),
```


## E-0170 · RC-18 · add

`FINAL-OPEN-DECISIONS.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Added in the December 2026 reconciliation

| ID / severity | Issue / status | Recommended owner | Dependencies | Minimum next action |
| --- | --- | --- | --- | --- |
| DEC-M1-020 / Medium | Environment "Who can deploy" field — DECIDED 30 Nov 2026 (Q-17): removed; each environment shows a read-only Deployment rules summary; who may deploy stays a project-role permission (PM and Developer). Per-environment role limits are a possible stretch item, not MVP | M1 owner (Trishan) | DEC-M4-011 | Update screens 16, 16a, 16b (design sync) |
| DEC-M2-012 / Medium | Ordinary M2 rules for editing or cancelling a deployment attempt (authorization, revalidation; no approval lifecycle) — OPEN (F7-040) | M2 owner | DEC-M2-009 | Define without adding an approval state |
| DEC-M2-013 / Medium | How M2 screens summarize the six M3 watcher states, especially Lagging vs Paused — OPEN (C-43, F6-007) | M2 + M3 owners | DEC-M3-001 | Document the mapping jointly |
| DEC-M4-009 / High | Self-approval option — DECIDED 30 Nov 2026: per project, toggled only by the project PM, off by default (F7-B). Storage and audit details OPEN | M4 owner + M5 | DEC-M5-011 | Define `allow_self_approval` storage and audit entries |
| DEC-M4-010 / High | Run-approver list (Developers who can approve and reject runs) — DECIDED 30 Nov 2026; only the PM edits it (Q-18). How changes are audited OPEN | M4 owner + M5 | DEC-M5-009 | Define storage and audit of list changes |
| DEC-M4-011 / High | "Require human approval" toggle (C-44, Q-16) — DECIDED 30 Nov 2026: default on; PM only; Local Hardhat only; off = automatic system approval with audit; Sepolia always human; auto-approved run can be human-approved later for Sepolia. Exact state names and the effect of rejecting an auto-approved run OPEN | M4 owner + M2 | DEC-M4-004 | Name the states; decide rejection effect |
| DEC-M4-012 / Medium | Notify Developers on the run-approver list when a run waits for approval — OPEN (PROPOSED: yes) | M4 + M5 owners | DEC-M4-010 | Decide recipients |
| DEC-M5-013 / High | Archive project — DECIDED 2 Dec 2026: in scope; PM, Org Owner or Org Admin archive and restore; watchers pause, alert rules stop, queued/running runs cancelled, pushes ignored, pending approvals frozen, no deployments; blocked while a deployment attempt is Pending or Unknown; existing alerts keep their state; restore resumes from checkpoints (BR-023, FR-M5-090/091) | M5 owner + M1/M3 | DEC-M5-003 | Define archived-state storage and the watcher pause reason |
| DEC-M5-014 / High | Organization ownership — DECIDED 2 Dec 2026: one Owner at a time; only the Owner transfers ownership or deletes the organization; previous Owner becomes Admin; Owner can't leave before transferring; Admin can't remove the Owner; the only PM of a project can't be removed until another PM is assigned (BR-024, FR-M5-092/093) | M5 owner | DEC-M5-006 | Define audit entries and organization-deletion cascade |

**Also updated (December 2026):** DEC-M5-009 (alias DEC-M4-007) — M4 cross-module obligations resolved in principle 27 Nov 2026 (F7-F2): M1→M4, M4→M1/M2, M2→M4/M1 and M4→M5 obligations; payloads, endpoints, schema, transport and audit retention remain OPEN. DEC-M2-011 follows DEC-M4-005.

```


## E-0171 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M1-001, column status

**Previous:**

```text
OPEN: product/engineering choice not approved
```

**Now:**

```text
PARTLY RESOLVED 2026-12-02: queue = PostgreSQL with pg-boss (owner decision); backend NestJS current, not finalized
```


## E-0172 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M1-001, column minimum_next_action

**Previous:**

```text
PostgreSQL queue confirmed; Node/NestJS or queue library not finalized
```

**Now:**

```text
Pin a pg-boss version compatible with the Node runtime; finalize NestJS
```


## E-0173 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M1-007, column status

**Previous:**

```text
RESOLVED BY PROJECT DECISION (2026-11-19)
```

**Now:**

```text
RESOLVED 2026-11-26 (C-04): per-environment watcher setting, default on, asynchronous; replaces 2026-11-19 mandatory start
```


## E-0174 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M1-007, column minimum_next_action

**Previous:**

```text
Remove optional auto-start semantics from implementation contracts; retain watcher configuration details as M3 engineering work.
```

**Now:**

```text
Implement the environment setting; exact handoff payload remains engineering work
```


## E-0175 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M1-009, column status

**Previous:**

```text
OPEN: product/engineering choice not approved
```

**Now:**

```text
PARTLY RESOLVED 2026-11-30: default/trigger/release branch = main; non-main GitHub defaults OPEN
```


## E-0176 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M3-008, column status

**Previous:**

```text
OPEN: product/engineering choice not approved
```

**Now:**

```text
PARTLY RESOLVED 2026-11-26 (C-07): Reopen → Open; new occurrence after resolution = new alert; grouping OPEN
```


## E-0177 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M4-002, column status

**Previous:**

```text
OPEN: product/engineering choice not approved
```

**Now:**

```text
RESOLVED IN PRINCIPLE 2026-11-27 (F7-F1); exact correlation details to verify
```


## E-0178 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M4-004, column status

**Previous:**

```text
OPEN: product/engineering choice not approved
```

**Now:**

```text
PARTIALLY RESOLVED 2026-11-27 (F7-C): save asks to reevaluate pending runs; approved excluded; precedence/timing OPEN
```


## E-0179 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M4-005, column status

**Previous:**

```text
OPEN: product/engineering choice not approved
```

**Now:**

```text
RESOLVED IN PRINCIPLE 2026-11-27 (F7-E): non-release-branch runs never approved or deployed; release branch = main
```


## E-0180 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M4-006, column status

**Previous:**

```text
OPEN: product/engineering choice not approved
```

**Now:**

```text
PARTIALLY RESOLVED 2026-11-27 (F7-D): one decision per run in MVP; voting not decided
```


## E-0181 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M4-008, column status

**Previous:**

```text
RESOLVED BY PROJECT DECISION (2026-11-19)
```

**Now:**

```text
RESOLVED 2026-11-19, confirmed 2026-11-27 (F7-A); automatic Local approval per DEC-M4-011
```


## E-0182 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M5-003, column status

**Previous:**

```text
OPEN: product/engineering choice not approved
```

**Now:**

```text
OPEN for deletion; archive decided separately (DEC-M5-013)
```


## E-0183 · RC-18 · csv cell

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`, decision_id=DEC-M5-009, column status

**Previous:**

```text
OPEN: product/engineering choice not approved
```

**Now:**

```text
OPEN; M4 obligations (alias DEC-M4-007) resolved in principle 2026-11-27 (F7-F2)
```


## E-0184 · RC-18 · csv row added

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M1-020 | M1 | Medium | DECIDED 2026-11-30 (Q-17) | Environment "Who can deploy" field | Read-only Deployment rules summary; deploy permission = project role (PM, Developer) | M1 owner | DEC-M4-011 | Update screens 16, 16a, 16b | DEC-M1-020 | Decided product behavior (Dec 2026 reconciliation)
```


## E-0185 · RC-18 · csv row added

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M2-012 | M2 | Medium | OPEN | Ordinary rules for editing/cancelling a deployment attempt | No approval lifecycle (F7-040) | M2 owner | DEC-M2-009 | Define authorization and revalidation rules | DEC-M2-012 | UNRESOLVED unless status explicitly confirms interpretation; proposed resolution not accepted
```


## E-0186 · RC-18 · csv row added

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M2-013 | M2 | Medium | OPEN | M2 summary of the six M3 watcher states | C-43; F6-007 | M2 + M3 owners | DEC-M3-001 | Document mapping (Lagging vs Paused) | DEC-M2-013 | UNRESOLVED unless status explicitly confirms interpretation; proposed resolution not accepted
```


## E-0187 · RC-18 · csv row added

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M4-009 | M4 | High | DECIDED 2026-11-30; storage/audit OPEN | Self-approval option | Per project; PM toggles; default off (F7-B) | M4 + M5 owners | DEC-M5-011 | Define storage and audit | DEC-M4-009 | Decided product behavior (Dec 2026 reconciliation)
```


## E-0188 · RC-18 · csv row added

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M4-010 | M4 | High | DECIDED 2026-11-30; audit of changes OPEN | Run-approver list | PM plus listed Developers approve/reject; only PM edits (Q-18) | M4 + M5 owners | DEC-M5-009 | Define storage and audit | DEC-M4-010 | Decided product behavior (Dec 2026 reconciliation)
```


## E-0189 · RC-18 · csv row added

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M4-011 | M4 | High | DECIDED 2026-11-30; state names and rejection effect OPEN | "Require human approval" toggle (C-44) | Default on; PM only; Local only; off = automatic system approval; Sepolia always human | M4 owner + M2 | DEC-M4-004 | Name states; decide rejection effect | DEC-M4-011 | Decided product behavior (Dec 2026 reconciliation)
```


## E-0190 · RC-18 · csv row added

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M4-012 | M4 | Medium | OPEN (PROPOSED: yes) | Notify listed Developers of runs waiting for approval | FR-M4-041 names PMs only | M4 + M5 owners | DEC-M4-010 | Decide recipients | DEC-M4-012 | UNRESOLVED unless status explicitly confirms interpretation; proposed resolution not accepted
```


## E-0191 · RC-18 · csv row added

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M5-013 | M5 | High | DECIDED 2026-12-02 | Archive project behavior | BR-023; FR-M5-090/091 | M5 owner + M1/M3 | DEC-M5-003 | Define archived-state storage | DEC-M5-013 | Decided product behavior (Dec 2026 reconciliation)
```


## E-0192 · RC-18 · csv row added

`11-Audit-and-Reviews/Canonical-Open-Decisions.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M5-014 | M5 | High | DECIDED 2026-12-02 | Organization ownership, deletion, leaving and member removal | BR-024; FR-M5-092/093 | M5 owner | DEC-M5-006 | Define audit entries and deletion cascade | DEC-M5-014 | Decided product behavior (Dec 2026 reconciliation)
```


## E-0193 · RC-18 · csv row added

`11-Audit-and-Reviews/Decision-Aliases.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M1-020 | DEC-M1-020 | December 2026 reconciliation (merged context v1.3; owner decisions 30 Nov / 2 Dec 2026)
```


## E-0194 · RC-18 · csv row added

`11-Audit-and-Reviews/Decision-Aliases.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M2-012 | DEC-M2-012 | December 2026 reconciliation (merged context v1.3; owner decisions 30 Nov / 2 Dec 2026)
```


## E-0195 · RC-18 · csv row added

`11-Audit-and-Reviews/Decision-Aliases.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M2-013 | DEC-M2-013 | December 2026 reconciliation (merged context v1.3; owner decisions 30 Nov / 2 Dec 2026)
```


## E-0196 · RC-18 · csv row added

`11-Audit-and-Reviews/Decision-Aliases.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M4-009 | DEC-M4-009 | December 2026 reconciliation (merged context v1.3; owner decisions 30 Nov / 2 Dec 2026)
```


## E-0197 · RC-18 · csv row added

`11-Audit-and-Reviews/Decision-Aliases.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M4-010 | DEC-M4-010 | December 2026 reconciliation (merged context v1.3; owner decisions 30 Nov / 2 Dec 2026)
```


## E-0198 · RC-18 · csv row added

`11-Audit-and-Reviews/Decision-Aliases.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M4-011 | DEC-M4-011 | December 2026 reconciliation (merged context v1.3; owner decisions 30 Nov / 2 Dec 2026)
```


## E-0199 · RC-18 · csv row added

`11-Audit-and-Reviews/Decision-Aliases.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M4-012 | DEC-M4-012 | December 2026 reconciliation (merged context v1.3; owner decisions 30 Nov / 2 Dec 2026)
```


## E-0200 · RC-18 · csv row added

`11-Audit-and-Reviews/Decision-Aliases.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M5-013 | DEC-M5-013 | December 2026 reconciliation (merged context v1.3; owner decisions 30 Nov / 2 Dec 2026)
```


## E-0201 · RC-18 · csv row added

`11-Audit-and-Reviews/Decision-Aliases.csv`

**Previous:** (nothing — addition)

**Added:**

```text
DEC-M5-014 | DEC-M5-014 | December 2026 reconciliation (merged context v1.3; owner decisions 30 Nov / 2 Dec 2026)
```


## E-0202 · RC-18 · add

`11-Audit-and-Reviews/Unresolved-Decisions.md`

**Previous:** (nothing — addition)

**Added:**

```text

## December 2026 decision updates

| ID | Current status |
| --- | --- |
| DEC-M1-001 | PARTLY RESOLVED 2 Dec 2026: PostgreSQL queue with pg-boss; backend NestJS not finalized |
| DEC-M1-007 | RESOLVED 26 Nov 2026 (C-04): per-environment watcher setting, default on (replaces 19 Nov "mandatory") |
| DEC-M1-009 | PARTLY RESOLVED 30 Nov 2026: `main` is default/trigger/release branch |
| DEC-M3-008 | PARTLY RESOLVED 26 Nov 2026 (C-07) |
| DEC-M4-002, DEC-M4-005, DEC-M5-009 (alias DEC-M4-007) | RESOLVED IN PRINCIPLE 27 Nov 2026 (F7) |
| DEC-M4-004, DEC-M4-006 | PARTIALLY RESOLVED 27 Nov 2026 (F7) |
| DEC-M4-009 … DEC-M4-012, DEC-M1-020, DEC-M2-012, DEC-M2-013, DEC-M5-013, DEC-M5-014 | New; see [FINAL-OPEN-DECISIONS](../FINAL-OPEN-DECISIONS.md) |

```


## E-0203 · RC-18/CF-03 · replace

`02-Modules/M1-Pipeline-and-Execution/Open-Decisions.md`, line 9

**Previous:**

```text
| DEC-M1-001 | Backend language/framework; pg-boss versus jobs table — §12 p.22 | PostgreSQL queue confirmed; Node/NestJS or queue library not finalized |
```

**Now:**

```text
| DEC-M1-001 | Backend language/framework; pg-boss versus jobs table — §12 p.22 | PARTLY RESOLVED 2 Dec 2026: PostgreSQL queue with pg-boss (Redis/BullMQ not used); NestJS current, not finalized |
```


## E-0204 · RC-18/RC-11 · replace

`02-Modules/M1-Pipeline-and-Execution/Open-Decisions.md`, line 15

**Previous:**

```text
| DEC-M1-007 | RESOLVED BY PROJECT DECISION (2026-11-19): mandatory asynchronous watcher initialization after every successful Registry registration; M3 owns recovery |
```

**Now:**

```text
| DEC-M1-007 | RESOLVED 26 Nov 2026 (C-04), replacing the 19 Nov mandatory start: per-environment setting "Start a watcher for contracts deployed here" (default on), asynchronous; M3 owns recovery |
```


## E-0205 · RC-18/RC-06 · replace

`02-Modules/M1-Pipeline-and-Execution/Open-Decisions.md`, line 22

**Previous:**

```text
| DEC-M1-009 | GitHub default branch versus literal main | §5.1 p.5 reads default branch; §§4/5.3 pp.4/6 trigger first run on main. Decide non-main repository behavior |
```

**Now:**

```text
| DEC-M1-009 | GitHub default branch versus literal main | PARTLY RESOLVED 30 Nov 2026: project default, trigger and release branch = `main`; repositories whose GitHub default isn't `main` remain OPEN |
```


## E-0206 · RC-18/RC-10 · add

`02-Modules/M1-Pipeline-and-Execution/Open-Decisions.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Added December 2026

| ID | Decision | Status |
| --- | --- | --- |
| DEC-M1-020 | Environment "Who can deploy" field replaced by a read-only Deployment rules summary; deploy permission = project role (PM, Developer) | DECIDED 30 Nov 2026 (Q-17) |

```


## E-0207 · RC-18/RC-06 · replace

`02-Modules/M2-Deployment-and-Registry/Open-Decisions.md`, line 17

**Previous:**

```text
| Clarify target eligibility and review entry for manual non-main runs without inventing approval bypass. | high |
```

**Now:**

```text
| Resolved in principle with DEC-M4-005 (F7-E, 27 Nov 2026): non-release-branch runs can't be approved or deployed. | high |
```


## E-0208 · RC-18 · add

`02-Modules/M2-Deployment-and-Registry/Open-Decisions.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Added December 2026

| ID | Decision / ambiguity | Status |
|---|---|---|
| DEC-M2-012 | Ordinary rules for editing or cancelling a deployment attempt (no approval lifecycle, F7-040) | OPEN |
| DEC-M2-013 | M2 summary of the six M3 watcher states (Lagging vs Paused) | OPEN (C-43) |

```


## E-0209 · RC-18/RC-13 · replace

`02-Modules/M3-Monitoring-Events-and-Alerts/Open-Decisions.md`, line 27

**Previous:**

```text
| Define occurrence identity, grouping window, concurrency behavior and recurring resolved conditions. |
```

**Now:**

```text
| PARTLY RESOLVED 26 Nov 2026 (C-07): Reopen → Open; a new occurrence after resolution creates a new alert; same rule version + canonical event never duplicates. Still define occurrence identity, grouping window and concurrency behavior. |
```


## E-0210 · RC-18/OD-01 · replace

`02-Modules/M5-Platform-and-Access/Open-Decisions.md`, line 12

**Previous:**

```text
| Decide logical archive/tombstone and evidence retention before physical deletion schema. |
```

**Now:**

```text
| Archive decided 2 Dec 2026 (DEC-M5-013, BR-023). Deletion semantics and evidence retention still OPEN. |
```


## E-0211 · RC-18 · add

`02-Modules/M5-Platform-and-Access/Open-Decisions.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Added December 2026

| ID | Decision | Status |
|---|---|---|
| DEC-M5-013 | Archive / restore project behavior (BR-023; FR-M5-090/091) | DECIDED 2 Dec 2026 |
| DEC-M5-014 | Organization ownership, deletion, leaving and member removal (BR-024; FR-M5-092/093) | DECIDED 2 Dec 2026 |

```


## E-0212 · RC-18/RC-07 · replace

`02-Modules/M4-Security-and-Governance/Open-Decisions.md`, line 10

**Previous:**

```text
| Define stable identity and successful-scan comparison rules before implementing history/fix automation. | Yes |
```

**Now:**

```text
| RESOLVED IN PRINCIPLE 27 Nov 2026 (F7-F1); exact fingerprint and schema to verify. | Yes |
```


## E-0213 · RC-18/RC-05 · replace

`02-Modules/M4-Security-and-Governance/Open-Decisions.md`, line 12

**Previous:**

```text
| Document version binding and evaluator truth table without rewriting historical evidence silently. | Yes |
```

**Now:**

```text
| PARTIALLY RESOLVED 27 Nov 2026 (F7-C, FR-M4-049); precedence and timing OPEN. | Yes |
```


## E-0214 · RC-18/RC-06 · replace

`02-Modules/M4-Security-and-Governance/Open-Decisions.md`, line 13

**Previous:**

```text
| Decide approval eligibility for non-main manual runs, especially Sepolia. | Yes |
```

**Now:**

```text
| RESOLVED IN PRINCIPLE 27 Nov 2026 (F7-E): non-release-branch runs can't be approved or deployed; release branch = `main`. | Yes |
```


## E-0215 · RC-18/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Open-Decisions.md`, line 14

**Previous:**

```text
| Finalize aggregate approval semantics, count default and concurrency contract. | Yes |
```

**Now:**

```text
| PARTIALLY RESOLVED 27 Nov 2026 (F7-D): one decision per run in MVP; voting not decided. | Yes |
```


## E-0216 · RC-18/RC-08 · replace

`02-Modules/M4-Security-and-Governance/Open-Decisions.md`, line 15

**Previous:**

```text
| Agree shared contracts with M1/M2/M5 and failure semantics before integration. | Technical/design clarification |
```

**Now:**

```text
| RESOLVED IN PRINCIPLE 27 Nov 2026 (F7-F2); payloads, endpoints, schema and transport OPEN. | Technical/design clarification |
```


## E-0217 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Open-Decisions.md`, line 20

**Previous:**

```text
| GAP-M4-006 | conditional behavior wording conflict | Medium | Project decision: run initiator cannot approve their own run; no self-approval exception is enabled. Figma copy is consistent with the project rule.
```

**Now:**

```text
| GAP-M4-006 | conditional behavior wording conflict | Medium | **Superseded Dec 2026:** self-approval is a per-project option (F7-B; PM-controlled, off by default). Copy saying reviewers can never approve their own runs must become conditional on the option.
```


## E-0218 · RC-01 · replace

`02-Modules/M4-Security-and-Governance/Open-Decisions.md`, line 20

**Previous:**

```text
| No Figma change required for this rule; keep initiator self-approval prohibited in backend and documentation. |
```

**Now:**

```text
| Design sync: make the copy conditional (frames 36, 38, 39). |
```


## E-0219 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Open-Decisions.md`, line 19

**Previous:**

```text
| Replace Security Reviewer with Project Manager/PM; preserve valid configured multi-approval count. |
```

**Now:**

```text
| Replace Security Reviewer with Project Manager/PM; remove the two-approval count (one decision per run in MVP, F7-D). |
```


## E-0220 · RC-18 · add

`02-Modules/M4-Security-and-Governance/Open-Decisions.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Added December 2026

| ID | Type | Severity | Description | Evidence | Recommended resolution | Product decision |
|---|---|---|---|---|---|---|
| DEC-M4-009 | approval decision | High | Self-approval option: per project, PM-only, default off. Storage and audit details OPEN. | F7-B; owner decision 30 Nov 2026 | Define storage/audit. | Decided |
| DEC-M4-010 | approval decision | High | Run-approver list: PM plus listed Developers; only the PM edits it. Audit of changes OPEN. | Owner decision 30 Nov 2026 (Q-18) | Define storage/audit. | Decided |
| DEC-M4-011 | approval decision | High | "Require human approval" (C-44): default on; PM only; Local only; off = automatic system approval; Sepolia always human. State names and rejection effect OPEN. | Owner decision 30 Nov 2026 | Name states; decide rejection effect. | Decided |
| DEC-M4-012 | notification decision | Medium | Notify listed Developers of waiting runs? PROPOSED yes. | CF-06 | Decide recipients. | Yes |

```


## E-0221 · RC-09 · replace

`03-UI-UX/Form-Specifications.md`, line 28

**Previous:**

```text
Hardhat account #0, any passed run, 1 confirmation. Sepolia: generated wallet (balance starts at 0), approved runs only, 2 confirmations
```

**Now:**

```text
Hardhat account #0, approved run required (human, or automatic when the PM has turned off "Require human approval" — Local only; BR-022), 1 confirmation. Sepolia: generated wallet (balance starts at 0), human-approved runs only, 2 confirmations
```


## E-0222 · RC-09 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 120

**Previous:**

```text
Hardhat account #0, any passed run, 1 confirmation. Sepolia: secret RPC, generated wallet, approved runs only, 2 confirmations.
```

**Now:**

```text
Hardhat account #0, approved run required (human, or automatic when the PM has turned off "Require human approval" — Local only; BR-022), 1 confirmation. Sepolia: secret RPC, generated wallet, human-approved runs only, 2 confirmations.
```


## E-0223 · RC-09 · replace

`03-UI-UX/Action-Behavior-Contracts.md`, line 313

**Previous:**

```text
| acceptance | Passed nonrejected Local run selectable without approval; Test only excluded; invalid address blocked |
```

**Now:**

```text
| acceptance | Approved, non-rejected Local run selectable (human or automatic approval); Test only excluded; invalid address blocked |
```


## E-0224 · RC-09 · replace

`03-UI-UX/Table-Specifications.md`, line 916

**Previous:**

```text
| Approval | Run approval and policy separate; Local passed no approval, Sepolia approved |
```

**Now:**

```text
| Approval | Run approval and policy separate; every target needs an Approved run (Local may be auto-approved; Sepolia human-approved) |
```


## E-0225 · RC-09 · replace

`10-Development-Planning/Proposed-GitHub-Issues.md`, line 1013

**Previous:**

```text
- Unapproved Sepolia denied; eligible Local not blocked solely for no approval.
```

**Now:**

```text
- Unapproved runs denied on every target; auto-approved runs deploy to Local only; Sepolia needs a human approval.
```


## E-0226 · RC-09 · csv row substring

`03-UI-UX/Action-Behavior-Contracts.csv`, row key ACT-M1-005

**Previous:**

```text
any passed run
```

**Now:**

```text
approved run required (human, or automatic when the PM has turned off "Require human approval" — Local only; BR-022)
```


## E-0227 · RC-10 · replace

`02-Modules/M1-Pipeline-and-Execution/UI-Specification.md`, line 69

**Previous:**

```text
The Local specimen's “any passed run” copy does not override run-level approval. |
```

**Now:**

```text
The Local specimen's “any passed run” copy does not override run-level approval. Since 30 Nov 2026 (Q-17) the "Who can deploy" field is removed: each environment shows a read-only Deployment rules block — approved run from `main` required (human, or automatic per release policy — Local only), confirmations (1 Local / 2 Sepolia), RPC reachable, deployer balance covers cost (Sepolia warning below 0.02 ETH), "Who can deploy: Project PM and Developers". Frames 16, 16a, 16b still show the old field (design sync). |
```


## E-0228 · RC-10 · replace

`02-Modules/M1-Pipeline-and-Execution/Data-Contracts.md`, line 16

**Previous:**

```text
| Local Hardhat/Sepolia only; RPC secret; exact version/snapshot semantics open |
```

**Now:**

```text
| Local Hardhat/Sepolia only; RPC secret; exact version/snapshot semantics open. `deploy_rule` = target eligibility (network, reachability, funding), never an approval bypass and not a per-environment "who can deploy" choice (DEC-M1-020). Watcher settings `watch_deployed_contracts` (default true) and `watch_manually_added` (default false) — names PROPOSED (C-04) |
```


## E-0229 · RC-10/RC-04 · replace

`02-Modules/M1-Pipeline-and-Execution/Requirements.md`, line 66

**Previous:**

```text
PM approval is a Pipeline Run-level requirement common to both targets; the environment deploy rule is separate policy eligibility.
```

**Now:**

```text
Run approval is a Pipeline Run-level requirement common to both targets (automatic approval allowed for Local only, BR-022); the environment deploy rule is separate target eligibility and is shown as a read-only Deployment rules summary (DEC-M1-020).
```


## E-0230 · RC-10/RC-11 · replace

`02-Modules/M1-Pipeline-and-Execution/Requirements.md`, line 65

**Previous:**

```text
| FR-M1-059 | M1.6.F01 | Environment fields include name, Local Hardhat/Sepolia network, filled chain ID, secret RPC URL, explorer, confirmations and deploy rule.
```

**Now:**

```text
| FR-M1-059 | M1.6.F01 | Environment fields include name, Local Hardhat/Sepolia network, filled chain ID, secret RPC URL, explorer, confirmations, deploy rule and the monitoring options "Start a watcher for contracts deployed here" (default on) and "Also watch contracts added manually" (default off).
```


## E-0231 · RC-10/RC-04 · replace

`02-Modules/M1-Pipeline-and-Execution/Submodules/Environments-and-Wallets/M1.6.F01.md`, line 43

**Previous:**

```text
Every deployment requires the selected Pipeline Run to have PM approval, regardless of Local Hardhat or Sepolia.
```

**Now:**

```text
Every deployment requires the selected Pipeline Run to be Approved, regardless of Local Hardhat or Sepolia (automatic approval allowed for Local only, BR-022). The rule is shown read-only as "Deployment rules"; who may deploy is the project-role permission (PM and Developer), not an environment choice (DEC-M1-020).
```


## E-0232 · RC-10 · replace

`02-Modules/M1-Pipeline-and-Execution/Workflows.md`, line 64

**Previous:**

```text
Local requires 1 confirmation and Sepolia 2; both require the same approved Pipeline Run before deployment.
```

**Now:**

```text
Local requires 1 confirmation and Sepolia 2; both require the same Approved Pipeline Run before deployment (Local may be auto-approved; Sepolia needs a human approval). The environment also stores the watcher options (C-04).
```


## E-0233 · RC-11/RC-12 · replace

`00-System-Overview/End-to-End-Lifecycle.md`, line 9

**Previous:**

```text
After every successful Registry registration, M2 hands the deployment context to M3. M3 starts the mandatory watcher asynchronously and tracks Starting/Active/Failed;
```

**Now:**

```text
After a successful Registry registration, M2 hands the deployment context to M3 when the environment's watcher setting is on (default). M3 starts the watcher asynchronously and reports the six M3 watcher states (Starting, Active, Lagging, Paused, Disconnected, Error); with the setting off, the contract can be monitored later through Add Contract;
```


## E-0234 · RC-11/RC-12 · replace

`02-Modules/M3-Monitoring-Events-and-Alerts/Requirements.md`, line 8

**Previous:**

```text
| FR-M3-002 | A watcher is initialized automatically after every successful deployment is registered in the Contract Registry; initialization is asynchronous and mandatory. | M3.1.F01 | §7.1 pp10 | Every registered deployment emits an idempotent M2→M3 initialization handoff. M3 tracks Starting/Active/Failed;
```

**Now:**

```text
| FR-M3-002 | A watcher starts automatically after a successful deployment is registered in the Contract Registry when the environment's "Start a watcher for contracts deployed here" setting is on (default on; can be turned off; applies to later deployments); start is asynchronous. With it off, the deployment stays in the Registry for manual monitoring (Add Contract). | M3.1.F01 | §7.1 pp10; C-04; F6-001/002 | Every registered deployment in an environment with the setting on emits an idempotent M2→M3 handoff. M3 reports the six watcher states (Starting, Active, Lagging, Paused, Disconnected, Error);
```


## E-0235 · RC-11 · replace

`02-Modules/M2-Deployment-and-Registry/Requirements.md`, line 64

**Previous:**

```text
| FR-M2-058 | M2.4.F01 | Mandatory watcher initialization is handed to M3 asynchronously after successful Registry registration; it is not a prerequisite for M2 deployment confirmation. | §7.1, pp10 | Every successful Registry registration triggers a mandatory asynchronous M2→M3 watcher initialization handoff; M3 owns watcher recovery.
```

**Now:**

```text
| FR-M2-058 | M2.4.F01 | When the environment's watcher setting is on (default), watcher start is handed to M3 asynchronously after successful Registry registration; it is not a prerequisite for M2 deployment confirmation. | §7.1, pp10; C-04 | Every successful Registry registration in an environment with the setting on triggers an asynchronous M2→M3 handoff; with it off, no handoff; M3 owns watcher recovery.
```


## E-0236 · RC-11/RC-04 · replace

`07-Workflows/Pipeline-Lifecycle.md`, line 20

**Previous:**

```text
Every deployment requires run-level PM approval; mandatory M3 watcher initialization follows Registry registration asynchronously; manual non-main run eligibility remains subject to M4 approval workflow.
```

**Now:**

```text
Every deployment requires an Approved run (one decision; automatic for Local only, BR-022); M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on; non-release-branch runs can't be approved or deployed (F7-E).
```


## E-0237 · RC-11 · replace

`04-Architecture/Integration-Architecture.md`, line 15

**Previous:**

```text
| Mandatory asynchronous watcher initialization after Registry registration; manual Add Contract remains available | M2 handoff is required and idempotent;
```

**Now:**

```text
| Asynchronous watcher start after Registry registration when the environment's watcher setting is on (default); manual Add Contract remains available | M2 handoff is idempotent and sent only when the setting is on;
```


## E-0238 · RC-11/RC-12 · replace

`02-Modules/M2-Deployment-and-Registry/Submodules/Contract-Registry/M2.4.F01.md`, line 51

**Previous:**

```text
Every confirmed and registered deployment triggers a mandatory M2→M3 watcher-initialization handoff. Initialization is asynchronous: watcher status begins at Starting and becomes Active or Failed.
```

**Now:**

```text
Every confirmed and registered deployment triggers an M2→M3 watcher handoff when the environment's watcher setting is on (default). Start is asynchronous: watcher status begins at Starting and then follows the six M3 states.
```


## E-0239 · RC-11 · replace

`02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md`, line 5

**Previous:**

```text
Actor: PM/Developer, or mandatory internal M2 handoff after Registry registration.
```

**Now:**

```text
Actor: PM/Developer, or internal M2 handoff after Registry registration when the environment's watcher setting is on (default).
```


## E-0240 · RC-11 · replace

`02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md`, line 5

**Previous:**

```text
or mandatory automatic handoff from M2 after Registry registration.
```

**Now:**

```text
or automatic handoff from M2 after Registry registration when the environment's watcher setting is on.
```


## E-0241 · RC-11 · replace

`02-Modules/M3-Monitoring-Events-and-Alerts/Workflows.md`, line 57

**Previous:**

```text
mandatory watcher initialization follows every Registry registration asynchronously;
```

**Now:**

```text
watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default);
```


## E-0242 · RC-11 · replace

`02-Modules/M3-Monitoring-Events-and-Alerts/Submodules/Watcher-Management/Features.md`, line 33

**Previous:**

```text
Monitoring › + Add Contract for manual configuration, or the mandatory M2 successful-deployment handoff after Registry registration.
```

**Now:**

```text
Monitoring › + Add Contract for manual configuration, or the M2 successful-deployment handoff after Registry registration when the environment's watcher setting is on.
```


## E-0243 · RC-11 · replace

`02-Modules/M5-Platform-and-Access/Submodules/Release-Evidence/README.md`, line 30

**Previous:**

```text
Every deployment requires an approved Pipeline Run regardless of target; mandatory watcher initialization follows Registry registration asynchronously.
```

**Now:**

```text
Every deployment requires an Approved Pipeline Run regardless of target; watcher start follows Registry registration asynchronously when the environment's watcher setting is on.
```


## E-0244 · RC-11 · replace

`06-Interfaces/Proposed-Command-and-Result-Contracts.md`, line 94

**Previous:**

```text
mandatory asynchronous handoff identifies the registered deployment;
```

**Now:**

```text
the asynchronous handoff (sent when the environment's watcher setting is on) identifies the registered deployment;
```


## E-0245 · RC-12 · replace

`02-Modules/M2-Deployment-and-Registry/UI-Specification.md`, line 43

**Previous:**

```text
- Watcher status is separate: `Starting`, `Active`, or `Failed`.
```

**Now:**

```text
- Watcher status is separate: the six M3 states (`Starting`, `Active`, `Lagging`, `Paused`, `Disconnected`, `Error`); "Healthy" only as an aggregate; how M2 summarizes them is OPEN (DEC-M2-013).
```


## E-0246 · CF-03 · replace

`04-Architecture/Technology-Stack.md`, line 12

**Previous:**

```text
| pg-boss | CONDITIONAL: specified when backend is Node.js | M1 shared jobs | Backend/framework not finalized; otherwise jobs table with worker loop |
```

**Now:**

```text
| pg-boss | DECIDED 2 Dec 2026 (owner): PostgreSQL queue with pg-boss; Redis/BullMQ not used | M1 shared jobs (Trishan) | Retries, leases and idempotency keys via pg-boss; current releases need Node 22.12+ and PostgreSQL 13+ (checked 2 Dec 2026) — pin a version; a polling worker may keep a Neon compute awake (Neon vs Compose `postgres` still OPEN, Q-09) |
```


## E-0247 · RC-14 · replace

`04-Architecture/Technology-Stack.md`, line 19

**Previous:**

```text
| React / Vite | Supporting CONTRIBUTING.md names these, but final PDF does not finalize frontend libraries | Frontend across M1–M5 |
```

**Now:**

```text
| React / Vite | Supporting CONTRIBUTING.md names these, but final PDF does not finalize frontend libraries. **Historical:** the current working frontend choice is Next.js (C-08) | Frontend across M1–M5 |
```


## E-0248 · RC-14 · replace

`04-Architecture/Technology-Stack.md`, line 20

**Previous:**

```text
| TypeScript / NestJS / API Node | UNRESOLVED in final baseline; supporting docs recommend some of these | API/worker |
```

**Now:**

```text
| TypeScript / NestJS / API Node | NestJS is the current working backend choice, not finalized (C-08, DEC-M1-001); Node backend implied by the pg-boss decision | API/worker |
```


## E-0249 · RC-14 · add

`04-Architecture/Technology-Stack.md`

**Previous:** (nothing — addition)

**Added:**

```text
| Next.js | Current working frontend choice, not finalized (C-08, 26 Nov 2026) | Frontend across M1–M5 | No SvelteKit anywhere | Merged context §4 (Dec 2026) |
| PostgreSQL hosting | Neon in current use; Neon vs the Compose `postgres` container OPEN (Q-09) | Platform | Choose before the hosted instance | Merged context §3–4 (Dec 2026) |
| Toolchain scope | Hardhat only for now (C-21); Foundry not in scope | M1 | — | Merged context §4 (Dec 2026) |
```


## E-0250 · RC-14 · replace

`03-UI-UX/UI-Architecture.md`, line 3

**Previous:**

```text
Organize the React/frontend proposal by product capabilities and shared shell;
```

**Now:**

```text
Organize the frontend (Next.js, current working choice, not finalized) by product capabilities and shared shell;
```


## E-0251 · RC-15 · replace

`10-Development-Planning/Module-Ownership.md`, line 7

**Previous:**

```text
| Member1/M1 |
```

**Now:**

```text
| M1 — Trishan (team lead; leads system-level architecture) |
```


## E-0252 · RC-15 · replace

`10-Development-Planning/Module-Ownership.md`, line 10

**Previous:**

```text
| Member4/M4 |
```

**Now:**

```text
| M4 — Kaveesha (design lead) |
```


## E-0253 · RC-15/RC-14 · add

`10-Development-Planning/Module-Ownership.md`

**Previous:** (nothing — addition)

**Added:**

```text

**December 2026:** module names follow C-27 (M1 Pipeline & Execution, M2 Deployment & Registry, M3 Monitoring & Alerts, M4 Security & Governance, M5 Platform & Access). M2, M3 and M5 owners are recorded as Member 2/3/5 (no full names recorded, Q-04). Development has not started (C-09, 26 Nov 2026). The shared job queue (PostgreSQL with pg-boss, decided 2 Dec 2026) is M1's.
```


## E-0254 · RC-01/RC-03/RC-04 · replace

`08-Diagrams/State-Machines/D-STATE-002.mmd`, line 2

**Previous:**

```text
 state "Pending" as Pending
 state "Approved" as Approved
 state "Rejected" as Rejected
 Pending --> Approved: sufficient authorized counted approvals
 Pending --> Rejected: authorized rejection with required reason
 note right of Pending
 PM role; run initiator cannot self-approve; a different authorized PM must approve.
 Distinct counting and concurrency need detailed contract.
 Not needed is target-dependent and remains unresolved.
 end note
```

**Now:**

```text
 state "Pending Approval" as Pending
 state "Approved" as Approved
 state "Rejected" as Rejected
 state "Approved automatically (Local only)" as Auto
 Pending --> Approved: one authorized decision (PM or listed Developer)
 Pending --> Rejected: authorized rejection with required reason
 Auto --> Approved: later human approval makes the run Sepolia-eligible (no new run)
 note right of Pending
 One decision per run in MVP (F7-D); no quorum.
 Initiator may approve only when the project self-approval option is on (PM-controlled, off by default).
 Runs from non-release branches never enter this state (F7-E).
 end note
 note right of Auto
 Entered instead of Pending when the PM has turned off Require human approval (Local Hardhat only, C-44).
 System actor; audited with the policy version. Exact state names and the effect of a rejection are OPEN (DEC-M4-011).
 end note
```


## E-0255 · RC-01/RC-03/RC-04 · replace

`08-Diagrams/State-Machines/D-STATE-002.md`, line 13

**Previous:**

```text
 state "Pending" as Pending
 state "Approved" as Approved
 state "Rejected" as Rejected
 Pending --> Approved: sufficient authorized counted approvals
 Pending --> Rejected: authorized rejection with required reason
 note right of Pending
 PM role; run initiator cannot self-approve; a different authorized PM must approve.
 Distinct counting and concurrency need detailed contract.
 Not needed is target-dependent and remains unresolved.
 end note
```

**Now:**

```text
 state "Pending Approval" as Pending
 state "Approved" as Approved
 state "Rejected" as Rejected
 state "Approved automatically (Local only)" as Auto
 Pending --> Approved: one authorized decision (PM or listed Developer)
 Pending --> Rejected: authorized rejection with required reason
 Auto --> Approved: later human approval makes the run Sepolia-eligible (no new run)
 note right of Pending
 One decision per run in MVP (F7-D); no quorum.
 Initiator may approve only when the project self-approval option is on (PM-controlled, off by default).
 Runs from non-release branches never enter this state (F7-E).
 end note
 note right of Auto
 Entered instead of Pending when the PM has turned off Require human approval (Local Hardhat only, C-44).
 System actor; audited with the policy version. Exact state names and the effect of a rejection are OPEN (DEC-M4-011).
 end note
```


## E-0256 · RC-01/RC-03/RC-04 · replace

`08-Diagrams/State-Machines/D-STATE-002.md`, line 7

**Previous:**

```text
Logical aggregate behavior is DERIVED from required decisions/count. No Approved-to-Rejected concurrency transition or automatic revocation is invented.
```

**Now:**

```text
One decision per run in MVP (F7-D); automatic Local-only approval per C-44 (DEC-M4-011). No Approved-to-Rejected concurrency transition or automatic revocation is invented. The 21 Nov version of this diagram is kept in `13-Reconciliation-2026-12/Superseded-Diagrams/`.
```


## E-0257 · RC-01/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Diagrams/DIAG-M4-001-Governance-Sequence.mmd`, line 7

**Previous:**

```text
    participant PM as Project PM
```

**Now:**

```text
    participant PM as Approver (PM or listed Developer)
```


## E-0258 · RC-01/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Diagrams/DIAG-M4-001-Governance-Sequence.mmd`, line 20

**Previous:**

```text
        M4->>M4: Check PM / self-approval and approval count
```

**Now:**

```text
        M4->>M4: Check approver, self-approval option and single decision
```


## E-0259 · RC-04 · replace

`02-Modules/M4-Security-and-Governance/Diagrams/DIAG-M4-001-Governance-Sequence.mmd`, line 17

**Previous:**

```text
    else Allowed or Review required
        M4->>M5: Waiting-for-approval event
```

**Now:**

```text
    else Allowed or Review required and human approval turned off (Local only)
        M4->>M4: Set Approved automatically (system actor) — Local Hardhat only
        M4->>M5: Audit automatic approval with policy version
    else Allowed or Review required
        M4->>M5: Waiting-for-approval event
```


## E-0260 · RC-03/RC-04 · replace

`02-Modules/M4-Security-and-Governance/Diagrams/DIAG-M4-002-Policy-and-Approval.mmd`, line 9

**Previous:**

```text
    Q --> R{"Authorized PM decision"}
    R -->|Reject with reason| X["Rejected; new run required"]
    R -->|Approve| C["Count approvals without duplicates"]
    C --> A["Approved when configured requirement met"]
    A --> M["M2 target-specific pre-sign checks"]
```

**Now:**

```text
    P -->|Allowed, human approval off| AU["Approved automatically — Local Hardhat only"]
    AU -->|Awaiting human approval for Sepolia| Q
    Q --> R{"One decision: PM or listed Developer"}
    R -->|Reject with reason| X["Rejected; new run required"]
    R -->|Approve| A["Approved (duplicates ignored)"]
    A --> M["M2 target-specific pre-sign checks"]
    AU --> M
```


## E-0261 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M4-028, column statement

**Previous:**

```text
Support several approvals when configured by project.
```

**Now:**

```text
In MVP each run receives exactly one decisive approval or rejection; no quorum; required_approvals means one decision.
```


## E-0262 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-028, column expected_behavior

**Previous:**

```text
Support several approvals when configured by project.
```

**Now:**

```text
In MVP each run receives exactly one decisive approval or rejection; no quorum; required_approvals means one decision.
```


## E-0263 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-028, column acceptance_criteria

**Previous:**

```text
A project can require more than one approval.
```

**Now:**

```text
One authorized decision makes the run Approved or Rejected; voting not decided (DEC-M4-006).
```


## E-0264 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M4-030, column statement

**Previous:**

```text
The run initiator cannot approve their own Pipeline Run; a different authorized PM must approve.
```

**Now:**

```text
When the project's self-approval option is off, the run initiator cannot approve their own run; another authorized approver (PM or listed Developer) must decide.
```


## E-0265 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-030, column expected_behavior

**Previous:**

```text
The run initiator cannot approve their own run; a different authorized PM must approve.
```

**Now:**

```text
When the project's self-approval option is off, the run initiator cannot approve their own run; another authorized approver (PM or listed Developer) must decide.
```


## E-0266 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-030, column acceptance_criteria

**Previous:**

```text
Initiating PM is always denied; a different authorized PM may approve.
```

**Now:**

```text
Option off: initiator denied, another approver succeeds. Option on: authorized initiator succeeds and the audit entry is marked as a self-approval.
```


## E-0267 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M4-031, column statement

**Previous:**

```text
Self-approval is prohibited; no project setting can enable it.
```

**Now:**

```text
Self-approval is a per-project option, toggled only by the project PM, off by default.
```


## E-0268 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-031, column expected_behavior

**Previous:**

```text
Self-approval is prohibited; no project setting can enable it.
```

**Now:**

```text
Self-approval is a per-project option, toggled only by the project PM, off by default.
```


## E-0269 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-031, column acceptance_criteria

**Previous:**

```text
No self-approval setting is exposed or persisted as a user-configurable option.
```

**Now:**

```text
New project defaults to off; Developer, Org Owner and Org Admin toggle attempts are denied and audited.
```


## E-0270 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M4-032, column statement

**Previous:**

```text
Record run approval actor, run, decision and timestamp; deny initiator self-approval.
```

**Now:**

```text
Record run approval actor, target run, decision, timestamp and whether it was a self-approval in the shared audit trail.
```


## E-0271 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-032, column expected_behavior

**Previous:**

```text
Record the approval actor/run/decision/time; deny self-approval attempts.
```

**Now:**

```text
Record run approval actor, target run, decision, timestamp and whether it was a self-approval in the shared audit trail.
```


## E-0272 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-032, column acceptance_criteria

**Previous:**

```text
No self-approval is permitted; record approval decisions and denied self-approval attempts.
```

**Now:**

```text
Self-approvals are marked; denied attempts are authorization events.
```


## E-0273 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M4-033, column statement

**Previous:**

```text
Approve/reject is PM-only and every permission is enforced on backend.
```

**Now:**

```text
Approve/reject is limited to the project PM and Developers on the run-approver list; only the PM edits the list; backend enforced.
```


## E-0274 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-033, column expected_behavior

**Previous:**

```text
Approve/reject is PM-only and every permission is enforced on backend.
```

**Now:**

```text
Approve/reject is limited to the project PM and Developers on the run-approver list; only the PM edits the list; backend enforced.
```


## E-0275 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-033, column acceptance_criteria

**Previous:**

```text
Org-only or Developer decision request denied.
```

**Now:**

```text
Unlisted Developer and org-only actors denied; listed Developer can approve and reject; Developer editing the list denied.
```


## E-0276 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M4-034, column statement

**Previous:**

```text
Write policy changed, approved/rejected, and finding acknowledged through shared audit; self-approval is prohibited.
```

**Now:**

```text
Write policy changed, run approved/rejected, self-approval used, self-approval setting changed, run-approver list changed and finding acknowledged through shared audit.
```


## E-0277 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-034, column expected_behavior

**Previous:**

```text
Write policy changed, approved/rejected, and finding acknowledged through shared audit; self-approval is prohibited.
```

**Now:**

```text
Write policy changed, run approved/rejected, self-approval used, self-approval setting changed, run-approver list changed and finding acknowledged through shared audit.
```


## E-0278 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-034, column acceptance_criteria

**Previous:**

```text
Each required event invokes M5 audit service.
```

**Now:**

```text
Each listed event invokes the M5 audit service.
```


## E-0279 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M4-047, column statement

**Previous:**

```text
Permissions are fixed; custom or per-person permissions are not supported.
```

**Now:**

```text
Permissions are fixed; no custom or per-person permissions, except the PM-managed run-approver list.
```


## E-0280 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-047, column expected_behavior

**Previous:**

```text
Permissions are fixed; custom or per-person permissions are not supported.
```

**Now:**

```text
Permissions are fixed; no custom or per-person permissions, except the PM-managed run-approver list.
```


## E-0281 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M4-047, column acceptance_criteria

**Previous:**

```text
Policy/approval access uses approved role model only.
```

**Now:**

```text
Policy/approval access uses the role model plus the run-approver list only.
```


## E-0282 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M5-010, column statement

**Previous:**

```text
Manage project settings and governance controls: Project settings include General, Integrations and Danger zone; no custom per-person permissions
```

**Now:**

```text
Manage project settings and governance controls: General, Integrations, Governance and Danger zone (Archive and Delete); no per-person permissions except the run-approver list.
```


## E-0283 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M5-010, column expected_behavior

**Previous:**

```text
Manage project settings and governance controls: Project settings include General, Integrations and Danger zone; no custom per-person permissions
```

**Now:**

```text
Manage project settings and governance controls: General, Integrations, Governance and Danger zone (Archive and Delete); no per-person permissions except the run-approver list.
```


## E-0284 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M5-010, column acceptance_criteria

**Previous:**

```text
Self-approval is prohibited; no override setting exists.
```

**Now:**

```text
Governance settings saved by the PM only and audited.
```


## E-0285 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M5-047, column statement

**Previous:**

```text
Expose required-approval count settings only; do not expose a self-approval override.
```

**Now:**

```text
Expose the run-approver list and the self-approval option (off by default) to the PM.
```


## E-0286 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M5-047, column expected_behavior

**Previous:**

```text
Expose required-approvals setting only; no self-approval override.
```

**Now:**

```text
Expose the run-approver list and the self-approval option (off by default) to the PM.
```


## E-0287 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M5-047, column acceptance_criteria

**Previous:**

```text
Expose required-approvals setting only; no self-approval override.
```

**Now:**

```text
Only the PM can change them.
```


## E-0288 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M5-048, column statement

**Previous:**

```text
Enforce that the run initiator cannot approve their own run; no setting can enable self-approval.
```

**Now:**

```text
Provide the per-project self-approval option to M4; with it off, the run initiator cannot approve their own run.
```


## E-0289 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M5-048, column expected_behavior

**Previous:**

```text
Enforce initiator separation; no setting can enable self-approval.
```

**Now:**

```text
Provide the per-project self-approval option to M4; with it off, the run initiator cannot approve their own run.
```


## E-0290 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M5-048, column acceptance_criteria

**Previous:**

```text
Enforce initiator separation; no setting can enable self-approval.
```

**Now:**

```text
Option off: initiator denied; on: allowed and audited.
```


## E-0291 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M5-053, column statement

**Previous:**

```text
Do not provide custom or per-person permissions.
```

**Now:**

```text
Fixed roles; no custom roles or per-person grants except the PM-managed run-approver list.
```


## E-0292 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M5-053, column expected_behavior

**Previous:**

```text
Do not provide custom or per-person permissions.
```

**Now:**

```text
Fixed roles; no custom roles or per-person grants except the PM-managed run-approver list.
```


## E-0293 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M5-053, column acceptance_criteria

**Previous:**

```text
Do not provide custom or per-person permissions.
```

**Now:**

```text
Only the run-approver list grants an individual Developer approval rights.
```


## E-0294 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M3-002, column statement

**Previous:**

```text
A watcher can be created automatically after successful deployment when Start a watcher is enabled.
```

**Now:**

```text
A watcher starts automatically after Registry registration when the environment's watcher setting is on (default on; can be turned off).
```


## E-0295 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M3-002, column expected_behavior

**Previous:**

```text
M3 initializes a watcher asynchronously after every successful Registry registration.
```

**Now:**

```text
A watcher starts automatically after Registry registration when the environment's watcher setting is on (default on; can be turned off).
```


## E-0296 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M3-002, column acceptance_criteria

**Previous:**

```text
Every registered deployment triggers watcher initialization; M3 tracks Starting/Active/Failed and owns recovery.
```

**Now:**

```text
Setting on: asynchronous handoff and Starting state; setting off: no watcher, contract available for Add Contract. M3 reports the six watcher states.
```


## E-0297 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M2-058, column statement

**Previous:**

```text
Automatic watcher creation occurs after successful deployment when Start a watcher is enabled.
```

**Now:**

```text
When the environment's watcher setting is on, watcher start is handed to M3 asynchronously after Registry registration; not a prerequisite for M2 confirmation.
```


## E-0298 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M2-058, column expected_behavior

**Previous:**

```text
Mandatory asynchronous watcher initialization occurs after successful Registry registration.
```

**Now:**

```text
When the environment's watcher setting is on, watcher start is handed to M3 asynchronously after Registry registration; not a prerequisite for M2 confirmation.
```


## E-0299 · RC-01/RC-02/RC-03/RC-11/CF-02 · csv cell

`09-Verification/Coverage-Matrix.csv`, requirement_id=FR-M2-058, column acceptance_criteria

**Previous:**

```text
Every successful Registry registration sends an idempotent M2→M3 initialization handoff.
```

**Now:**

```text
Handoff only when the setting is on; M2 completes at Registered.
```


## E-0300 · RC-11 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M3-002, column ambiguity

**Previous:**

```text
Initial block/start-range policy.; Duplicate watcher policy for the same Registry contract/network.; Exact M2→M3 handoff payload and idempotency key.; Environment option default remains open.
```

**Now:**

```text
Initial block/start-range policy.; Duplicate watcher policy for the same Registry contract/network.; Exact M2→M3 handoff payload and idempotency key.; Environment option default decided 26 Nov 2026 (on, C-04).
```


## E-0301 · CF-06 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M4-041, column ambiguity

**Previous:**

```text
(none)
```

**Now:**

```text
PROPOSED (not decided): also notify Developers on the run-approver list (DEC-M4-012).
```


## E-0302 · RC-01 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M4-030, column ambiguity

**Previous:**

```text
Project decision supersedes the source self-approval exception.
```

**Now:**

```text
Dec 2026: the per-project self-approval option (F7-B; PM-controlled, default off) replaces the earlier project-level ban; this matches the source exception.
```


## E-0303 · RC-01 · csv cell

`01-Requirements/Traceability-Matrix.csv`, requirement_id=FR-M4-031, column ambiguity

**Previous:**

```text
Project decision supersedes the source default-off configurable exception.
```

**Now:**

```text
Dec 2026: the per-project self-approval option (F7-B; PM-controlled, default off) replaces the earlier project-level ban; this matches the source exception.
```


## E-0304 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`01-Requirements/Traceability-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
FR-M4-048 | "Require human approval" (default on; PM only; Local Hardhat only): when off, eligible runs are Approved automatically (system actor, audited); Sepolia always needs a human approval, which can be added later to the same run. | M4 | M4.3 | M4.3.F01 | [] | Dec 2026 decision | DECIDED (owner decision 30 Nov / 2 Dec 2026) | ["6290:41435", "6800:22578"] | Finalized page frames (observed 1 Dec 2026); behavior not verified | — | [] | [] | TEST-FR-M4-048 | State names and rejection effect OPEN (DEC-M4-011). | Added in December 2026 reconciliation; interfaces not yet mapped
```


## E-0305 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`09-Verification/Coverage-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
TEST-FR-M4-048 | FR-M4-048 | M4.3.F01 | "Require human approval" (default on; PM only; Local Hardhat only): when off, eligible runs are Approved automatically (system actor, audited); Sepolia always needs a human approval, which can be added later to the same run. | Toggle off: Local deploy allowed, Sepolia refused until a human approves; non-PM toggle denied. | Acceptance; integration for cross-module effects (PROPOSED test allocation) | Specified test; not executed against implementation
```


## E-0306 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`01-Requirements/Traceability-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
FR-M4-049 | Policy save asks whether to reevaluate runs waiting for approval; approved runs excluded (F7-C). | M4 | M4.3 | M4.3.F01 | [] | Dec 2026 decision | DECIDED (owner decision 30 Nov / 2 Dec 2026) | ["6290:41435"] | Finalized page frames (observed 1 Dec 2026); behavior not verified | — | [] | [] | TEST-FR-M4-049 | Precedence and concurrent-save timing OPEN (DEC-M4-004). | Added in December 2026 reconciliation; interfaces not yet mapped
```


## E-0307 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`09-Verification/Coverage-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
TEST-FR-M4-049 | FR-M4-049 | M4.3.F01 | Policy save asks whether to reevaluate runs waiting for approval; approved runs excluded (F7-C). | Yes/No paths behave as stated; approved runs unchanged. | Acceptance; integration for cross-module effects (PROPOSED test allocation) | Specified test; not executed against implementation
```


## E-0308 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`01-Requirements/Traceability-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
FR-M5-089 | Project Settings › Governance holds the run-approver list and the self-approval option; PM only; audited. | M5 | M5.4 | M5.4.F02 | [] | Dec 2026 decision | DECIDED (owner decision 30 Nov / 2 Dec 2026) | ["6800:22578", "6800:22935", "6800:23199"] | Finalized page frames (observed 1 Dec 2026); behavior not verified | — | [] | [] | TEST-FR-M5-089 | Audit details OPEN (DEC-M4-009/010). | Added in December 2026 reconciliation; interfaces not yet mapped
```


## E-0309 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`09-Verification/Coverage-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
TEST-FR-M5-089 | FR-M5-089 | M5.4.F02 | Project Settings › Governance holds the run-approver list and the self-approval option; PM only; audited. | Only the PM can save; each change audited. | Acceptance; integration for cross-module effects (PROPOSED test allocation) | Specified test; not executed against implementation
```


## E-0310 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`01-Requirements/Traceability-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
FR-M5-090 | Archive a project (PM, Org Owner, Org Admin): read-only; watchers paused; alert rules stopped; queued/running runs cancelled; no deployments; refused while a deployment is Pending or Unknown; history kept; audited. | M5 | M5.4 | M5.4.F03 | [] | Dec 2026 decision | DECIDED (owner decision 30 Nov / 2 Dec 2026) | ["6801:23021", "6290:43716"] | Finalized page frames (observed 1 Dec 2026); behavior not verified | — | [] | [] | TEST-FR-M5-090 | Archived-state storage OPEN (DEC-M5-013). | Added in December 2026 reconciliation; interfaces not yet mapped
```


## E-0311 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`09-Verification/Coverage-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
TEST-FR-M5-090 | FR-M5-090 | M5.4.F03 | Archive a project (PM, Org Owner, Org Admin): read-only; watchers paused; alert rules stopped; queued/running runs cancelled; no deployments; refused while a deployment is Pending or Unknown; history kept; audited. | Archive refused with a Pending/Unknown deployment; after archive no runs, alerts or deployments start; records stay viewable. | Acceptance; integration for cross-module effects (PROPOSED test allocation) | Specified test; not executed against implementation
```


## E-0312 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`01-Requirements/Traceability-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
FR-M5-091 | Restore an archived project: watchers resume from checkpoints, alert rules re-enabled; audited. | M5 | M5.4 | M5.4.F03 | [] | Dec 2026 decision | DECIDED (owner decision 30 Nov / 2 Dec 2026) | [] | Finalized page frames (observed 1 Dec 2026); behavior not verified | — | [] | [] | TEST-FR-M5-091 |  | Added in December 2026 reconciliation; interfaces not yet mapped
```


## E-0313 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`09-Verification/Coverage-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
TEST-FR-M5-091 | FR-M5-091 | M5.4.F03 | Restore an archived project: watchers resume from checkpoints, alert rules re-enabled; audited. | Restored watchers catch up from their checkpoints without duplicate events. | Acceptance; integration for cross-module effects (PROPOSED test allocation) | Specified test; not executed against implementation
```


## E-0314 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`01-Requirements/Traceability-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
FR-M5-092 | One Owner per organization; only the Owner transfers ownership (previous Owner becomes Admin) or deletes the organization (typed confirmation); the Owner can't leave before transferring. | M5 | M5.3 | M5.3.F03 | [] | Dec 2026 decision | DECIDED (owner decision 30 Nov / 2 Dec 2026) | ["6801:23059", "6801:23097", "6801:23078"] | Finalized page frames (observed 1 Dec 2026); behavior not verified | — | [] | [] | TEST-FR-M5-092 | Deletion cascade details OPEN (DEC-M5-014). | Added in December 2026 reconciliation; interfaces not yet mapped
```


## E-0315 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`09-Verification/Coverage-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
TEST-FR-M5-092 | FR-M5-092 | M5.3.F03 | One Owner per organization; only the Owner transfers ownership (previous Owner becomes Admin) or deletes the organization (typed confirmation); the Owner can't leave before transferring. | Non-Owner delete/transfer denied; Owner leave denied until transfer. | Acceptance; integration for cross-module effects (PROPOSED test allocation) | Specified test; not executed against implementation
```


## E-0316 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`01-Requirements/Traceability-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
FR-M5-093 | Owner/Admin remove members; Admin can't remove the Owner; the only PM of a project can't be removed until another PM is assigned; removed members' records kept. | M5 | M5.5 | M5.5.F03 | [] | Dec 2026 decision | DECIDED (owner decision 30 Nov / 2 Dec 2026) | ["6801:23040"] | Finalized page frames (observed 1 Dec 2026); behavior not verified | — | [] | [] | TEST-FR-M5-093 |  | Added in December 2026 reconciliation; interfaces not yet mapped
```


## E-0317 · RC-04/RC-05/RC-02/OD-01/OD-02 · csv row added

`09-Verification/Coverage-Matrix.csv`

**Previous:** (nothing — addition)

**Added:**

```text
TEST-FR-M5-093 | FR-M5-093 | M5.5.F03 | Owner/Admin remove members; Admin can't remove the Owner; the only PM of a project can't be removed until another PM is assigned; removed members' records kept. | Admin removing Owner denied; removing a sole PM denied; past records retained. | Acceptance; integration for cross-module effects (PROPOSED test allocation) | Specified test; not executed against implementation
```


## E-0318 · RC-16 · new file

`03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv`

**Previous:** (nothing — addition)

**Added:**

```text
(new file, 15687 chars)
```


## E-0319 · RC-16 · add

`README.md`

**Previous:** (nothing — addition)

**Added:**

```text


> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).

```


## E-0320 · RC-16 · add

`SOURCE-REGISTER.md`

**Previous:** (nothing — addition)

**Added:**

```text


> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).

```


## E-0321 · RC-16 · add

`03-UI-UX/UI-Architecture.md`

**Previous:** (nothing — addition)

**Added:**

```text


> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).

```


## E-0322 · RC-16 · add

`02-Modules/M1-Pipeline-and-Execution/UI-Specification.md`

**Previous:** (nothing — addition)

**Added:**

```text


> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](../../03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).

```


## E-0323 · RC-16 · add

`02-Modules/M2-Deployment-and-Registry/UI-Specification.md`

**Previous:** (nothing — addition)

**Added:**

```text


> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](../../03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).

```


## E-0324 · RC-16 · add

`02-Modules/M3-Monitoring-Events-and-Alerts/UI-Specification.md`

**Previous:** (nothing — addition)

**Added:**

```text


> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](../../03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).

```


## E-0325 · RC-16 · add

`02-Modules/M4-Security-and-Governance/UI-Specification.md`

**Previous:** (nothing — addition)

**Added:**

```text


> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](../../03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).

```


## E-0326 · RC-16 · add

`02-Modules/M5-Platform-and-Access/UI-Specification.md`

**Previous:** (nothing — addition)

**Added:**

```text


> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](../../03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).

```


## E-0327 · RC-16/OD-01/OD-02 · add

`02-Modules/M5-Platform-and-Access/UI-Specification.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Finalized-page frames added after 26 Nov 2026 (DESIGN, observed 1 Dec 2026)

| Frame | Node | What it shows | Status against written decisions |
| --- | --- | --- | --- |
| 05 · M5 · projectSettings / governance | `6800:22578` | Governance tab: run-approver list (Project Managers always on; per-Developer toggles), "Allow self-approval" (off by default), "Require two approvals", "Deployment approval" section (Local typed confirmation; Sepolia per-request Deployment Approval; "Allow deployment self-approval"); note that PMs **and Developers with approval access** can change these settings | Run-approver list and self-approval option **match** (DEC-M4-009/010). "Require two approvals", the Deployment approval section and the access note **conflict** with F7-A/F7-D and the 30 Nov decision that only the PM changes these settings — design sync (CF-01 option A). |
| 05 · governance · saved / no developers | `6800:22935`, `6800:23199` | Saved state; empty approver list state | Same as above. |
| Dialog · Archive project | `6801:23021` | Archive confirmation: read-only, runs/deployments stopped, records kept | **Matches** BR-023 / FR-M5-090 (decided 2 Dec 2026). |
| 05 · projectSettings / danger zone | `6290:43716` | Archive project… and Delete project… | Archive decided; delete semantics still OPEN (DEC-M5-003). |
| Dialog · Transfer ownership | `6801:23059` | "An organization has one Owner at a time"; previous Owner stays as Admin | **Matches** BR-024 / FR-M5-092. |
| Dialog · Delete organization | `6801:23097` | Only the Owner; typed confirmation; removes projects, members and GitHub connection | **Matches** BR-024 / FR-M5-092. |
| Dialog · Leave organization | `6801:23078` | Leaving loses access; past records kept; Owner/Admin can re-invite | **Matches** FR-M5-093 (Owner must transfer first). |
| Dialog · Remove member | `6801:23040` | Member loses access; past runs/approvals/audit kept; can be re-invited | **Matches** FR-M5-093 (sole-PM guard not shown in design). |

```


## E-0328 · RC-16/CF-01 · add

`02-Modules/M4-Security-and-Governance/UI-Specification.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Finalized-page review (observed 1 Dec 2026)

| Frame | Node | Observation | Status |
| --- | --- | --- | --- |
| 39 · M4 · review · own run (self-approval on) | `6801:23125` | Self-approval copy ("Self-approval is on in this project, so you can approve it… marked as a self-approval in the audit trail") **matches** F7-B. "Each deployment request still needs its own Deployment Approval for Sepolia" and "Required approvals: 1 of 2" **conflict** with F7-A/F7-D. | Design sync (CF-01) |
| 39 · M4 · review | `6290:41579` | Same Deployment Approval sentence and "1 of 2 reviews" | Design sync |
| 36 · M4 · policy | `6290:41435` | "Require human approval — … Local Hardhat accepts passed runs"; "Require multiple approvals" | Update copy per C-44 (Local only, Sepolia always human); remove multiple approvals; add the reevaluation prompt (FR-M4-049) |
| 38 · M4 · approvals | — | Self-approval copy conditional on the option | Matches |

```


## E-0329 · RC-17 · replace

`FIGMA-CHANGES-REQUIRED.md`, line 45

**Previous:**

```text
| F9 | Low | No Figma edit requested | Leave screen 18's “1 of 2” and “—” unchanged.
```

**Now:**

```text
| F9 | Low | Superseded Dec 2026 | Was: leave screen 18's “1 of 2” and “—” unchanged. Now: “1 of 2” is a design-sync item (one decision per run, F7-024).
```


## E-0330 · RC-17 · replace

`FIGMA-CHANGES-REQUIRED.md`, line 14

**Previous:**

```text
| GAP-M5-002 / P1 | 5266:41488; 5266:41516 | Invite-step text says run initiators cannot approve their own runs; this matches the agreed project rule. | No Figma change required; retain initiator separation and audit the actual approval decision.
```

**Now:**

```text
| GAP-M5-002 / P1 | 5266:41488; 5266:41516 | Invite-step text says run initiators cannot approve their own runs. **Superseded Dec 2026:** self-approval is a per-project option (F7-B). | Keep the copy conditional on the project's self-approval option (Finalized frame 12 already does).
```


## E-0331 · RC-17 · add

`FIGMA-CHANGES-REQUIRED.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Design synchronization items — December 2026

Read-only list from the December 2026 reconciliation (Finalized page `6290:39578`, observed 1 Dec 2026). These are design-sync items, not new decisions; no Figma edits were made. CF-01 was decided as option A: the written decisions win.

| ID | Frames | Change | Basis |
| --- | --- | --- | --- |
| DS-01 | 05 · governance (`6800:22578`, `6800:22935`, `6800:23199`) | Remove "Require two approvals", the "Deployment approval" section and "Allow deployment self-approval"; change the access note to "Only the Project Manager can change these settings". Keep the run-approver list and "Allow self-approval". | F7-A, F7-D, C-42 rejected; owner decisions 30 Nov 2026 |
| DS-02 | 39 (`6290:41579`), 39 · own run (`6801:23125`), 36b | Remove "Each deployment request still needs its own Deployment Approval for Sepolia" and "1 of 2 / 2 of 2". | F7-A, F7-D |
| DS-03 | 36 · policy (`6290:41435`) | "Require human approval": Local Hardhat only, PM only, Sepolia always needs a human approval; remove "Require multiple approvals"; add the save-time reevaluation prompt. | C-44, Q-16, F7-C |
| DS-04 | 16, 16b, 16c | Local "Any passed run · No approval needed" → approved run required (automatic when human approval is off). | F7-A, C-44 |
| DS-05 | 16a, 16b | Remove the "Who can deploy *" field; show the read-only Deployment rules block. | Q-17, DEC-M1-020 |
| DS-06 | 51 · deployReview | "2 of 2 reviews recorded" → "Run approved". | F7-D |
| DS-07 | 15 · dashboard | "1 of 2 PM approvals" / "1 / 2 approvals"; "Latest validated candidate" rename (C-37); watcher states instead of Healthy/Degraded per contract (C-33). | F7-D, C-33, C-37 |
| DS-08 | 59, 61 | Watcher states instead of per-contract Healthy/Degraded. | C-33 |
| DS-09 | 09, 12, 31, 36b | Replace Security Reviewer / Operations User with PM/Developer; remove "workspace" on 13. | C-10, C-36 |
| DS-10 | 46, 77 | Remove the artifact "Validation ✓ Verified" column; reword "Verified". | C-14 |
| DS-11 | 05 integrations / danger zone | Default branch read-only; events "Push" only; remove "Automated dependency updates". | C-35 |
| DS-12 | Dialog · Remove member | Show the guard for removing the only PM of a project. | FR-M5-093 |
| DS-13 | Housekeeping | Two frames named "36 · M4 · policy"; 38 heading "Release Policies"; leftover test/archive/backup frames. | G-15 |

```


## E-0332 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 25

**Previous:**

```text
| M1.6.F01 | Configure allowed deployment environments | PARTIALLY DEFINED | 
```

**Now:**

```text
| M1.6.F01 | Configure allowed deployment environments | PARTIALLY DEFINED | **Dec 2026:** Watcher options decided (C-04: start watcher default on; watch manual additions default off); "Who can deploy" replaced by read-only Deployment rules (DEC-M1-020). Original notes: 
```


## E-0333 · RC-20 · csv cell (prefix added)

`09-Verification/Final-Feature-Readiness.csv`, feature_id=M1.6.F01, column remaining_blockers

**Previous:**

```text
["Owner/Admin/PM scope interpretation; editable confirmation policy versus fixed network baseline.", "Connection-status enum/test requirements and chain-ID trust check."]
```

**Now:**

```text
Dec 2026: Watcher options decided (C-04: start watcher default on; watch manual additions default off); "Who can deploy" replaced by read-only Deployment rules (DEC-M1-020). | ["Owner/Admin/PM scope interpretation; editable confirmation policy versus fixed network baseline.", "Connection-status enum/test requirements and chain-ID trust check."]
```


## E-0334 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 30

**Previous:**

```text
| M2.1.F01 | Select an eligible run and deployable artifact | PARTIALLY DEFINED | 
```

**Now:**

```text
| M2.1.F01 | Select an eligible run and deployable artifact | PARTIALLY DEFINED | **Dec 2026:** Non-main runs never eligible (F7-E); auto-approved runs eligible for Local only (C-44). Original notes: 
```


## E-0335 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 38

**Previous:**

```text
| M3.1.F01 | Create a watcher for a Registry contract | PARTIALLY DEFINED | 
```

**Now:**

```text
| M3.1.F01 | Create a watcher for a Registry contract | PARTIALLY DEFINED | **Dec 2026:** Environment option default decided: on (C-04, 26 Nov 2026). Original notes: 
```


## E-0336 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 61

**Previous:**

```text
| M4.2.F01 | Track findings across scans and expose trends | PARTIALLY DEFINED | 
```

**Now:**

```text
| M4.2.F01 | Track findings across scans and expose trends | PARTIALLY DEFINED | **Dec 2026:** Correlation rules resolved in principle (F7-F1); exact fingerprint to verify. Original notes: 
```


## E-0337 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 63

**Previous:**

```text
| M4.3.F01 | Maintain versioned project release policy | PARTIALLY DEFINED | 
```

**Now:**

```text
| M4.3.F01 | Maintain versioned project release policy | PARTIALLY DEFINED | **Dec 2026:** Save-time reevaluation of pending runs decided (F7-C, FR-M4-049); "Require human approval" decided (C-44, FR-M4-048). Original notes: 
```


## E-0338 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 64

**Previous:**

```text
| M4.3.F02 | Evaluate exact run evidence against policy | PARTIALLY DEFINED | 
```

**Now:**

```text
| M4.3.F02 | Evaluate exact run evidence against policy | PARTIALLY DEFINED | **Dec 2026:** Non-main runs evaluated but never approved (F7-E). Original notes: 
```


## E-0339 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 65

**Previous:**

```text
| M4.4.F01 | List eligible approval work and review complete evidence | PARTIALLY DEFINED | 
```

**Now:**

```text
| M4.4.F01 | List eligible approval work and review complete evidence | PARTIALLY DEFINED | **Dec 2026:** Non-main runs never enter the queue (F7-E); listed Developers can review (FR-M4-033). Original notes: 
```


## E-0340 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 66

**Previous:**

```text
| M4.4.F02 | Approve or reject a run | PARTIALLY DEFINED | 
```

**Now:**

```text
| M4.4.F02 | Approve or reject a run | PARTIALLY DEFINED | **Dec 2026:** One decision per run in MVP (F7-D); RECOMMENDED atomic first-valid transition. Original notes: 
```


## E-0341 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`

**Previous:**

```text
| M4.4.F03 | Enforce the single run decision and the self-approval option | PARTIALLY DEFINED | 
```

**Now:**

```text
| M4.4.F03 | Enforce the single run decision and the self-approval option | PARTIALLY DEFINED | **Dec 2026:** Self-approval option and run-approver list decided (30 Nov 2026); storage/audit OPEN (DEC-M4-009/010). Original notes: 
```


## E-0342 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 69

**Previous:**

```text
| M4.5.F02 | Publish governance notification events | PARTIALLY DEFINED | 
```

**Now:**

```text
| M4.5.F02 | Publish governance notification events | PARTIALLY DEFINED | **Dec 2026:** Aggregate timing not applicable in MVP; listed-Developer recipients OPEN (DEC-M4-012). Original notes: 
```


## E-0343 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 78

**Previous:**

```text
| M5.3.F03 | Manage organization details and integration shell | PARTIALLY DEFINED | 
```

**Now:**

```text
| M5.3.F03 | Manage organization details and integration shell | PARTIALLY DEFINED | **Dec 2026:** Transfer/delete organization rules decided (BR-024, DEC-M5-014). Original notes: 
```


## E-0344 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 80

**Previous:**

```text
| M5.4.F02 | Manage project settings and governance controls | PARTIALLY DEFINED | 
```

**Now:**

```text
| M5.4.F02 | Manage project settings and governance controls | PARTIALLY DEFINED | **Dec 2026:** Governance tab decided (FR-M5-089); approval count not applicable in MVP. Original notes: 
```


## E-0345 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 81

**Previous:**

```text
| M5.4.F03 | Delete project with confirmation | BLOCKED | 
```

**Now:**

```text
| M5.4.F03 | Delete project with confirmation | BLOCKED | **Dec 2026:** Archive/restore decided (FR-M5-090/091, DEC-M5-013); delete semantics still OPEN (DEC-M5-003). Original notes: 
```


## E-0346 · RC-20 · replace

`FINAL-IMPLEMENTATION-READINESS.md`, line 84

**Previous:**

```text
| M5.5.F03 | Manage members and fixed role assignments | PARTIALLY DEFINED | 
```

**Now:**

```text
| M5.5.F03 | Manage members and fixed role assignments | PARTIALLY DEFINED | **Dec 2026:** Owner transfer and member removal rules decided (FR-M5-092/093). Original notes: 
```


## E-0347 · RC-20 · add

`FINAL-IMPLEMENTATION-READINESS.md`

**Previous:** (nothing — addition)

**Added:**

```text

**December 2026 reconciliation:** readiness categories are unchanged (no feature moved to READY). Rows above carry a dated note where a decision narrowed the open details.
```


## E-0348 · RC-05/RC-06/RC-07 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Finding-Lifecycle/Features.md`, line 48

**Previous:**

```text
| 26. Unresolved details | Identity/correlation algorithm and branch-baseline selection are unspecified.
```

**Now:**

```text
| 26. Unresolved details | Dec 2026: correlation resolved in principle (F7-F1: normalized detector, contract/source context, stable code evidence; Fixed only from complete comparable scans). Original note: Identity/correlation algorithm and branch-baseline selection are unspecified.
```


## E-0349 · RC-05/RC-06/RC-07 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Release-Policy/Features.md`, line 48

**Previous:**

```text
| 26. Unresolved details | Policy mutation role ambiguity requires product clarification.
```

**Now:**

```text
| 26. Unresolved details | Dec 2026: save asks whether to reevaluate pending runs (FR-M4-049); "Require human approval" is PM-only and Local-only (FR-M4-048). Original note: Policy mutation role ambiguity requires product clarification.
```


## E-0350 · RC-05/RC-06/RC-07 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Release-Policy/Features.md`, line 81

**Previous:**

```text
Main-branch restriction versus generic routing text needs clarification for non-main manual runs. |
```

**Now:**

```text
Main-branch restriction resolved in principle: non-release-branch runs are evaluated but never approved (F7-E). |
```


## E-0351 · RC-07 · replace

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`, line 34

**Previous:**

```text
Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Identity/correlation algorithm and branch-baseline selection are unspecified.
```

**Now:**

```text
Readiness: **PARTIALLY DEFINED**. Blocking/partial details: (Dec 2026: correlation resolved in principle, F7-F1.) Identity/correlation algorithm and branch-baseline selection are unspecified.
```


## E-0352 · RC-05 · replace

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`, line 56

**Previous:**

```text
Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Policy mutation role ambiguity requires product clarification.
```

**Now:**

```text
Readiness: **PARTIALLY DEFINED**. Blocking/partial details: (Dec 2026: reevaluation prompt and human-approval toggle decided, FR-M4-048/049.) Policy mutation role ambiguity requires product clarification.
```


## E-0353 · RC-06 · replace

`02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md`, line 79

**Previous:**

```text
Readiness: **PARTIALLY DEFINED**. Blocking/partial details: Non-main manual run approval path conflicts with universal routing shorthand.
```

**Now:**

```text
Readiness: **PARTIALLY DEFINED**. Blocking/partial details: (Dec 2026: non-release-branch runs never enter the queue, F7-E.) Non-main manual run approval path conflicts with universal routing shorthand.
```


## E-0354 · RC-20 · add

`09-Verification/Test-Strategy.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Tests added in the December 2026 reconciliation

- Both environments refuse deployment without an Approved run; the signer refuses without a persisted approval of the required source (F7-007, F7-010).
- Self-approval works only with the project option on, and only the PM can toggle it (F7-011; 30 Nov 2026).
- A Developer can approve or reject only when on the run-approver list; only the PM edits the list (30 Nov 2026).
- "Require human approval" off: eligible runs auto-approved (system actor, audited), deployable to Local only; Sepolia refused until a human approves; toggle change by non-PM denied (C-44).
- Policy save Yes/No reevaluation affects only pending runs; approved runs unchanged (F7-018).
- Non-release-branch runs never enter the approval queue (F7-025).
- Incomplete or incomparable scans never mark findings Fixed (F7-031).
- Watcher handoff happens only when the environment's watcher setting is on (C-04).
- Archive refused while a deployment is Pending or Unknown; after archive no runs, alerts or deployments start; restore resumes watchers from checkpoints without duplicate events (BR-023).
- Organization: non-Owner delete/transfer denied; Owner can't leave before transfer; Admin can't remove the Owner; sole PM can't be removed (BR-024).

```


## E-0355 · OD-01/OD-02 · add

`02-Modules/M5-Platform-and-Access/Acceptance-Criteria.md`

**Previous:** (nothing — addition)

**Added:**

```text

## December 2026 additions (OD-01, OD-02)

- **AC-M5.4.F03-A1**: PM, Org Owner or Org Admin can archive a project; others are denied (FR-M5-090).
- **AC-M5.4.F03-A2**: Archive is refused while any deployment attempt is Pending or Unknown.
- **AC-M5.4.F03-A3**: After archive, watchers show Paused ("Project archived"), alert rules don't evaluate, pushes start no runs, and no deployment can start; existing alerts keep their state.
- **AC-M5.4.F03-A4**: Restore resumes watchers from their checkpoints and re-enables alert rules (FR-M5-091).
- **AC-M5.3.F03-A1**: Only the Owner can transfer ownership or delete the organization; after transfer the previous Owner is an Admin (FR-M5-092).
- **AC-M5.5.F03-A1**: An Admin can't remove the Owner; the only PM of a project can't be removed until another PM is assigned; removed members' records remain (FR-M5-093).

```


## E-0356 · RC-01 · replace

`02-Modules/M5-Platform-and-Access/UI-Specification.md`, line 62

**Previous:**

```text
Self-approval remains prohib
```

**Now:**

```text
Self-approval is now a per-project option shown on the Governance tab (F7-B; Dec 2026). Earlier note: Self-approval remains prohib
```


## E-0357 · RC-19 · add

`ASSUMPTIONS-AND-DECISIONS.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Decisions applied — December 2026

Source: merged project context v1.3 (treated as final by the owner on 2 Dec 2026), its owner answers of 26–30 Nov 2026, and owner decisions of 2 Dec 2026. Full record: [Reconciliation-Log](13-Reconciliation-2026-12/Reconciliation-Log.md).

- **One approval, on the run (F7-A, 27 Nov):** required for Local Hardhat and Sepolia; no Deployment Request approval; M2's review is a confirmation plus preflight; the signer trusts only persisted state.
- **Approvers (30 Nov):** the project PM plus Developers on the project's run-approver list; only the PM edits the list.
- **Self-approval (F7-B, 30 Nov):** per-project option, toggled only by the PM, off by default; audited when used.
- **One decision per run (F7-D):** no quorum in MVP; voting not decided.
- **"Require human approval" (C-44, 30 Nov):** default on; PM only; Local Hardhat only; off = automatic system approval (audited); Sepolia always needs a human approval, which can be added later to the same run.
- **Policy save (F7-C):** asks whether to reevaluate runs waiting for approval; approved runs excluded.
- **Release branch (F7-E, 30 Nov):** `main`; non-release-branch runs build, test, scan and are evaluated but are never approved or deployed.
- **Findings (F7-F1):** correlated across comparable scans; Fixed only from complete comparable scans.
- **Environments (Q-17, 30 Nov):** no "Who can deploy" field; read-only Deployment rules; deploy permission stays with PM and Developer.
- **Watchers (C-04, 26 Nov):** start per environment setting (default on); six M3 watcher states; "Healthy" only as an aggregate.
- **Alerts (C-07):** Reopen → Open; a new occurrence after resolution creates a new alert.
- **Stack:** NestJS + Next.js working choices (not finalized); PostgreSQL (Neon in use); Hardhat only; **job queue = PostgreSQL with pg-boss (owner decision 2 Dec 2026)**.
- **Team:** Trishan (M1) is team lead; Kaveesha (M4) is design lead. Development has not started.
- **Archive project (2 Dec):** BR-023. **Organization ownership (2 Dec):** BR-024.
- **Design:** Finalized Figma page `6290:39578` is the visual reference; where it conflicts with these decisions the decisions win (CF-01) and the frames are design-sync items.

```


## E-0358 · RC-19 · replace

`SOURCE-REGISTER.md`, line 6

**Previous:**

```text
| 2 | Subsequent explicit product decisions | None added while completing this documentation draft. |
```

**Now:**

```text
| 2 | Subsequent explicit product decisions | 19 Nov decisions A–C; **Dec 2026:** merged project context v1.3 (26–30 Nov owner decisions, F7 corrections of 27 Nov), owner decisions of 2 Dec 2026. Not directly available during the Dec 2026 update: the Proposal, SRS v1.0 and handovers F1–F7 (used through the context file's summaries). See [Reconciliation-Log](13-Reconciliation-2026-12/Reconciliation-Log.md). |
```


## E-0359 · RC-19 · add

`SOURCE-REGISTER.md`

**Previous:** (nothing — addition)

**Added:**

```text
| 3a | Figma WS4Vdr0VXtoBYKx1FatKyX, page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`) | Current visual reference (Dec 2026). Read-only check on 1 Dec 2026: 152 top-level frames; structure, visible text and selected screenshots. Prototype links not replayed. Crosswalk: [Finalized-Frame-Crosswalk-2026-12-01.csv](03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). |
```


## E-0360 · RC-19 · add

`README.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Reconciliation update — December 2026

This package was brought up to date with the decisions of 26 Nov – 2 Dec 2026 (see [ASSUMPTIONS-AND-DECISIONS](ASSUMPTIONS-AND-DECISIONS.md#decisions-applied--december-2026)). Every replaced passage is kept word for word in [13-Reconciliation-2026-12](13-Reconciliation-2026-12/Reconciliation-Log.md); historical snapshots (Nov-18/19 Figma evidence, screenshots, source extracts, the original manifest and checksums) are unchanged. Counts: 373 original requirement records plus 7 added (FR-M4-048/049, FR-M5-089–093) and 4 business rules (BR-021–024); 72 canonical decision records (63 + 9).

```


## E-0361 · RC-19 · add

`EXECUTIVE-SUMMARY.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Reconciliation update — December 2026

This package was brought up to date with the decisions of 26 Nov – 2 Dec 2026 (see [ASSUMPTIONS-AND-DECISIONS](ASSUMPTIONS-AND-DECISIONS.md#decisions-applied--december-2026)). Every replaced passage is kept word for word in [13-Reconciliation-2026-12](13-Reconciliation-2026-12/Reconciliation-Log.md); historical snapshots (Nov-18/19 Figma evidence, screenshots, source extracts, the original manifest and checksums) are unchanged. Counts: 373 original requirement records plus 7 added (FR-M4-048/049, FR-M5-089–093) and 4 business rules (BR-021–024); 72 canonical decision records (63 + 9).

```


## E-0362 · RC-19 · add

`REVIEW-SUMMARY.md`

**Previous:** (nothing — addition)

**Added:**

```text

## Reconciliation update — December 2026

This package was brought up to date with the decisions of 26 Nov – 2 Dec 2026 (see [ASSUMPTIONS-AND-DECISIONS](ASSUMPTIONS-AND-DECISIONS.md#decisions-applied--december-2026)). Every replaced passage is kept word for word in [13-Reconciliation-2026-12](13-Reconciliation-2026-12/Reconciliation-Log.md); historical snapshots (Nov-18/19 Figma evidence, screenshots, source extracts, the original manifest and checksums) are unchanged. Counts: 373 original requirement records plus 7 added (FR-M4-048/049, FR-M5-089–093) and 4 business rules (BR-021–024); 72 canonical decision records (63 + 9).

```


## E-0363 · RC-19 · add

`DOCUMENTATION-INDEX.md`

**Previous:** (nothing — addition)

**Added:**

```text
| Entry points | [13-Reconciliation-2026-12/Reconciliation-Log.md](13-Reconciliation-2026-12/Reconciliation-Log.md) — December 2026 change record |
| Entry points | [13-Reconciliation-2026-12/Superseded-Wording.md](13-Reconciliation-2026-12/Superseded-Wording.md) — every replaced passage, verbatim |
| Entry points | [PACKAGE-MANIFEST-2026-12.json](PACKAGE-MANIFEST-2026-12.json) — manifest of this updated package |
| UI-UX | [03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv](03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv) |
```


## E-0364 · RC-17 · replace

`FIGMA-CHANGES-REQUIRED.md`, line 30

**Previous:**

```text
required-approval-count control (no self-approval override),
```

**Now:**

```text
required-approval-count control (Dec 2026: not needed — one decision per run; the Governance tab now carries the self-approval option),
```


## E-0365 · RC-11 · replace

`00-System-Overview/End-to-End-Lifecycle.md`, line 11

**Previous:**

```text
Every successful registered deployment triggers mandatory asynchronous watcher initialization;
```

**Now:**

```text
Every successful registered deployment triggers asynchronous watcher start when the environment's watcher setting is on (default on; C-04);
```


## E-0366 · RC-01/RC-11 · replace

`09-Verification/Acceptance-Criteria.md`, line 5

**Previous:**

```text
eligible Pipeline Run approved by a different authorized PM;
```

**Now:**

```text
eligible Pipeline Run approved by one authorized decision (PM or listed Developer; the initiator only when the self-approval option is on; automatic for Local only when human approval is off);
```


## E-0367 · RC-11 · replace

`09-Verification/Acceptance-Criteria.md`, line 5

**Previous:**

```text
mandatory asynchronous M3 watcher initialization follows registration;
```

**Now:**

```text
asynchronous M3 watcher start follows registration when the environment's watcher setting is on (default on; C-04);
```


## E-0368 · RC-11/RC-12 · replace

`07-Workflows/Deployment-and-Registry.md`, line 9

**Previous:**

```text
After Registry registration, M2 hands the registered deployment context to M3 for mandatory asynchronous watcher initialization. M2 completes after Registry status is Registered; M3 tracks Starting/Active/Failed and owns watcher recovery.
```

**Now:**

```text
After Registry registration, M2 hands the registered deployment context to M3 for asynchronous watcher start when the environment's watcher setting is on (default on; C-04). M2 completes after Registry status is Registered; M3 reports the six M3 watcher states (Starting, Active, Lagging, Paused, Disconnected, Error) and owns watcher recovery.
```


## E-0369 · RC-11/RC-12 · replace

`07-Workflows/Pipeline-Lifecycle.md`, line 16

**Previous:**

```text
| 10 | After Registry registration, M2 sends mandatory asynchronous watcher-initialization handoff to M3; user may also configure monitoring manually | Watcher status Starting/Active/Failed;
```

**Now:**

```text
| 10 | After Registry registration, M2 sends the asynchronous watcher handoff to M3 when the environment's watcher setting is on (default on; C-04); user may also configure monitoring manually | Watcher status: the six M3 watcher states (Starting, Active, Lagging, Paused, Disconnected, Error);
```


## E-0370 · RC-11 · replace

`05-Data/Domain-Model.md`, line 9

**Previous:**

```text
watcher initialization is mandatory after Registry registration and asynchronous;
```

**Now:**

```text
watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default on; C-04);
```


## E-0371 · RC-12 · replace

`02-Modules/M2-Deployment-and-Registry/Functional-Architecture.md`, line 28

**Previous:**

```text
and watcher status (Starting/Active/Failed) are separate from deployment outcome.
```

**Now:**

```text
and watcher status (the six M3 watcher states (Starting, Active, Lagging, Paused, Disconnected, Error); M2 summary mapping OPEN, DEC-M2-013) are separate from deployment outcome.
```


## E-0372 · RC-11 · replace

`02-Modules/M2-Deployment-and-Registry/Interface-Contracts.md`, line 22

**Previous:**

```text
After Registry registration M2 always hands the deployment context to M3 for mandatory asynchronous watcher initialization.
```

**Now:**

```text
After Registry registration M2 hands the deployment context to M3 for asynchronous watcher start when the environment's watcher setting is on (default on; C-04).
```


## E-0373 · RC-11 · replace

`02-Modules/M2-Deployment-and-Registry/Open-Decisions.md`, line 3

**Previous:**

```text
idempotent Registry recovery and mandatory asynchronous watcher handoff are settled
```

**Now:**

```text
idempotent Registry recovery and the asynchronous watcher handoff (per-environment setting, default on, C-04) are settled
```


## E-0374 · RC-11 · replace

`02-Modules/M2-Deployment-and-Registry/Open-Decisions.md`, line 16

**Previous:**

```text
| DEC-M2-010 | RESOLVED BY PROJECT DECISION (2026-11-19): mandatory asynchronous watcher initialization follows every successful Registry registration; M3 owns status and recovery.
```

**Now:**

```text
| DEC-M2-010 | Alias of DEC-M1-007 — RESOLVED 26 Nov 2026 (C-04), replacing the 19 Nov mandatory start: asynchronous watcher start after Registry registration when the environment's watcher setting is on (default); M3 owns status and recovery.
```


## E-0375 · RC-11 · replace

`02-Modules/M2-Deployment-and-Registry/Workflows.md`, line 49

**Previous:**

```text
M2 always sends the stable deployment identity to M3 for mandatory asynchronous watcher initialization;
```

**Now:**

```text
M2 sends the stable deployment identity to M3 for asynchronous watcher start when the environment's watcher setting is on (default on; C-04);
```


## E-0376 · RC-02/RC-11 · replace

`02-Modules/M2-Deployment-and-Registry/Workflows.md`, line 56

**Previous:**

```text
run-level PM approval is required for every target; no per-network/per-deployment approval; ambiguous broadcast blocks redeployment until reconciliation; Registry retry is sync-only; mandatory M3 watcher handoff is asynchronous after Registered.
```

**Now:**

```text
an Approved run (one run-level decision; automatic for Local only, BR-022) is required for every target; no per-network/per-deployment approval; ambiguous broadcast blocks redeployment until reconciliation; Registry retry is sync-only; the M3 watcher handoff is asynchronous after Registered when the environment's watcher setting is on.
```


## E-0377 · RC-12 · replace

`02-Modules/M2-Deployment-and-Registry/Submodules/Deployment-Execution/M2.2.F02.md`, line 67

**Previous:**

```text
and watcher status (Starting/Active/Failed) are separate.
```

**Now:**

```text
and watcher status (the six M3 watcher states (Starting, Active, Lagging, Paused, Disconnected, Error)) are separate.
```


## E-0378 · RC-11 · replace

`02-Modules/M2-Deployment-and-Registry/Submodules/Deployment-Execution/M2.2.F02.md`, line 91

**Previous:**

```text
M2 sends the registered deployment context to M3 for mandatory asynchronous watcher initialization;
```

**Now:**

```text
M2 sends the registered deployment context to M3 for asynchronous watcher start when the environment's watcher setting is on (default on; C-04);
```


## E-0379 · RC-11 · replace

`02-Modules/M2-Deployment-and-Registry/Diagrams/D-M2-002-Registry-Lifecycle.mmd`, line 18

**Previous:**

```text
%% M3 watcher initialization is mandatory but asynchronous after Registered; watcher failure does not alter Registry status.
```

**Now:**

```text
%% M3 watcher start is asynchronous after Registered when the environment's watcher setting is on (default; C-04); watcher failure does not alter Registry status.
```


## E-0380 · RC-11/RC-12 · replace

`02-Modules/M3-Monitoring-Events-and-Alerts/Data-Contracts.md`, line 31

**Previous:**

```text
Every M2 deployment that reaches Registry status `Registered` produces a mandatory asynchronous watcher-initialization handoff.
```

**Now:**

```text
Every M2 deployment that reaches Registry status `Registered` produces an asynchronous watcher handoff when the environment's watcher setting is on (default on; C-04).
```


## E-0381 · RC-12 · replace

`02-Modules/M3-Monitoring-Events-and-Alerts/Data-Contracts.md`, line 31

**Previous:**

```text
M3 owns watcher status (`Starting`, `Active`, `Failed`) and retry/recovery.
```

**Now:**

```text
M3 owns watcher status (`Starting`, `Active`, `Lagging`, `Paused`, `Disconnected`, `Error`) and retry/recovery.
```


## E-0382 · RC-02 · replace

`02-Modules/M5-Platform-and-Access/Acceptance-Criteria.md`, line 143

**Previous:**

```text
- Developer cannot approve runs, acknowledge findings or read audit trail under §3.
```

**Now:**

```text
- Developer cannot approve runs (unless on the project's run-approver list), acknowledge findings or read audit trail under §3.
```


## E-0383 · RC-01/RC-02 · replace

`02-Modules/M5-Platform-and-Access/Submodules/Membership-and-Authorization/README.md`, line 45

**Previous:**

```text
Developer cannot approve runs, acknowledge findings or read audit trail under §3.; Project PM can approve only if they did not initiate the run; a different authorized PM must approve.;
```

**Now:**

```text
Developer cannot approve runs (unless on the project's run-approver list), acknowledge findings or read audit trail under §3.; The run initiator can approve only when the project's self-approval option is on;
```


## E-0384 · RC-01/RC-03 · replace

`02-Modules/M5-Platform-and-Access/Workflows.md`, line 157

**Previous:**

```text
- Module boundaries: M4 rejects approval by the run initiator and enforces the required-approval count;
```

**Now:**

```text
- Module boundaries: M4 applies the self-approval option and the run-approver list (one decision per run);
```


## E-0385 · RC-11/RC-12 · replace

`02-Modules/M5-Platform-and-Access/Workflows.md`, line 321

**Previous:**

```text
After Registry registration, watcher initialization is mandatory and asynchronous; show Starting/Active/Failed separately from deployment and Registry status.
```

**Now:**

```text
After Registry registration, watcher start is asynchronous when the environment's watcher setting is on (default on; C-04); show the six M3 watcher states (Starting, Active, Lagging, Paused, Disconnected, Error) separately from deployment and Registry status.
```


## E-0386 · RC-02 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Governance-Integration/Features.md`, line 106

**Previous:**

```text
M4 approval mutation remains PM-only. |
```

**Now:**

```text
M4 approval mutation is limited to the PM and Developers on the run-approver list. |
```


## E-0387 · RC-01/RC-02/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 61

**Previous:**

```text
| 6. Preconditions | Actor is an authorized project PM; run is eligible for review; run-initiator separation and approval-count constraints apply. |
```

**Now:**

```text
| 6. Preconditions | Actor is the project PM or a Developer on the run-approver list; run is eligible for review; the self-approval option applies; one decision per run. |
```


## E-0388 · RC-03 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 66

**Previous:**

```text
derive aggregate status subject to required approvals;
```

**Now:**

```text
set the run Approved or Rejected (one decision per run);
```


## E-0389 · RC-01/RC-03 · replace

`02-Modules/M4-Security-and-Governance/Submodules/Run-Approval/Features.md`, line 113

**Previous:**

```text
| 25. Acceptance criteria | 1. A PM who started a run is denied approval. 2. A different authorized PM can approve. 3. Repeated same approval is counted once. 4. A project can require several approvals without treating one as sufficient. |
```

**Now:**

```text
| 25. Acceptance criteria | 1. With the self-approval option off, the person who started a run is denied approval. 2. Another authorized approver (PM or listed Developer) can approve; with the option on, the initiator can too and it is audited as a self-approval. 3. Repeated same approval is counted once. 4. One decision makes the run Approved or Rejected (MVP). |
```


## E-0390 · RC-02 · replace

`02-Modules/M4-Security-and-Governance/Open-Decisions.md`, line 8

**Previous:**

```text
Distinguish explicit configuration privileges from PM-only approvals;
```

**Now:**

```text
Distinguish explicit configuration privileges from run approvals (PM and listed Developers);
```


## E-0391 · RC-02 · csv row substring

`10-Development-Planning/Proposed-GitHub-Issues.csv`, row key ISSUE-M5.4.F02

**Previous:**

```text
"Provide General, Integrations and Danger zone project settings.", "Expose required-approval-count setting only; no self-approval override.", "Enforce that the run initiator cannot approve their own run."
```

**Now:**

```text
"Provide General, Integrations, Governance and Danger zone project settings.", "Governance: run-approver list and self-approval option, PM-only, audited.", "With the option off, the run initiator cannot approve their own run."
```


## E-0392 · RC-09 · csv row substring

`03-UI-UX/Supplemental-Form-Contracts.csv`, row key FORM-ENV

**Previous:**

```text
Hardhat account #0, any passed run, 1 confirmation. Sepolia: generated wallet (balance starts at 0), approved runs only, 2 confirmations
```

**Now:**

```text
Hardhat account #0, approved run required (human, or automatic when the PM has turned off "Require human approval" — Local only; BR-022), 1 confirmation. Sepolia: generated wallet (balance starts at 0), human-approved runs only, 2 confirmations
```


## E-0393 · RC-01 · csv row substring

`05-Data/Data-Dictionary.csv`, row key ENT-005

**Previous:**

```text
Source PDF field superseded by project decision: initiator self-approval is prohibited and no configurable override is exposed.
```

**Now:**

```text
Per-project self-approval option (F7-B; owner decision 30 Nov 2026): PM-controlled, default false; the source PDF field is reinstated.
```


## E-0394 · RC-01 · csv row substring

`05-Data/Data-Dictionary.csv`, row key ENT-005

**Previous:**

```text
SUPERSEDED BY PROJECT DECISION
```

**Now:**

```text
DECIDED (Dec 2026 reconciliation)
```


## E-0395 · RC-01 · csv row substring

`05-Data/Data-Dictionary.csv`, row key ENT-025

**Previous:**

```text
SUPERSEDED BY PROJECT DECISION
```

**Now:**

```text
DECIDED (Dec 2026 reconciliation)
```


## E-0396 · RC-11 · csv row substring

`06-Interfaces/API-Capability-Catalog.csv`, row key INT-021

**Previous:**

```text
mandatory asynchronous initialization after Registry registration
```

**Now:**

```text
asynchronous start after Registry registration when the environment watcher setting is on (default; C-04)
```


## E-0397 · RC-11 · csv row substring

`06-Interfaces/Cross-Module-Integration-Matrix.csv`, row key XMOD-007

**Previous:**

```text
mandatory asynchronous watcher initialization after Registry registration
```

**Now:**

```text
asynchronous watcher start after Registry registration when the environment watcher setting is on (default; C-04)
```


## E-0398 · RC-01 · csv row substring

`05-Data/Data-Dictionary.csv`, row key ENT-025

**Previous:**

```text
Historical source field superseded: no successful self-approval is permitted. Any initiator self-approval attempt is denied; no approval row with this flag true may be created.
```

**Now:**

```text
Self-approval marker (F7-B; owner decision 30 Nov 2026): true when the initiator approved their own run while the project option was on; attempts while it is off are denied.
```


## E-0399 · RC-01 · csv row substring

`05-Data/Data-Dictionary.csv`, row key ENT-025

**Previous:**

```text
Historical source field retained for traceability; not a successful approval state
```

**Now:**

```text
Source field reinstated (Dec 2026); exact storage OPEN (DEC-M4-009)
```


## E-0400 · RC-01 · csv row substring

`05-Data/Data-Dictionary.csv`, row key ENT-005

**Previous:**

```text
Historical source field retained for traceability
```

**Now:**

```text
Source field reinstated (Dec 2026)
```
