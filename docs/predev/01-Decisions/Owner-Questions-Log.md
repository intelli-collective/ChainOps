# Gate 1 — Owner Questions

**Status:** Gate 1 answered 3 Dec 2026 (see the answers table at the end). Still open: F-1…F-6, OQ-18 provider, RCR-09.
**How to answer:** reply per question with "OK" (accept the recommendation), a letter, or your own answer. Anything you skip in Round 1 stays OPEN. Round 2 can be answered now or after Round 1.
**Source items:** each question lists the discovery items it merges (`discovery/P1-*.md`). Full options and trade-offs are there.

Labels: **DECIDED** = already fixed by owner sources · **PROPOSED** = our recommendation · **ASSUMPTION** = unverified, with what changes if wrong.

---

## Part 0 — Facts we need from you (not decisions)

| # | Fact | Why |
|---|---|---|
| F-1 | Output of `uname -m`, `uname -r` and `stat -fc %T /sys/fs/cgroup` on the Oracle VPS | CPU architecture (arm64 vs x86_64), kernel version (gVisor needs ≥ 5.6) and cgroup v2 (rootless Docker limits only work with cgroup v2). We had no shell on the VPS |
| F-2 | VPS shape: Ampere A1 (how many OCPU / GB)? | If it is the 1 GB AMD micro, the hosted plan doesn't fit and must be redone |
| F-3 | Academic deadlines and demo milestones | Build order and sprint plan |
| F-4 | Who approves at Gate 2 and Gate 3 (you alone, or all five owners)? | Contract reviews need both owners |
| F-5 | Repository name, and is it public from day one? | Licence file, free CI minutes and free arm64 runners depend on it |
| F-6 | Hosted domain name (or "none yet") | TLS, GitHub App callback URLs, email sender domain |

---

## Round 1 — 27 decisions

### A. Stack and platform

**OQ-01 — Backend framework.** Confirm NestJS (current major 12, Express adapter; the worker runs the same code without an HTTP server)?
Options: A) NestJS · B) plain Fastify · C) plain Express.
**Recommendation: A.** Nest's modules, dependency injection and guards map directly to M1–M5 and to one shared permission guard. With five AI agents, a framework that fixes the structure prevents five different structures. *(IMP-X-009)*

**OQ-02 — Frontend framework.** Confirm Next.js (current major 16, App Router)?
Options: A) Next.js · B) React + Vite single-page app.
**Recommendation: A**, with one rule: no business writes in Next.js server actions. Every write goes through the Nest API, so authorization stays in one place. *(IMP-X-015)*

**OQ-03 — Database access library (ORM) and migrations.**
Options: A) Drizzle · B) Prisma · C) TypeORM · D) Kysely + hand-written SQL.
**Recommendation: A, Drizzle**, pinned to an exact 1.0 release-candidate version. Its per-migration folders avoid merge conflicts between five people. It has `FOR UPDATE SKIP LOCKED` built in, and pg-boss can join its transactions. Fallback if the week-1 spike fails: Drizzle 0.45 with a "one migration PR at a time" rule. *Sub-question:* is a pinned release candidate acceptable, or stable releases only? *(IMP-X-019)*

**OQ-04 — ⚠ Hosted database vs the Neon free budget (reopens part of a DECIDED item).**
DECIDED 2 Dec: the hosted instance's database stays on Neon Free. But Neon Free gives **100 compute-hours per month**, and the database only sleeps after 5 minutes with no queries. A hosted instance that monitors contracts 24/7 keeps it awake: about 180 hours a month. **The database would be suspended around day 17 of every month.** [Neon plans page, checked 2 Dec 2026]
Options:
A) The hosted instance uses the Compose `postgres` on the VPS, with nightly off-site backups. Neon Free stays the team's shared dev/demo database. Still free.
B) Keep the hosted instance on Neon and accept that monitoring stops when the budget runs out. This breaks the 24/7 monitoring requirements (RCR).
C) Keep Neon and redesign monitoring to touch the database rarely (OQ-05 B). It's still close to the limit and fragile.
**Recommendation: A.** Until you decide, all code supports both through one `DATABASE_URL` and a `DB_PROFILE=neon|standard` switch. *(IMP-X-027)*

