# D-STATE-002 — Run approval fragment

**Scope:** Human decisions kept independent of run outcome

**Modules:** M4. **Evidence:** §8.4 p16; §10.1 pp18–19.

Logical aggregate behavior is DERIVED from required decisions/count. No Approved-to-Rejected concurrency transition or automatic revocation is invented.

[Editable source](D-STATE-002.mmd)

```mermaid
stateDiagram-v2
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
