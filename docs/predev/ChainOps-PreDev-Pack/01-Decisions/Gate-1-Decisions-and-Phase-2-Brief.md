# Gate 1 outcome and Phase 2 brief (3 Dec 2026)

## 1. What is now DECIDED (owner, Gate 1, 3 Dec 2026)
Cite as **[Gate1 OQ-nn, 2026-12-03]**. Full answers: `01-Decisions/Owner-Questions-Log.md` (end table). Every routine NOW item in `Decision-List.md` with status "Proposed" is **accepted unless an owner answer changed it**. Cite routine ones as [Gate1 routine, IMP-…].

| Area | Decision |
|---|---|
| Backend | NestJS 12, Express adapter; worker = same codebase via `createApplicationContext` (OQ-01) |
| Frontend | Next.js 16 App Router; no business writes in server actions; browser → same-origin `/api` (OQ-02) |
| ORM | **Drizzle 0.45.x stable only**, exact pin, NO release candidates. Single migration journal → rule "one migration PR merged at a time; rebase and regenerate before merge"; `drizzle-kit check` in CI. Move to 1.0 only after GA via a new ADR (OQ-03) |
| Database | Hosted instance: Compose `postgres` (PostgreSQL 18) on the Oracle VPS, nightly off-site backups. Neon Free: team dev/demo only, separate Neon projects per purpose. `DATABASE_URL` + `DB_PROFILE=neon|standard`. No keep-alive job (S-DEC2) (OQ-04) |
| Watchers | Watcher loop inside the worker; RPC polling on a timer (2 s Local, 12 s Sepolia, configurable); DB writes only on events and checkpoints (≤ every 30 min); pg-boss starts/stops/recovers watchers. RCR-02 accepted (OQ-05) |
| Oracle | Pay-As-You-Go tenancy + $1 budget alert; rebuild scripts + backups (OQ-06) |
| Licence | Apache-2.0, `LICENSE` + `NOTICE` in first commit. Closes DEC-SYS-001 (OQ-07) |
| Chain library | viem 2.x; key randomness from Node `crypto.randomBytes` (OQ-08) |
| Artifacts/logs | `ArtifactStore` interface, filesystem adapter on a VPS Docker volume, content-addressed by SHA-256, nightly backup (OQ-09) |
| Hosted sign-up | `CHAINOPS_SIGNUP_MODE=open|invite|closed`, hosted = invite; quotas (1 concurrent run per host, 20 runs/org/day, kill switch); email verification on hosted. RCR-04/05 accepted (OQ-10) |
| Docker control | Separate rootless Docker daemon for run containers, behind a socket proxy; platform on the normal daemon; laptops use Docker Desktop with the same container hardening. gVisor not adopted (only via a later ADR) (OQ-11) |
| Run network | Network only during Build (install + compile); disconnected before Test/Slither/Cleanup; platform services and metadata (169.254.169.254, fd00:c1::a9fe:a9fe) never reachable (OQ-12) |
| Run limits | OQ-13 table (Local 2 CPU/4 GB/30 min; Hosted 1 CPU/3 GB/20 min; stage limits 2/10/10/10 min; logs 5 MB/stage, 20 MB/run; artifacts 50 MB/run; concurrency 2/1). Exceeding → Execution error. Starting values; **recheck after F-2** |
| Runner | One image per Node major 22/24/26, amd64+arm64, **default Node 24**. RCR-01 accepted (OQ-14) |
| Keys | Two roots: `CHAINOPS_WALLET_KEY` (worker only), `CHAINOPS_DATA_KEY` (api+worker); HKDF-SHA256 subkeys per purpose; AES-256-GCM; AAD bound to row id + purpose; versioned envelopes; wallet generation is a worker job (OQ-15) |
| GitHub App secrets | Encrypted in DB (data key, `github-app` purpose); `.env` overrides; setup protected by one-time `CHAINOPS_SETUP_TOKEN`. RCR-03 accepted (OQ-16) |
| Sessions | Server-side PostgreSQL sessions; opaque 32-byte cookie, `__Host-` HttpOnly Secure SameSite=Lax; idle 7 d / absolute 30 d; argon2id (OWASP params, `@node-rs/argon2`); login counters in PostgreSQL (OQ-17) |
| Email | OPEN provider (OQ-18 "decide later"). Approved safe default: `EmailSender` with `console` (local) and `smtp` (hosted) transports; send as a pg-boss job |
| Yes* scope | Option C: Org Owner/Admin read-only on all org projects + explicit matrix rows; writes to settings/environments/wallets/policy need the PM role (OQ-19) |
| Governance settings | **PM only**: self-approval option, run-approver list, "Require human approval". Listed Developers approve/reject runs only (confirmed 3 Dec; recorded 30 Nov + S-DEC2 §2) |
| Approval | **Exactly one approval, on the run; NO Deployment Request approval** (F7-A stands, confirmed 3 Dec). States: `approval_status` Pending Approval / Approved / Rejected (empty "—" if never entering approval) + `approval_source` Human / System. Auto-approved (Approved+System) = Local only, shown in **its own filter "Auto-approved — Local only"**, not in Pending. A human may approve it later (→ Sepolia-eligible, both records kept) or reject it (→ Rejected, loses Local). Review required never auto-approves. Approval data lives only in M4-owned tables (no copy on `pipeline_runs`) (OQ-20) |
| Reevaluation | Synchronous inside the policy save; new evaluation record each time; newly blocked runs leave the queue; M1 outcome stays Passed (OQ-21) |
| Policy | Bind at Policy-stage start; Blocked > Review required > Allowed; default v1 = block High, review Medium, human approval on; Slither severities High/Medium/Low/Informational/Optimization (OQ-22) |
| Notifications | Listed Developers also get "run waiting for approval". RCR-06 accepted (OQ-23) |
| Out of MVP | Independent rescan; 80% coverage gate; fork tests (OQ-24) |
| Delete | Project delete = tombstone of an archived project (typed confirmation; PM/Owner/Admin; hidden; history kept; wallet keys destroyed). Org delete = refused while any deployment is Pending/Unknown, else auto-archives all projects, then tombstones the org and removes the GitHub link. RCR-07/08 accepted (OQ-25) |
| Registry | System-assigned v1, v2… per family (project, environment, contract name) (OQ-26) |
| Branch | Release branch always `main`; repo picker blocks creation if `main` doesn't exist (OQ-27) |
| Run notifications | Run failed = Compile failed, Test failed, Execution error, Policy blocked; pusher matched by email to a current project member, else no personal notification; manual runs notify starter (OQ-28) |
| Key replacement | Refused while any attempt for that environment is Pending/Unknown; old key kept encrypted as "retired" (OQ-29) |
| Artifacts | SHA-256 of exact stored file bytes (lowercase hex); Kind path rule (test/, contracts/test/, contracts/mocks/, *Mock*, *.t.sol → Test only); empty bytecode not stored; retained for the life of the project (OQ-30) |
| Build variables | PM + Developer manage; secrets write-only; values read at Queued→Running; run records names only (OQ-31) |
| Deployment attempts | Preflight on "Deploy now"; failure stores nothing; success creates attempt (Pending) + audit + job; no edit, no cancel in MVP; worker re-check failure → Failed "Blocked before signing" (OQ-32, confirmed 3 Dec) |
| Superseded watchers | Auto-pause (reason "Superseded"), resumable; new version gets its own watcher (OQ-33) |
| Transaction rules | Direct transactions from blocks + receipts into an M3-owned table, only for watchers with a Transaction rule; internal calls not covered, UI says so (OQ-34) |
| Findings | Presence (New/Still present/Fixed from complete `main` scans) + separate acknowledgement flag (PM, reversible, audited); reappear → New + history (OQ-35) |
| Invitations | Pending → Accepted/Revoked/Expired (7 d); copyable link + email when configured; acceptance needs signed-in user with matching email (OQ-36) |
| Release | Release = one Registry entry; live report with "generated at"; HTML/PDF + JSON export; any project member (OQ-37) |
| Audit catalogue | Add: self-approval used, governance setting changed (self-approval option, approver list, human-approval toggle), auto-approval, archive/restore, ownership transfer, signing refused, transaction signed, key replaced, invitation sent/resent/revoked (OQ-38) |
| Notification catalogue | Balance-low fires once below 0.02 ETH, resets after funding; final deployment outcomes → deployer + PMs (OQ-39) |
| Contract changes | CODEOWNERS routes reviews + required CI check that both named owners approved (OQ-40) |