**OQ-05 — Watcher polling design.** The requirements say each watcher polls through the job queue every 2 seconds (about 43,200 jobs per watcher per day).
Options: A) As written · B) one watcher loop inside the worker that polls the RPC on a timer (2 s Local, 12 s Sepolia, configurable), writes to the database only when it finds events, and saves its checkpoint at most every 30 minutes; pg-boss only starts, stops and recovers watchers · C) B, plus monitoring only on a schedule.
**Recommendation: B**, whatever you choose in OQ-04. It needs RCR-02 (FR-M3-012, AC-M3.2.F01-01, FR-M1-074). *(IMP-M3-001)*

**OQ-06 — Oracle idle reclaim.** Oracle may reclaim an Always Free VM that stays idle for 7 days (low CPU, network and memory use). A quiet ChainOps host could count as idle.
Options: A) Upgrade the tenancy to Pay-As-You-Go. Always Free resources stay free, but it needs a card on file; set a $1 budget alert · B) Size the VM so normal memory use stays above Oracle's 20% threshold · D) Accept the risk, and keep setup scripts and backups so the host can be rebuilt quickly.
**Recommendation: A + D** if you accept a card on file, otherwise **B + D**. ASSUMPTION: the reclaim rule targets Always Free tenancies only. Oracle's page doesn't say. *(IMP-X-054)*

**OQ-07 — Open-source licence (DEC-SYS-001).**
Options: A) MIT · B) Apache-2.0 · C) AGPL-3.0.
**Recommendation: B, Apache-2.0**: permissive, good for portfolios and reuse, and it adds a patent grant that MIT lacks. Choose AGPL-3.0 only if stopping closed hosted forks matters more to you than reuse. Slither (AGPL) runs as a separate program in the container and isn't linked into ChainOps (ASSUMPTION; this isn't legal advice). *(IMP-X-058)*

**OQ-08 — Blockchain client library** (OPEN in S-CTX §4). It's needed for wallet generation, signing, constructor encoding (M2) and event decoding (M3).
Options: A) viem (2.x) · B) ethers (6.x).
**Recommendation: A, viem**: TypeScript-first, with strong ABI typing for decoding events and encoding constructor arguments. Either is acceptable for security. Key randomness comes from Node's `crypto.randomBytes`, with the library used only for the address and signing. *(IMP-S-019)*

**OQ-09 — Artifact and log storage.**
Options: A) Files on a Docker volume on the VPS, behind an `ArtifactStore` interface, stored under their SHA-256 and backed up nightly · B) Object storage from day one · C) Inside PostgreSQL.
**Recommendation: A.** C would quickly fill Neon's storage. An object-storage adapter can come later if disk becomes the limit. *(IMP-X-057)*

### B. Security posture

**OQ-10 — Who can sign up on the hosted instance?** The requirements say "anyone signing up", but every sign-up can run code on your VPS.
Options: A) Open sign-up with quotas · B) invite-only on hosted (a setting: `open | invite | closed`), open on self-hosted · C) open, but an organization's runs stay off until the operator approves it.
**Recommendation: B for the demo period**, plus quotas in every mode: 1 concurrent run per host, 20 runs per organization per day, a kill switch, and email verification on hosted. Needs RCR-04 and RCR-05. *(IMP-S-015, IMP-S-036)*

**OQ-11 — How the worker controls Docker on the hosted VPS.**
Options: A) The normal Docker daemon through a socket proxy · B) a separate rootless Docker daemon, owned by an unprivileged user, only for run containers, reached through a socket proxy · C) B plus gVisor (an extra kernel sandbox).
**Recommendation: B now; add C if the week-1 spike shows acceptable speed** (within 2× of normal). With B, a container escape lands as an unprivileged user who can't read `.env` or the platform data. On laptops, Docker Desktop is used as-is, with the same container hardening. *(IMP-S-005)*

**OQ-12 — Network access inside runs.**
Options: A) Network on only during Build (`npm ci` + compile), then disconnected before Test, Slither and Cleanup. The platform services and the cloud metadata address are never reachable · B) A plus an allow-list proxy during Build · C) network on all the time.
**Recommendation: A now, B later if abuse appears.** You accept that tests can't fork a live network, and that gas-price lookups during tests fail (gas units are still reported). *(IMP-S-009)*

