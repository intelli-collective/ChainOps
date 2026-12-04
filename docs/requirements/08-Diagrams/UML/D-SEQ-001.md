# D-SEQ-001 — Webhook and run ownership

**Scope:** Quick validated ingress and background execution

**Modules:** M1; M4. **Evidence:** §§5.3–5.4 pp6–7.

Happy-path logical interaction; recording/enqueue atomicity is not finalized. M4 direct call versus awaited job remains open; arrow does not select either.

[Editable source](D-SEQ-001.mmd)

```mermaid
sequenceDiagram
 participant G as GitHub
 participant A as M1 ingress
 participant Q as PostgreSQL jobs
 participant W as Worker
 participant S as M4 stages
 G->>A: Push delivery, signature, exact SHA
 A->>A: Verify, deduplicate, filter branch
 A->>Q: Record run and enqueue logical work
 A-->>G: Respond in seconds
 W->>Q: Lease queued work
 W->>W: Fresh container, checkout, build, test
 W->>S: Same-run Slither and Policy
 S-->>W: Scan status, findings, decision evidence
 W->>W: Save artifacts and always Cleanup
 W->>Q: Record result and complete job
```