Still OPEN: F-1…F-6 (VPS `uname -m`/kernel/cgroup, VPS shape, deadlines, gate approvers, repo name/visibility, domain), OQ-18 provider, RCR-09. Design so these don't block: multi-arch images, placeholders like `<REPO_NAME>`, `<HOSTED_DOMAIN>`.

## 2. ADR numbering (fixed — use exactly these numbers and titles)

| ADR | Title | Main items | Writer |
|---|---|---|---|
| 001 | Repository, package manager, Node, TypeScript, lint and hooks | X-001…008 | P2-A |
| 002 | Backend: NestJS, module mapping, cross-module calls, validation, worker entry | X-009…014, C-001 (call style) | P2-A |
| 003 | Frontend: Next.js, route layout, API access, live updates | X-015…018 | P2-A |
| 004 | ORM and migrations: Drizzle 0.45, ownership, naming, schemas | X-019…021 | P2-A |
| 005 | IDs, time, numbers and chain identifiers; archive flag | X-022…026 | P2-A |
| 006 | Database hosting and connections: hosted Compose Postgres, Neon dev/demo, profiles, cold start, DB roles | X-027…029, S-040 (roles) | P2-A |
| 007 | API conventions | X-030…036 | P2-B |
| 008 | Jobs: pg-boss, polling budget, queues, retries, in-transaction enqueue, correlation, job authorization | X-037…043, C-002 | P2-B |
| 009 | Configuration, logging, health and metrics | X-044…046 | P2-B |
| 010 | Testing | X-047…049 | P2-B |
| 011 | CI, branch protection, images, Compose, contract-change rule | X-050…053, X-007, C-044 | P2-B |
| 012 | Hosting on the Oracle VPS: tenancy, reverse proxy/TLS, backups, artifact storage | X-054…057 | P2-B |
| 013 | Licence: Apache-2.0 | X-058 | P2-B |
| 014 | Blockchain client library: viem | S-019 (library part) | P2-B |
| 015 | Run sandbox: runner images, rootless Docker, hardening, limits, network, checkout, artifact extraction, cleanup | S-001…014 range (sandbox items) | P2-C |
| 016 | Secrets and keys: hierarchy, encryption, key generation, App secrets | S-016…019, S-024 | P2-C |
| 017 | Signing boundary, signer checks and nonce coordination | signing items + C-027…029 | P2-C |
| 018 | GitHub integration security: manifest flow, webhooks, installation tokens | GitHub items | P2-C |
| 019 | Authentication, sessions, email transport, sign-up mode | S-029…036, S-015 | P2-C |
| 020 | Authorization: permission service, Yes* scope, governance settings PM-only, archive blocking, job re-checks | S-037…039, C-005…008 | P2-C |
| 021 | Audit integrity and untrusted-input handling | S-040+ (audit/untrusted) | P2-C |
| 022 | Governance: one run approval, states and source, auto-approval, reevaluation, policy binding and default | M4-001…004, D-018, C-022…025 | P2-D |
| 023 | Monitoring runtime: watcher loop, lifecycle around the Registry, transaction collection | M3-001, M3-003, M3-006 (+ other M3 NOW) | P2-D |
| 024 | Project and organization lifecycle: archive orchestration, delete tombstones | M5-002, M5-003, C-036, C-037 | P2-D |
| 025 | Deployment lifecycle: attempt boundary, Registry versions, key replacement | M2-002, M2-004, M1-010, S-020 (+ other M2 NOW) | P2-D |
| 026 | Pipeline rules: release branch, artifact fingerprint/Kind/retention, build variables, run notifications | M1-006, M1-007, M1-009, M1-011, C-016 (+ other M1 NOW) | P2-D |
| 027 | Product rules: findings identity, invitations, releases | M4-005, M5-001, M5-004 (+ other M4/M5 NOW) | P2-D |
| 028 | Audit and notification event catalogue additions | C-013, C-015 | P2-D |