**OQ-13 — Run resource limits (DEC-M1-002).** Starting values, tuned by the week-1 spike, set per install in `.env`:

| | Local profile | Hosted profile |
|---|---|---|
| CPU / memory | 2 CPU / 4 GB | 1 CPU / 3 GB |
| Processes / workspace disk | 512 / 3 GB | 256 / 2 GB |
| Stage time limits | Checkout 2, Build 10, Test 10, Slither 10 min | same |
| Whole run | 30 min | 20 min |
| Logs | 5 MB per stage, 20 MB per run (truncated with a marker) | same |
| Artifacts | 50 MB per run | same |
| Concurrent runs | 2 | 1 |

Going over any limit ends the run as **Execution error**. No automatic retry once a run is Running; the queue may retry up to 3 times before it starts.
**Recommendation: accept as starting values.** *(IMP-M1-005, IMP-S-007; the two agents' values merged)*

**OQ-14 — Runner Node versions.** The requirements default to Node 20 LTS, which reached end of life on 30 Apr 2026. Hardhat 3 needs Node ≥ 22.13.
**Recommendation:** one runner image per supported Node major (22, 24, 26), all built for amd64 and arm64, **default 24** (supported to Apr 2028; Node 22 ends Apr 2027, inside our project year). Needs RCR-01 (FR-M1-014). *(IMP-S-001)*

**OQ-15 — Encryption keys (DEC-M1-006).**
Options: A) One master key in `.env` · B) two root keys: `CHAINOPS_WALLET_KEY` (given to the worker only) and `CHAINOPS_DATA_KEY` (api + worker, for RPC URLs, build secrets and GitHub App secrets), with per-purpose subkeys derived through HKDF and AES-256-GCM encryption · C) full envelope encryption with per-row keys.
**Recommendation: B.** A bug in the API can never decrypt a deployer key, because the API never has the wallet key. Consequence: wallet generation runs as a worker job. *(IMP-S-016)*

**OQ-16 — Where the GitHub App secrets live.** The manifest flow returns the App ID, private key, webhook secret and client secret.
Options: A) Stored encrypted in the database (values set in `.env` override them) · B) shown once for the operator to paste into `.env`, then a restart.
**Recommendation: A**, with the setup page protected by a one-time `<CHAINOPS_SETUP_TOKEN>` from `.env`. Small RCR-03, because a package document says `.env` holds them. *(IMP-S-024)*

**OQ-17 — Sign-in sessions (DEC-M5-004).**
Options: A) Server-side sessions in PostgreSQL, using an opaque random cookie (`__Host-`, HttpOnly, Secure, SameSite=Lax), idle expiry 7 days, absolute expiry 30 days · B) JWT access + refresh tokens.
**Recommendation: A.** Sessions are easy to revoke, and roles are re-read on every request. Passwords use argon2id (OWASP parameters). Login-failure counters live in PostgreSQL (no Redis). *(IMP-S-029)*

**OQ-18 — Email for password reset and invitations (DEC-M5-005).**
**Recommendation:** one email interface with two transports: `console` (local; the link is written to the log) and `smtp` (hosted). For hosted, pick **Resend** (free: 100/day, 3,000/month) or **Brevo** (free: 300/day). Either needs SPF/DKIM records on your domain. *Your choice: Resend, Brevo, or decide later.* *(IMP-S-035)*

**OQ-19 — Org Owner/Admin "Yes\*" scope (DEC-M5-001).**
Options: A) Literal table: full settings, environments, wallets and policy rights in every project · B) only the explicit "Yes" rows · C) read-only access to every project in the organization, plus the explicit rows (create project, set roles, archive/restore, audit). Writes to settings, environments, wallets or policy need the PM role. An Owner/Admin can give themselves PM, which is explicit and audited.
**Recommendation: C.** "Require human approval", self-approval and the approver list stay PM-only in every option (DECIDED). *(IMP-S-039, IMP-C-008)*

### C. Governance (M4)

