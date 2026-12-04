# Technology stack and decision status

This catalog records the specified responsibilities; it does not certify installed versions or an inspected application repository. Technical descriptions below are bounded to the provided specification's usage. No external technology claim is used to settle a product decision.

| Technology / concern | Status and purpose in ChainOps | Owners / boundary | Operational implications / open choice | Evidence |
| --- | --- | --- | --- | --- |
| Solidity and EVM | SPEC-CONFIRMED contract source/execution target | M1 build; M2 deploy; M3 runtime; M4 scan | Other languages and arbitrary networks excluded | §1 p1 |
| GitHub App | SPEC-CONFIRMED install-specific source access, installation ID, short-lived checkout token | M1; M5 integration shell | No personal tokens/passwords stored; callback/webhook addresses per install | §§2,5.1,5.4 pp2,5–6 |
| GitHub webhooks | SPEC-CONFIRMED verified/deduplicated push trigger | M1 ingress | Single app webhook, branch filtering, quick response; laptop tunnel | §§2,5.3 pp2,6 |
| Docker / Compose | SPEC-CONFIRMED stack and fresh run containers | Runtime/M1 | Worker Docker access; resource limits and unconditional cleanup | §§2,5.4 pp2,6–7 |
| PostgreSQL | SPEC-CONFIRMED application records and queue | All data owners; M1 queue | No extra queue service; SQL schema/migrations/indexes unspecified | §§2,5.7,11 pp2,8,20–22 |
| pg-boss | DECIDED 2 Dec 2026 (owner): PostgreSQL queue with pg-boss; Redis/BullMQ not used | M1 shared jobs (Trishan) | Retries, leases and idempotency keys via pg-boss; current releases need Node 22.12+ and PostgreSQL 13+ (checked 2 Dec 2026) — pin a version; a polling worker may keep a Neon compute awake (Neon vs Compose `postgres` still OPEN, Q-09) (Updated Dec 2026 — CF-03, E-0246; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) | §5.7 p8; §12 p22 |
| Node in run image | SPEC-CONFIRMED; default pipeline Node version 20 LTS | M1 build | Run configuration snapshot and tool-version record; not proof API is Node | §§5.2,5.4 pp5–6 |
| Hardhat | SPEC-CONFIRMED framework, compile/test defaults and Local chain | M1,M2,M3 | Local chain reset behavior; source configuration still validated | §§2,5.2–5.4 pp2,5–6 |
| Slither | SPEC-CONFIRMED exact-commit analysis in same run container | M4 integration in M1 runner | Failure/timeout is scan failure and Execution error | §8.1 p15 |
| Local Hardhat / Sepolia | SPEC-CONFIRMED supported environments | M1 environment; M2 transaction; M3 monitoring | Local 1 / Sepolia 2 deployment confirmations; test ETH only | §§5.6,6.1,10.1 pp7–8,19 |
| EVM RPC | SPEC-CONFIRMED chain communication | M2,M3 using M1 environment config | Secret URL, funding/gas/receipt/log queries; alternative endpoint when configured | §§5.6,6.3,7.1 pp7,9–10 |
| SHA-256 | SPEC-CONFIRMED artifact fingerprint | M1 writes; M2 rechecks; M4 review | Fingerprint mismatch blocks signing | §§5.5,6.3 pp7–9 |
| React / Vite | Supporting CONTRIBUTING.md names these, but final PDF does not finalize frontend libraries. **Historical:** the current working frontend choice is Next.js (C-08) | Frontend across M1–M5 (Updated Dec 2026 — RC-14, E-0247; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) | Supporting repository policy does not override final open decisions; actual code not inspected | CONTRIBUTING.md introduction/§8; PDF §12 p22 |
| TypeScript / NestJS / API Node | NestJS is the current working backend choice, not finalized (C-08, DEC-M1-001); Node backend implied by the pg-boss decision | API/worker (Updated Dec 2026 — RC-14, E-0248; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) | Backend language/framework determines queue adapter | PDF §12 p22; CONTRIBUTING.md introduction/§8 |
| Next.js | Current working frontend choice, not finalized (C-08, 26 Nov 2026) | Frontend across M1–M5 | No SvelteKit anywhere | Merged context §4 (Dec 2026) |
| PostgreSQL hosting | Neon in current use; Neon vs the Compose `postgres` container OPEN (Q-09) | Platform | Choose before the hosted instance | Merged context §3–4 (Dec 2026) |
| Toolchain scope | Hardhat only for now (C-21); Foundry not in scope | M1 | — | Merged context §4 (Dec 2026) |
| RPC client / ORM / UI library / live transport | UNRESOLVED | Appropriate owners | Do not assume ethers, viem, Prisma, WebSockets or Socket.IO | Not finalized in PDF |
| Wallet encryption algorithm | UNRESOLVED; AES-GCM is PROPOSED | M1 key storage/signing | Key/master-key handling needs agreed design | §12 p22 |
| Email provider | Later phase decision | M5 | Password reset still requires secure reset-link delivery now; notification email is later | §9.2 p17; §§9.7,12 pp18,22 |
| License | UNRESOLVED: MIT, Apache-2.0 or AGPL | Project governance | Do not label product license chosen | §12 p22 |

Redis, BullMQ, Kafka, Kubernetes, extra broker services and a five-microservice architecture are not part of this confirmed baseline. Earlier proposals mentioning them are historical, not final stack decisions. Contract upgrade tooling and AI assistant infrastructure belong outside current scope (§1 pp1–2).
