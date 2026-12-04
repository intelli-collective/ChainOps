# D-ARC-003 — Deployment model

**Scope:** Same code and configuration per installation

**Modules:** All. **Evidence:** §2 p2.

No provider, TLS proxy, backup topology or actual deployed instance is asserted. User funds test ETH in both models.

[Editable source](D-ARC-003.mmd)

```mermaid
flowchart TD
 Code["Same ChainOps code"] --> Self["Self-host: laptop or own VPS"]
 Code --> Team["Team-hosted VPS"]
 Self --> SConfig["Own GitHub App and install secrets"]
 Team --> TConfig["Team GitHub App and install secrets"]
 SConfig --> SStack["Compose stack and Local chain"]
 TConfig --> TStack["Compose stack and shared Local chain"]
 SStack --> Sepolia["Sepolia testnet"]
 TStack --> Sepolia
```