**OQ-20 — Approval states (DEC-M4-011).**
**Recommendation:** `approval_status` = Pending Approval | Approved | Rejected (empty, shown as "—", for runs that never enter approval) **plus** `approval_source` = Human | System.
- "Auto-approved (Local only)" = Approved + System. It stays in the Approvals list until a human decides.
- Gate rule: Local needs Approved (either source); Sepolia needs Approved with source Human.
- A human **may reject** an auto-approved run. It becomes Rejected and loses Local eligibility too (BR-007).
- Approval data lives in an M4-owned table, with no copy on `pipeline_runs`, so M4 is the single source.

*Sub-question:* with "Require human approval" off, is a **Review required** run also auto-approved? **Recommendation: no.** Review required always waits for a human. *(IMP-M4-001, IMP-D-018, IMP-C-022, IMP-C-023)*

**OQ-21 — Reevaluating pending runs on policy save.**
**Recommendation:** run it synchronously inside the save, so there is no window in which a now-blocked run can be approved. Each reevaluation adds a new evaluation record and keeps the old one. A newly blocked run leaves the queue. Its M1 outcome stays **Passed**, because outcomes never change (BR-003), and screens show M4's current decision next to it. *(IMP-C-025)*

**OQ-22 — Policy version binding and the default policy (DEC-M4-004).**
**Recommendation:**
- A run is evaluated against the policy version current when its Policy stage starts.
- Rule precedence: Blocked > Review required > Allowed.
- Default policy v1 for every new project: block on High findings, Review required on Medium, "Require human approval" on.
- Finding severities are Slither's own levels (High, Medium, Low, Informational, Optimization). Figma's "critical" has no Slither equivalent and becomes a design-sync item.

*(IMP-M4-003, IMP-M4-004)*

**OQ-23 — Notify Developers on the run-approver list when a run waits for approval (DEC-M4-012)?**
**Recommendation: yes.** Needs RCR-06 on the wording of FR-M4-041 and FR-M5-071. *(IMP-M4-008)*

**OQ-24 — Out of MVP scope?** (a) An independent "Run security scan" outside a pipeline run (GAP-M4-003) · (b) a minimum 80% test coverage gate and fork-test evidence (GAP-M4-011).
**Recommendation: both out of MVP.** The Figma elements become design-sync items. Network-off tests (OQ-12) already rule out fork tests. *(IMP-M4-006, IMP-M4-007)*

### D. Lifecycle and data

**OQ-25 — Deleting a project or an organization (DEC-M5-003 blocks M5.4.F03; DEC-M5-014 cascade).**
**Recommendation:**
- **Project delete** is a tombstone. Only an archived project can be deleted (typed confirmation; PM, Owner or Admin). It disappears from every list and read. Runs, artifacts, Registry and audit are kept. Its wallet keys are destroyed.
- **Organization delete** follows the same pattern. It is refused while any deployment is Pending or Unknown. Otherwise every project is archived, then the organization is tombstoned and the GitHub installation link is removed.

Needs RCR-07, because FR-M5-092 says organization deletion "removes" projects. *(IMP-M5-002, IMP-M5-003, IMP-C-037)*

**OQ-26 — Contract Registry versions (DEC-M2-005).**
**Recommendation:** the system assigns v1, v2, … per family = (project, environment, contract name), so a Sepolia deployment never supersedes a Local one. A free-text label can be added later. *(IMP-M2-004)*

**OQ-27 — Repositories whose GitHub default branch isn't `main` (DEC-M1-009).**
**Recommendation:** the release branch is always `main` (DECIDED 30 Nov). The repository picker checks that `main` exists and blocks project creation with a clear message if it doesn't. *(IMP-M1-007)*

---

## Round 2 — 13 decisions (answer now or after Round 1)

