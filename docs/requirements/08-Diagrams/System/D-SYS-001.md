# D-SYS-001 — System context

**Scope:** External actors, source and blockchain boundaries

**Modules:** All. **Evidence:** §§1–4 pp1–5.

SPEC-CONFIRMED capabilities; reset transport is unresolved. Local Hardhat is inside the installation, not an external user laptop service.

[Editable source](D-SYS-001.mmd)

```mermaid
flowchart TD
  User["Org and project users"] --> C["ChainOps"]
  GitHub["GitHub App and source repository"] --> C
  C --> GitHub
  C --> RPC["Sepolia RPC"]
  C --> Local["Local Hardhat test chain"]
  C --> Mail["Password-reset delivery"]
```
