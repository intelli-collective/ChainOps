# ADR-021 — Audit integrity and untrusted-input handling

Status: Accepted (owner, 2026-12-03, Gate 1). No OPEN parts. (Audit retention on organization deletion follows OQ-25 / ADR-024: history is kept.)

Terms used here:
- **Append-only**: rows can be added and read, never changed or deleted.
- **DB role**: a PostgreSQL login with its own rights. The **migrator** role owns tables and runs migrations; the **app** role is what api and worker use.
- **Redaction**: removing secret values before something is logged or stored.
- **Untrusted input**: any data that came from a repository, a run container, a user form or an outside service.
- **CSV injection**: a spreadsheet cell starting with `=`, `+`, `-` or `@` that a spreadsheet program runs as a formula.
- **SSRF** (server-side request forgery): tricking the server into calling an address the attacker chooses, such as an internal service or the cloud metadata service.
- **CSP** (Content Security Policy): a browser header that limits which scripts a page may run.

## Context

- Requirements: FR-M5-018, FR-M5-079, FR-M5-080 (one shared audit table/function), NFR-006, NFR-010, NFR-011, NFR-018, NFR-020; FR-M1-010, FR-M1-042, FR-M1-043, FR-M1-052, FR-M1-059/062/063; FR-M2-010…012, FR-M2-030; FR-M3-013, FR-M3-024, FR-M3-038; FR-M4-001…005; FR-M5-087; BR-015; DEC-M5-010, DEC-M5-011, DEC-M3-013.
- Security-Architecture: "Evidence — one shared audit function/table"; "XSS or secret leakage in source/logs — treat source/log output as untrusted text; redact on storage/streaming and exports".
- Gate 1: OQ-04 (hosted DB = Compose PostgreSQL 18 on the VPS; Neon for dev/demo); OQ-25 (delete = tombstone, history kept); OQ-38 (audit catalogue additions, in ADR-028); OQ-08 (viem) [Gate1, 2026-12-03]. DB role convention: ADR-006.

## Decision

### 1. Append-only audit (IMP-S-040)
1.1 `audit_events` is owned by the **migrator** role (`chainops_migrator`). The **app** role (`chainops_app`) gets `INSERT, SELECT` only — no `UPDATE`, `DELETE` or `TRUNCATE` (role set-up in ADR-006).
1.2 A trigger raises an error on `UPDATE` or `DELETE` of `audit_events` (second guard, also against migrator mistakes in app code paths).
1.3 Writes go only through M5's `recordAudit(...)` (envelope and transaction rules in ADR-028 / IMP-C-010, IMP-C-011).
1.4 Project and organization deletion are tombstones (OQ-25), so audit rows are **kept**. Any later pseudonymization runs as a migrator-role procedure, never through the app role.
1.5 A hash chain (each row stores the hash of the previous one) is LATER (trigger: a need for tamper evidence in the release report).

### 2. What is never logged, and redaction (IMP-S-041)
2.1 Never in app logs, audit `details`, notifications, error messages or API responses: passwords and hashes; session, reset, verification and invitation tokens; cookies; `Authorization` headers; private keys; RPC URLs (log the host only); build-secret values; GitHub tokens, PEM, webhook secret, client secret; root keys; `DATABASE_URL`; `CHAINOPS_SETUP_TOKEN`.
2.2 Logger redaction paths are configured **once**, centrally (ADR-009). Request-body logging is off by default.
2.3 Audit `details` accepts only a **typed schema per event type** — never a free-form request body.
2.4 Run logs are masked by the run masker (ADR-015 rule 9) before storage.