| ID | Question | Recommendation | Items |
|---|---|---|---|
| OQ-28 | Which outcomes send "Run failed", and how is a GitHub pusher matched to a ChainOps user? (DEC-M1-017) | Compile failed, Test failed, Execution error, Policy blocked. Match the pusher's email to a **current project member**; if no match, no personal notification. Manual runs notify the starter | IMP-M1-009, IMP-C-016 |
| OQ-29 | Replace a Sepolia key while a deployment is Pending or Unknown? (DEC-M1-018) | Refused. The old key is kept encrypted as "retired" (never deleted) so Unknown attempts can still be reconciled | IMP-M1-010, IMP-S-020 |
| OQ-30 | Artifact fingerprint, Kind rule, retention (DEC-M1-013) | SHA-256 of the exact stored artifact file. Test only if under `test/`, `contracts/test/`, `contracts/mocks/` or named `*Mock*`, otherwise Deployable (override list later). Keep files for the life of the project | IMP-M1-006 |
| OQ-31 | Build variables: who manages them, and when are values read? (DEC-M1-015) | PM and Developer (like pipeline config). Secrets are write-only. Values are read when the run starts, and the run records names, not values | IMP-M1-011 |
| OQ-32 | When does a deployment request become an attempt? Can attempts be edited or cancelled? (DEC-M2-009/012) | Preflight runs on "Deploy now"; failures store nothing. Passing creates the attempt. No edit and no cancel in MVP. A worker re-check failure ends the attempt as Failed "Blocked before signing" | IMP-M2-002 |
| OQ-33 | What happens to a watcher when its contract is Superseded? | It pauses automatically (reason "Superseded"), can be resumed, and the new version gets its own watcher | IMP-M3-003 |
| OQ-34 | Transaction-based alert rules (DEC-M3-006, M3.6.F03 BLOCKED) | Collect direct transactions to the contract from blocks + receipts, only for watchers with a Transaction rule. Internal calls aren't covered, and the UI says so | IMP-M3-006 |
| OQ-35 | Finding identity, presence vs acknowledgement (DEC-M4-002/003) | Two dimensions: presence (New / Still present / Fixed, from complete `main` scans only) and an acknowledgement flag (PM, reversible, audited). A finding that comes back after Fixed becomes New, with a "reappeared" history entry | IMP-M4-005 |
| OQ-36 | Invitations (DEC-M5-006) | Pending → Accepted / Revoked / Expired (7 days). A copyable link, plus email when configured. Acceptance needs a signed-in user with the matching email | IMP-M5-001 |
| OQ-37 | What is a "release" for the report and dashboard? (DEC-M5-010) | One release = one Registry entry. The report is live with a "generated at" time and exports as printable HTML/PDF + JSON. Any project member can view it | IMP-M5-004 |
| OQ-38 | Audit event catalogue: add events missing from spec §10.3 (self-approval used, setting changed, approver list changed, auto-approval, archive/restore, ownership transfer, signing refused, key replaced) | Add them all | IMP-C-013 |
| OQ-39 | Notification catalogue gaps (when "Deployer balance low" fires; final deployment notifications) | Balance-low fires once when the balance drops below 0.02 ETH and resets after funding. Final deployment outcomes notify the deployer and the PMs | IMP-C-015 |
| OQ-40 | How the "both owners approve" rule for `packages/contracts` is enforced | A CODEOWNERS file to route review requests, plus a required CI check that both named owners approved. CODEOWNERS alone accepts any one owner | IMP-C-044 |

---

## Proceeding with the recommendation unless you object (routine NOW items)

These 164 NOW items have an obvious best answer and don't need your decision. They're listed by ID in `Decision-List.md`. The main ones:

