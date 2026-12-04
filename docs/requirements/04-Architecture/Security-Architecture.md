# Security architecture and trust boundaries

The platform handles untrusted repository execution, tenant data and deployer test-network keys. The final baseline requires concrete controls, while leaving their frameworks and many operational values undecided. This document does not assert that any control is implemented.

## Confirmed controls

| Boundary / asset | Required control | Enforcement owner | Evidence |
| --- | --- | --- | --- |
| Account credentials | Stored password hash; password ≥8 characters with number and symbol; wrong-credential error | M5 | §9.2 p17 |
| Reset capability | Secure time-limited token, invalidated after use; token hash listed in model | M5 | §§9.2,11 pp17,20 |
| Tenant resources | Organization membership isolation and project access; backend checks all permissions | M5 with every module | §§3,9.3 pp3–4,17 |
| Governance | One run approval (PM or listed Developer; automatic for Local Hardhat only when the PM disables human approval), self-approval only when the project option is on, no duplicate counting; signer trusts only persisted approval state; missing evidence blocks deployment (Updated Dec 2026 — RC-01/RC-03, E-0116; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) | M4; M2 rechecks | §§3,8.4–8.5 pp4,16 |
| Webhook ingress | Verify secret signature; reject invalid, ignore duplicate delivery IDs and non-trigger branches | M1 | §5.3 p6 |
| Repository source | Metadata only persisted; exact commit checkout with short-lived App token | M1 | §§5.1,5.4 pp5–6 |
| Run environment | Fresh container, time/CPU/memory limits, cleanup always; secret log masking | M1 | §§5.2–5.4 pp6–7 |
| Key boundary | Encrypted private key never shown; M1-only decryption; signing allowed only to M2 worker; no key enters run | M1/M2 | §§5.2,5.6,6.3 pp6–9 |
| RPC/build secrets | RPC encrypted in environment; secret build-variable value encrypted; UI/log masking | M1 | §§5.2,5.6,11 pp6–7,21 |
| Install secrets | `.env` never in repository; separate encryption key per install | Operator/M1 | §2 p2 |
| Artifact integrity | Immutable saved artifacts and SHA-256; recheck immediately before signing | M1/M2 | §§5.5,6.3 pp7–9 |
| Deployment | Test-only networks, eligible Deployable artifact, current permission/evidence/funding recheck; no duplicate submission/Registry | M2 | §§6.1–6.6 pp8–9 |
| Runtime data | Confirmation-aware indexing, durable cursor, dedup, reorg reconciliation and missed-block recovery | M3 | §7.1 p10 |
| Evidence | One shared audit function/table; module-specific events; release chain links | M5/all | §§9.8–10.4 pp18–20 |

## Threat-oriented implementation tasks

The following controls are **PROPOSED** engineering recommendations; the PDF does not finalize them. They support the confirmed boundaries but must be reviewed before becoming requirements.

| Risk | Proposed control | Verification |
| --- | --- | --- |
| Build code reaches Docker host or signing secret | Restrict execution-container privileges, mounts, network and credentials; isolate Docker control from request payloads | Malicious fixture attempts host/secret access; verify denial without leaking credentials |
| Callback or webhook is forged/replayed | Verify raw webhook bytes with constant-time comparison; validate callback association and organization authorization | Wrong signature/repeated delivery do not create another run; cross-org callback refused |
| Cross-tenant ID traversal | Scope resource resolution at every API and worker boundary; verify linked resources share intended project/environment | Change IDs in read/write/sign requests; assert no foreign data/effect |
| XSS or secret leakage in source/logs | Treat source/log output as untrusted text; redact on storage/streaming and exports | Crafted log/source renders inert; secret never appears in authorized outputs |
| Signing function becomes general transaction oracle | Bind caller identity, environment, deployment intent and transaction constraints; recheck expected chain | Arbitrary caller/project/chain request refused; only authorized deployment worker signs |
| Submission retry duplicates deployment | Persist/reconcile transaction identity and nonce; serialize wallet conflicts as agreed | Crash at signing/broadcast/hash persistence; recover without second deployment |
| Job retry duplicates audit/notification/alert | Stable operation keys and provider/consumer dedup; durable publication | Inject crash between mutation and publication; verify exactly intended visible effects |
| Encryption master-key loss or rotation breaks recovery | Define backup/rotation/restore procedure tied to encrypted wallet data | Restore test proves old keys decrypt under authorized recovery procedure |

## Unresolved security decisions

Password-hash algorithm, session/token mechanism, CSRF/session expiry, brute-force/rate limits, secure cookie configuration, TLS termination, encryption algorithm, master-key storage, GitHub App private-key handling, key rotation/replacement behavior, Docker hardening, log redaction algorithm and file download authorization are not fully specified. No numerical SLO or threat-resistance guarantee is invented here.

Org Owner/Admin permissions versus PM-only prose, actor identity for automatic first run, and transaction-rule trace scope require product/architecture clarification. Project deletion must reconcile with runs never being deleted and permanent deployment history; no cascade-delete rule is confirmed.

See [trust-boundary diagram D-DFD-001](../08-Diagrams/Architecture/D-DFD-001.mmd) and [data classification](../05-Data/Data-Ownership.md).

## Replacement and history safety

Key replacement must not be implemented as automatic resigning of an Unknown transaction. Pending-attempt/key-generation/retirement behavior remains DEC-M1-018. The [atomicity and recovery review](Atomicity-and-Recovery-Review.md) supplies a proposed serialization/generation approach for owner review. Historical run/deployment evidence must not be removed by a project cascade; DEC-M5-003 remains blocked. No new cryptographic algorithm or numeric security target was approved.
