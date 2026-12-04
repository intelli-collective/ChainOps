# D-SEQ-002 — Deployment signing and confirmation

**Scope:** Recheck before key use and confirmed-only Registry

**Modules:** M1; M2; M4; M5. **Evidence:** §6 pp8–9; §10 pp18–20.

Rechecks include current balance and eligibility. No exact payload/nonce/atomicity protocol is selected. Figure shows logical responsibilities, not verified endpoint implementation.

[Editable source](D-SEQ-002.mmd)

```mermaid
sequenceDiagram
 participant D as M2 worker
 participant G as M4 governance
 participant S as M1 signer and artifacts
 participant R as Environment RPC
 participant P as M5 platform
 D->>P: Recheck project authority
 P-->>D: Current permission
 D->>G: Read run policy and approval
 G-->>D: Gate evidence
 D->>S: Verify artifact and environment context
 S-->>D: Exact bytes, fingerprint, target
 D->>R: Check network, balance and fee context
 R-->>D: Current chain data
 D->>S: signTransaction(environmentId, tx)
 S-->>D: Signing result, never private key
 D->>R: Submit contract creation
 R-->>D: Transaction hash
 D->>D: Record submitted attempt
 D->>R: Observe receipt and required confirmations
 R-->>D: Confirmed receipt or unresolved/failure
 alt Confirmed
 D->>D: Create one Registry entry
 D->>P: Audit and confirmed notification event
 else Failed or Unknown
 D->>D: Retain failure or reconcile Unknown
 end
```