- **Repository:** pnpm workspaces + Turborepo monorepo (`apps/web`, `apps/api` — the worker is a second entry point in `apps/api` (ADR-001/002), `packages/contracts`, `packages/api-client`, `packages/ui`, `packages/config`); module code in `apps/api/src/modules/<m1…m5>/`, other modules reachable only through `public/`. Node 24 LTS for ChainOps itself (pg-boss needs ≥ 22.12). TypeScript 6 strict, ESLint + Prettier, pre-commit formatting, a CI check on the PR title. Zod validates request bodies and job payloads.
- **Database:** UUID v7 primary keys (native `uuidv7()` in PostgreSQL 18); `timestamptz` in UTC; wei and block numbers stored as `numeric`/`bigint` and sent in JSON as **strings**; an archive flag rather than soft delete; one migrations folder with module-prefixed names; two database roles (migrator / app) so the audit table can be append-only.
- **API:** `/api/v1` prefix (closes G-13); project-scoped paths `/api/v1/projects/{projectId}/…`; RFC 9457 `problem+json` errors with a shared error-code catalogue; cursor pagination; an `Idempotency-Key` header on create commands; OpenAPI generated from Nest, plus a typed client for the frontend; the browser calls the API same-origin through `/api`.
- **Jobs:** pg-boss in its own schema, one instance per process, graceful shutdown. Jobs that must happen are added **inside the same database transaction** as the business write, so no separate outbox table is needed (spike confirms). Queue names `<module>.<verb-noun>`. Every job re-checks permissions and project state.
- **Cross-module calls:** synchronous calls through exported service interfaces only. No module reads another module's tables. M4 runs Slither through a narrow M1 "run sandbox" object and never touches Docker. The signer is reachable only from M2's worker (DI scope, a lint rule and a runtime state check). Nonces are serialized per chain ID + address. RPC URLs never leave M1.
- **Archive:** one M5 command, inside one transaction, checks M2 for Pending/Unknown attempts and cancels queued runs; follow-up jobs stop running containers and pause watchers.
- **Observability:** pino JSON logs with request/job correlation IDs and secret masking; liveness `/healthz` (no database call, so Neon can sleep) and a rate-limited readiness check.
- **Testing:** Vitest, Testcontainers PostgreSQL, Playwright, Hardhat fixtures, and seed data ChainOps Team / ChainVault / Escrow. Each acceptance criterion maps to at least one test.
- **Checkout:** the worker downloads the source tarball with a one-repository, read-only installation token, pushes it into the container and revokes the token. The token never enters the run container.
- **Webhooks:** HMAC-SHA256 over the raw body with a constant-time compare; deliveries deduplicated by `X-GitHub-Delivery` for 30 days.
- **Hosting:** Caddy reverse proxy with automatic TLS; all images built for amd64 + arm64 in GitHub Actions; nightly database and artifact backups.
- **Signer:** before signing it re-checks the persisted approval and its source, the chain ID, that the transaction is a contract creation, the artifact fingerprint and the nonce. The signed transaction is saved before broadcast.

## LATER backlog summary (90 items, in `discovery/P1-Modules.md` + IMP-D-014)

| Module | LATER items | Examples |
|---|---|---|
| M1 | 22 | run list filters, log viewer paging, Kind override list, stale-run detection UI |
| M2 | 16 | fee-field display, ABI widget coverage, explorer links, copy feedback |
| M3 | 21 | chart buckets/timezone, event search syntax, CSV columns, rule condition operators |
| M4 | 14 | findings trend charts, scan detail layout, severity display |
| M5 | 16 | dashboard cards, notification inbox paging, profile/account settings destinations |
| Shared | 1 | IMP-D-014 |

Plus the frontend foundation (design tokens, shared components), exact SQL and OpenAPI, all designed during development.

## Requirement Change Requests raised at this gate
See `Requirement-Change-Requests.md`: 9 RCRs (7 tied to the questions above), plus a separate **errata list** of stale passages the 2 Dec reconciliation missed. The errata need no decision, only an edit.

---

## Gate 1 answers — owner, 3 Dec 2026