Every NOW item ID in `Decision-List.md` must be covered by exactly one ADR ("Accepts: IMP-…" list). The lead checks this.

## 3. ADR template (master prompt §6.2) — use exactly
```
# ADR-0xx — <title>
Status: Accepted (owner, 2026-12-03, Gate 1) | Accepted with OPEN parts (list them)
Context: requirements and constraints (FR/BR/AC/DEC IDs; S-CTX/S-DEC2 refs; Gate1 OQ refs)
Decision: exact choice, with versions and parameters (numbered rules an AI agent can follow)
Accepts: IMP-… (list every discovery item this ADR closes)
Options considered: … (why not)
Consequences: positive, negative, follow-ups (LATER items, spikes)
Security notes: …
Verification: how we'll confirm it (test, spike)
Sources: official docs checked (URL, version, date) — reuse the discovery files' citations; re-check only if unsure
```
Plain English, short sentences, define terms on first use. Label any remaining ASSUMPTION/OPEN. No secrets; placeholders only. Each ADR ≈ 1–3 pages.

## 4. Exact item assignment (each NOW item → exactly one writer; each writer puts it in exactly one of its ADRs)

| Writer | Items to accept in its ADRs |
|---|---|
| P2-A (ADR-001…006) | IMP-X-001…029; IMP-C-001, C-003, C-004 |
| P2-B (ADR-007…014) | IMP-X-030…058; IMP-C-002, C-030, C-043, C-044 |
| P2-C (ADR-015…021) | IMP-S-001…046 **except S-020**; IMP-C-005, C-006, C-007, C-008, C-009, C-026, C-027, C-028, C-029, C-033, C-034 |
| P2-D (ADR-022…028) | IMP-M1-001…012, M2-001…008, M3-001…008, M4-001…008, M5-001…006; IMP-D-018; IMP-S-020; IMP-C-010…025, C-031, C-032, C-035…C-042 |

Not in ADRs (accepted through Phase 3 documents instead): IMP-D-001…025 except D-018 → `03-Shared-Data/`; IMP-C-045 → errata list (lead).
LATER items stay in the backlog (Phase 4); an ADR may name LATER follow-ups but doesn't accept them.

## 5. Convention documents (02-Platform) — rules format
Each rule: number, one-line rule, **✅ correct** example (≤ 5 lines), **❌ incorrect** example (≤ 5 lines), "Why" in one line, ADR reference. Start each document with: purpose, scope, "Read with: ADR-…". An AI coding agent must be able to follow them without guessing.
