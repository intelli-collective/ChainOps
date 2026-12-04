# D-STATE-002 — Run approval fragment

**Scope:** Human decisions kept independent of run outcome

**Modules:** M4. **Evidence:** §8.4 p16; §10.1 pp18–19.

One decision per run in MVP (F7-D); automatic Local-only approval per C-44 (DEC-M4-011). No Approved-to-Rejected concurrency transition or automatic revocation is invented. The 21 Nov version of this diagram is kept in `13-Reconciliation-2026-12/Superseded-Diagrams/`. (Updated Dec 2026 — RC-01/RC-03/RC-04, E-0256; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))

[Editable source](D-STATE-002.mmd)

```mermaid
stateDiagram-v2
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