| Q | Answer | Recorded result |
|---|---|---|
| OQ-01 | OK | **Accepted:** NestJS 12, Express adapter; worker = same code, no HTTP server |
| OQ-02 | OK | **Accepted:** Next.js 16 App Router; no business writes in server actions |
| OQ-03 | A, stable only | **Accepted:** Drizzle **0.45.x stable**, pinned exactly; no release candidates. Consequence: the "one migration PR at a time" rule applies (0.45 keeps a single migration journal, which conflicts when merged in parallel). Move to 1.0 only after GA, via a new ADR |
| OQ-04 | A | **Accepted:** hosted instance uses the Compose `postgres` on the VPS with nightly off-site backups; Neon Free = team dev/demo. Supersedes S-DEC2 §3a "database stays on Neon" for the hosted instance only |
| OQ-05 | B | **Accepted:** watcher loop in the worker; DB writes only on events/checkpoints. RCR-02 accepted |
| OQ-06 | A+D | **Accepted:** Pay-As-You-Go tenancy with a budget alert; rebuild scripts + backups |
| OQ-07 | B | **Accepted:** Apache-2.0 (`LICENSE` + `NOTICE` in the first commit). Closes DEC-SYS-001 |
| OQ-08 | A | **Accepted:** viem 2.x |
| OQ-09 | A | **Accepted:** `ArtifactStore` on a VPS Docker volume, content-addressed, backed up nightly |
| OQ-10 | B | **Accepted:** sign-up mode `open/invite/closed`, hosted = invite; quotas; email verification on hosted. RCR-04, RCR-05 accepted |
| OQ-11 | B | **Accepted:** separate rootless Docker daemon for run containers, behind a socket proxy; gVisor only if a later decision adds it |
| OQ-12 | A | **Accepted:** network only during Build; never to platform services or metadata |
| OQ-13 | OK | **Accepted as starting values**; **recheck after F-2** (VPS shape) |
| OQ-14 | OK | **Accepted:** runner images Node 22/24/26, default 24. RCR-01 accepted |
| OQ-15 | B | **Accepted:** two root keys; wallet key in the worker only; HKDF + AES-256-GCM |
| OQ-16 | A | **Accepted:** App secrets encrypted in the DB; setup token. RCR-03 accepted |
| OQ-17 | A | **Accepted:** server-side PostgreSQL sessions, `__Host-` cookie, argon2id |
| OQ-18 | Decide later | **OPEN (safe default approved):** `EmailSender` with `console` + `smtp` transports; hosted provider chosen later |
| OQ-19 | C, with a note | **Accepted: C.** Governance settings (self-approval option, run-approver list, "Require human approval") stay **PM only**: CONFLICT-2 resolved 3 Dec in favour of the recorded 30 Nov decisions and S-DEC2 §2. Listed Developers approve/reject runs only |
| OQ-20 | OK + filter | **Accepted:** status Pending Approval/Approved/Rejected + source Human/System; auto-approved runs get **their own filter ("Auto-approved — Local only")**, not part of Pending; a human may reject them; Review required never auto-approves |
| OQ-21 | OK | **Accepted** |
| OQ-22 | OK | **Accepted:** bind at Policy-stage start; Blocked > Review > Allowed; default v1 = block High, review Medium, human approval on; Slither severities |
| OQ-23 | OK | **Accepted.** RCR-06 accepted |
| OQ-24 | OK | **Accepted:** independent rescan, 80% coverage gate and fork tests out of MVP |
| OQ-25 | OK | **Accepted:** project delete = tombstone of an archived project; org delete auto-archives every project, then tombstones (refused while any deployment is Pending/Unknown). RCR-07, RCR-08 accepted |
| OQ-26 | OK | **Accepted** |
| OQ-27 | OK | **Accepted** |
| OQ-28–31 | OK | **Accepted** |
| OQ-32 | Not OK → confirmed | **CONFLICT-1 resolved 3 Dec: keep one run approval (F7-A stands; no Deployment Request approval).** OQ-32 = original recommendation: preflight on "Deploy now", failures store nothing, passing creates the attempt, no edit/cancel in MVP, a worker re-check failure ends it Failed "Blocked before signing" |
| OQ-33–37 | OK | **Accepted** |
| OQ-38 | OK + more | **Accepted**, plus events: governance setting changed, invitation sent/resent/revoked. The deployment-approval events are **dropped** (CONFLICT-1 kept one run approval) |
| OQ-39 | OK | **Accepted** |
| OQ-40 | OK | **Accepted** |
| F-1 | Given 4 Dec | **aarch64** (ARM, Ampere A1), kernel 7.0.0-1013-oracle, **cgroup v2**, Ubuntu 24.04.4 LTS |
| F-2 | Given 4 Dec | **2 OCPU, ~12 GB RAM**, 44 GB disk **94.9% full** (owner can expand to 200 GB, the Always Free total; **must be done before hosting**). OQ-13 hosted limits confirmed as they are. Reboot + updates pending on the VPS. First phases are developed locally; a localhost demo is an acceptable fallback |
| F-3 | Given 4 Dec | Deadline **14 Dec 2026** (what it is for: see the open question in NEXT-SESSION.md) |
| F-4 | Not given | OPEN; until answered, the owner who answers the gates approves them |
| F-5 | Given 4 Dec | Repository `intelli-collective/ChainOps`, **public**. Ignore old branches (old version); only `main` matters. The scaffold creates `dev` as the default branch (S-DEC2 §6) |
| F-6 | Given 4 Dec | **No domain yet.** Hosted TLS/domain deferred; local first |
| RCR-09 | Answered 4 Dec | Setting removed from MVP |
| RCR-09 | Not answered | **OPEN** |