### 3. Artifacts, ABIs and constructor arguments (IMP-S-042)
3.1 Artifact JSON pulled from a run is parsed with a size limit and validated with a schema (zod, ADR-002):
   - ABI entries of known types only; names match `^[A-Za-z_$][A-Za-z0-9_$]{0,63}$`; at most 500 entries; nesting depth ≤ 8.
   - Bytecode is hex only, with a size cap. Creation code larger than the EVM initcode limit is refused at deploy (ASSUMPTION: EIP-3860's 49,152 bytes; not re-checked).
3.2 Constructor values are validated per type (address checksum, integer range, `bytes` length, array length ≤ 256) and encoded **only** by viem's ABI encoder.
3.3 Contract and function names are shown as text only.

### 4. Repository files and Slither output (IMP-S-043)
4.1 The api and worker **never `require`, `import` or evaluate** any repository file (including `hardhat.config.*`). Repository code runs only inside the run container.
4.2 Slither runs with `--json <file>`. The worker pulls that file (≤ 20 MB), validates it against a schema, and treats every string as text. File paths are normalized to repo-relative and are never used to open files on the worker.
4.3 Missing, invalid or oversized Slither output → scan failure → **Execution error**. Never "0 findings".
4.4 Residual accepted: repo code from Build/Test can change build-info or Slither inputs in the same container (ADR-015 rule 4). The evidence describes what the repository's own toolchain produced; the platform stays protected.

### 5. Rendering, CSV and headers (IMP-S-044)
5.1 **CSV:** one shared `toCsvCell()` helper. Quote every field; double embedded quotes; prefix `'` to cells starting with `=`, `+`, `-`, `@`, tab, CR, LF or their full-width forms.
5.2 **UI:** React escaping only. `dangerouslySetInnerHTML` is banned by a lint rule. Markdown (e.g. Slither descriptions) goes through a renderer with raw HTML disabled.
5.3 **Logs:** ANSI stripped at capture (ADR-015); shown as `<pre>` text.
5.4 **Links:** only `https:` (and `http:` for local explorers) from validated URLs; never `javascript:`. Explorer URLs are validated on save.
5.5 **Headers on hosted:** CSP without `unsafe-eval`, `frame-ancestors 'none'`, HSTS, `X-Content-Type-Options: nosniff`.

### 6. SSRF through RPC URLs (IMP-S-045)
6.1 One shared "safe RPC transport", used inside M1's RPC client factory (ADR-016 rule 5) for M1 Test connection, M2 broadcast and M3 watchers.
6.2 Sepolia RPC URLs (and any alternative RPC URL added after MVP, ADR-023 rule 8) must be `https:`. DNS is resolved and **private, loopback, link-local (incl. `169.254.169.254`), CGNAT, ULA (incl. `fd00:c1::a9fe:a9fe`) and unspecified addresses are refused at every connection**, not only at save (DNS rebinding).
6.3 No redirects; 10 s timeout; 1 MB response cap; `eth_chainId` must equal 11155111 on save and before every broadcast.
6.4 Local's URL is fixed to `http://hardhat-node:8545` and not editable (the one allowed private address).
6.5 Self-hosted only: `CHAINOPS_ALLOW_PRIVATE_RPC=true` allows a LAN node. Config validation refuses it on the hosted profile.

### 7. ChainOps's own supply chain (IMP-S-046)
7.1 Lockfile committed; frozen installs in CI and images.
7.2 Dependabot for npm, Docker, GitHub Actions and the runner's pip requirements, grouped, with a cooldown (3 days for version updates).
7.3 `npm audit --audit-level=critical` blocks CI. Third-party Actions pinned by commit SHA. Base images pinned by digest (ADR-011, ADR-015).
7.4 GitHub secret scanning with push protection on (ASSUMPTION: free for public repositories; F-5 repo visibility OPEN).

## Accepts
IMP-S-040, IMP-S-041, IMP-S-042, IMP-S-043, IMP-S-044, IMP-S-045, IMP-S-046

## Options considered
- Audit: app discipline only (not enforceable); hash chain now (complicates concurrent inserts — LATER).
- Logging: free-form logging plus review (error-prone).
- Artifacts: trust compiler output (it comes from an untrusted container).
- Slither: parse text output (fragile, ambiguous).
- Rendering: per-screen escaping (many chances to miss one).
- RPC: format validation only (lets "Test connection" probe internal services and metadata).
- Supply chain: Renovate (another app to install); manual updates (drift).

## Consequences
- Positive: a buggy or compromised app connection cannot edit history; crafted artifacts, ABIs, Slither output or URLs cannot run code on the platform or in users' browsers; one helper per concern.
- Negative: strict schemas may reject unusual but valid compiler output (fix by widening the schema, never by bypassing it); the two-role DB set-up is needed from the first migration.
- Follow-ups: hash chain (LATER); allow-list review of schemas after the first real repositories.

## Security notes
- Residual: migrator-level DB access can still edit audit rows; Excel can misbehave after a user re-saves a CSV; self-hosters who enable private RPC; a zero-day in a pinned dependency.
- Logs and stored output are always treated as untrusted text, even after masking.

## Verification
- DB test: the app role's `UPDATE`/`DELETE`/`TRUNCATE` on `audit_events` fail; the trigger blocks updates.
- e2e log grep: seeded fake secrets never appear in logs, audit rows, notifications, API responses or job payloads.
- Fixtures: ABI with a 10,000-entry list, script-like names, deep nesting → rejected; Slither JSON missing/oversized/invalid → Execution error; log with `<script>` and ANSI codes renders inert; CSV cell `=HYPERLINK(...)` exported as text.
- SSRF tests: RPC URLs resolving to `127.0.0.1`, `10.0.0.1`, `169.254.169.254`, `[fd00:c1::a9fe:a9fe]`, a redirect, and a DNS name that changes answer between save and use → all refused.
- CI: Dependabot config present; audit gate fails on a seeded critical advisory.

## Sources
(checked 2026-12-02; reused from P1-Security)
- Neon/PostgreSQL limited roles with `GRANT … ON ALL TABLES IN SCHEMA`: https://neon.com/docs/manage/database-access
- CSV injection: https://community.owasp.org/attacks/CSV_Injection
- Dependabot options (cooldown, grouping): https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference
- Oracle metadata addresses: https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/gettingmetadata.htm
