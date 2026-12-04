# D-ARC-001 — Runtime containers and execution isolation

**Scope:** Compose roles and worker trust boundary

**Modules:** All. **Evidence:** §2 p2; §§5.4–5.7 pp6–8.

Logical container view of confirmed runtime roles; HTTP proxy, network topology, volume mounts and worker deployment hardening are unresolved. Run code receives no deployer key.

[Editable source](D-ARC-001.mmd)

```mermaid
flowchart TD
  Browser["Browser"] --> Web["web frontend"]
  Browser --> API["api backend"]
  API --> DB["postgres: metadata and queue"]
  Worker["worker: background jobs"] --> DB
  Worker --> Run["Fresh run container: untrusted source"]
  Worker --> Chain["hardhat-node or Sepolia RPC"]
  API --> Files["Logs and immutable artifact files"]
  Worker --> Files
```
