# D-DFD-001 — Sensitive data flow

**Scope:** Key versus build-secret separation

**Modules:** M1; M2; M5. **Evidence:** §2 p2; §§5.2,5.6 pp6–7; §6.3 p9.

Key encryption/master-key algorithm and transaction payload remain open. Build-only variables do not include deployer keys.

[Editable source](D-DFD-001.mmd)

```mermaid
flowchart TD
 M5["M5 authorized project context"] --> M2["M2 deployment worker"]
 M2 -->|"transaction to sign"| Sign["M1 internal signer"]
 Keys["Encrypted environment private key"] --> Sign
 Sign -->|"signing result; no raw key"| M2
 M2 --> RPC["Allowed environment RPC"]
 Secrets["Build-only variables"] --> Run["Isolated exact-commit container"]
 Run --> Mask["Masked logs and immutable artifacts"]
 Mask -->|"immutable artifact evidence"| M2
```
