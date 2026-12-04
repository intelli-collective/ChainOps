# Nonfunctional requirements

Source-confirmed qualitative controls, with proposed verification allocation. No performance SLAs or numerical CPU/memory/retry quotas were invented. Polling2s, confirmations1/2 and low-balance warning0.02ETH are explicit functional constants, not fabricated performance guarantees.

| ID | Concern | Requirement | Source | Verification implication |
|---|---|---|---|---|
| NFR-001 | Security | Organization resources are visible only within the user organizations; project summaries are access-filtered. | §9.3;9.6 pp[17, 18] | Attempt cross-organization resource and dashboard reads; return no unauthorized data. |
| NFR-002 | Security | Backend checks every permission; hidden buttons are insufficient. | §3 pp[4] | Invoke privileged capability without role and verify refusal. |
| NFR-003 | Reproducibility | Each run uses exact commit and its recorded configuration/tool versions. | §5.2;5.4 pp[6, 7] | Move branch head while queued; built source remains selected SHA. |
| NFR-004 | Isolation | Fresh isolated container per run, fixed CPU/memory/time limits, no state retained between runs. | §5.4 pp[6, 7] | Run untrusted build then verify next run has no prior workspace; exhaustion is Execution error. |
| NFR-005 | Recoverability | Always cleanup on pass/fail/cancel/timeout; no run remains Running forever. | §5.4 pp[6, 7] | Crash/timeout/cancel execution and verify eventual terminal evidence and container cleanup. |
| NFR-006 | Confidentiality | Build secrets masked in logs and injected only into build containers; deployer keys never given to runs. | §5.2;5.6 pp[6, 7] | Try secret output and inspect logs/artifacts; signing key unavailable to build process. |
| NFR-007 | Integrity | Saved artifacts immutable, SHA256 fingerprint retained and rechecked before signing. | §5.5;6.3 pp[7, 8] | Alter stored bytes and verify deployment denied. |
| NFR-008 | Reliability | PostgreSQL queue has retry,leases and unique job keys; no duplicate runs or deployments. | §5.7 pp[8] | Redeliver same work and expire a lease; business effect remains unique. |
| NFR-009 | Integrity | Webhook signature verification and repeated delivery-ID rejection precede run creation. | §5.3 pp[6] | Reject invalid signature; replay accepted delivery without new run. |
| NFR-010 | Confidentiality | Private key encrypted, never displayed, decrypted only inside M1 signer called by M2 worker. | §5.6 pp[7] | Unauthorized signer caller denied; no key in API/build/log output. |
| NFR-011 | Portability | Self-hosted and hosted use same code with configuration changes; Compose local chain lives inside stack. | §2 pp[2] | Boot same image/configuration shape on localhost and VPS; local RPC is service hostname. |
| NFR-012 | Traceability | Runs never edited/deleted; deployment attempts retained; Registry history not overwritten. | §5.4;6.4;6.5 pp[7, 9] | Repeat run/deploy and verify original immutable evidence remains. |
| NFR-013 | Correctness | A hash is not confirmation; receipt plus required confirmations precede Registry entry. | §6.3;6.5 pp[9] | Delay receipt/confirmations; no premature Registry success. |
| NFR-014 | Recoverability | Unknown deployment reconciled against chain before another attempt; retries avoid duplicate Registry entries. | §6.6 pp[9] | Crash after broadcast then reconcile same transaction before retry. |
| NFR-015 | Reliability | Watcher resumes checkpoint, deduplicates events and reconciles reorganized ranges and affected statistics/alerts. | §7.1 pp[10] | Replay logs/reorg affected blocks and verify valid unique records and corrected aggregates. |
| NFR-016 | Observability | Watcher status, operational health, indexing progress/lag and individual failure recovery are distinct. | §7.1;7.2;7.4 pp[10, 11, 12, 13] | Recover failure record without implicitly resolving activity alert. |
| NFR-017 | Correctness | Event logs alone cannot satisfy all transaction monitoring rules; tx/receipt/decoded calls are separate data. | §7.5 pp[13, 14] | Failed transaction without event remains detectable through transaction dataset. |
| NFR-018 | Auditability | Every module uses one shared audit function/table; source event catalog preserved. | §9.8;10.3 pp[18, 19] | Record cross-module actions through shared service with attributable resource context. |
| NFR-019 | Usability | Run UI updates live; event Live toggle only controls displayed automatic updates, not background monitoring. | §5.4;7.3 pp[7, 11] | Disable Live display and verify polling/checkpoint continue. |
| NFR-020 | Security | Missing scan/evidence cannot become a clean result or allow deployment. | §8.1;8.5 pp[15, 16] | Scanner timeout gives Execution error and deployment denial. |

Maintainability follows fixed module/data ownership and shared interfaces; portability follows configuration-only install differences. General scalability beyond bounded team/VPS scope is not a promised large-scale guarantee. Observability includes live run evidence, monitoring lag/failures and attributable audit. Exact operational metrics and alerts for ChainOps infrastructure remain proposed, not baseline commitments.
