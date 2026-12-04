# Hosting Outline — Oracle VPS

**Purpose:** enough of a plan to set up and recover the team-hosted ChainOps instance; not an operations manual.
**Scope:** the Oracle VPS, Compose services in hosted mode, Caddy and TLS, the database on the VPS, artifact storage, backups and restore, idle reclaim, open facts F-1/F-2/F-6. Not in scope: the rootless Docker daemon for runs and the sandbox network (ADR-015 — referenced only); Neon dev/demo usage (ADR-008).
**Read with:** ADR-012 (decisions), ADR-011 (images, Compose), ADR-015 (run sandbox), ADR-016 (keys), ADR-009 (configuration), `Configuration-List.md`.

Terms: **VPS** = the owner's Oracle Cloud virtual machine. **Pay-As-You-Go (PAYG)** = Oracle account type with a card on file; Always Free resources stay free. **Caddy** = the reverse proxy that serves HTTPS and forwards to `web`/`api`. **Idle reclaim** = Oracle taking back an Always Free VM that looks idle for 7 days. **age** = a small file-encryption tool used for backups.

## 1. Facts still open (do not block)

| ID | Question | Placeholder | Design answer until known |
|---|---|---|---|
| F-1 | `uname -m`, `uname -r`, `stat -fc %T /sys/fs/cgroup` | `<VPS_ARCH>`, `<VPS_KERNEL>` | All images multi-arch (amd64 + arm64). cgroup v2 required for run limits (ADR-015 rule 3.5). |
| F-2 | VPS shape (OCPU / GB) | `<VPS_SHAPE>` | ASSUMPTION: Ampere A1 (arm64), up to 2 OCPU / 12 GB. If it is the 1 GB AMD micro: re-plan hosting. Run limits rechecked after F-2 (Gate1 OQ-13). |
| F-6 | Domain name | `<HOSTED_DOMAIN>` | Hosted testing with GitHub webhooks waits for a domain. |

## 2. Layout on the VPS

```
Internet ──443/80──▶ caddy ──/api/*──▶ api:3001 ─┐
                          └─────────▶ web:3000    │  Compose network (internal)
                                     worker:3002 ◀┘  (nudge, health; never published)
                                     postgres:5432   (PostgreSQL 18, DB_PROFILE=standard)
                                     hardhat-node:8545 (never published)
worker ──▶ run-docker-proxy ──▶ rootless run daemon (user chainops-runner) ──▶ run containers   [ADR-015]
```

- Platform services (`caddy`, `web`, `api`, `worker`, `postgres`, `hardhat-node`, `migrate`) run on the normal Docker daemon from `compose.yaml` + `compose.hosted.yaml`, images pinned by digest.
- Run containers run on a **separate rootless Docker daemon** behind a socket proxy — decided and specified in **ADR-015**; not repeated here.
- Volumes: `pgdata` (PostgreSQL), `chainops-storage` (artifacts and logs, `CHAINOPS_STORAGE_DIR`), `caddy-data` (certificates). All on the VPS block volume.

## 3. Setup steps (outline; script in `infra/hosting/`, Phase 4)

1. Oracle tenancy: upgrade to **Pay-As-You-Go**; create a **$1 budget alert** to the owner's email (Gate1 OQ-06). Use only Always Free shapes and storage.
2. Create the VM (Ampere A1 if available), Ubuntu LTS (ASSUMPTION), SSH key-only, no root login. Record F-1/F-2.
3. Network: Oracle security list and host firewall allow inbound 22 (from team IPs if practical), 80, 443 only. Turn off instance metadata v1 (IMDSv1).
4. Install Docker Engine + Compose plugin for the platform; install the rootless run daemon per ADR-015.
5. DNS: A/AAAA record `<HOSTED_DOMAIN>` → VPS public IP.
6. Copy `.env` (generated on the owner's machine with `pnpm chainops:init`, `CHAINOPS_INSTALL_PROFILE=hosted`), owner root, mode 600. Hosted defaults: `CHAINOPS_SIGNUP_MODE=invite`, `CHAINOPS_EMAIL_VERIFICATION=true`, `CHAINOPS_RUN_CONCURRENCY=1`, `CHAINOPS_RUNS_PER_ORG_PER_DAY=20`, `CHAINOPS_EMAIL_TRANSPORT=smtp` (provider OPEN, OQ-18).
7. `docker compose -f compose.yaml -f compose.hosted.yaml up -d`; `migrate` runs first.
8. Open `https://<HOSTED_DOMAIN>/setup` with `<CHAINOPS_SETUP_TOKEN>`; create the GitHub App (webhook URL `https://<HOSTED_DOMAIN>/api/v1/webhooks/github`). Then remove `CHAINOPS_SETUP_TOKEN` from `.env` and restart `api`.
9. Install backups (section 6) and run the first restore drill before the first public demo.

## 4. Caddy and TLS (ADR-012 rules 6–9)
- `caddy:2-alpine`; automatic HTTPS (issue + renew certificates; HTTP → HTTPS redirect); `CHAINOPS_ACME_EMAIL` as contact.
- Routes: `/api/*` → `api:3001`; everything else → `web:3000`. Adds `X-Request-Id`. Headers: HSTS, `nosniff`, `Referrer-Policy`.
- Body-size limit on `/api/v1/webhooks/github` set with ADR-018's value.
- Only Caddy publishes ports.

## 5. Database and storage
- Compose `postgres:18-alpine`, `DB_PROFILE=standard`; connection settings and DB roles per ADR-006.
- Artifacts: `ArtifactStore` filesystem adapter; `artifacts/<projectId>/<sha256-hex>`; logs `logs/<projectId>/<runId>/<stage>.log`; immutable after write; kept for the life of the project (Gate1 OQ-09, OQ-30).
- Disk warning at 70 % (`storage.disk_high` log event). Object-storage adapter is "later, if needed".

## 6. Backups and restore (ADR-012 rules 16–20)

| What | How | When | Keep |
|---|---|---|---|
| PostgreSQL | `pg_dump --format=custom` → `age` encrypt (owner's public key) → OCI Object Storage bucket | nightly | 14 daily + 8 weekly (ASSUMPTION) |
| Artifacts + logs | incremental sync of `chainops-storage`, encrypted | nightly | mirror |
| `.env` (root keys, setup token, DB password) | owner's password manager + one sealed offline copy | on every change | always — **never** in the backup bucket |
| Caddy certificates | not backed up (re-issued automatically) | — | — |

Restore drill: before the first public demo and once per semester — new scratch VM or local Compose, restore dump + storage + `.env`, run the smoke test (sign in, open ChainVault, view run #128 evidence).

## 7. Idle reclaim
- Oracle may reclaim an Always Free VM idle for 7 days (CPU p95 < 20 %, network < 20 %, memory < 20 % on A1). A quiet ChainOps host could match.
- Decision: PAYG tenancy (ASSUMPTION: reclaim targets Always Free tenancies only; Oracle's page does not say) **plus** the rebuild script and backups, so a lost VM is rebuilt in hours (Gate1 OQ-06).
- No artificial load.

## 8. Rules

### HOST-01 — Only Caddy publishes ports on the VPS.
✅
```yaml
caddy: { ports: ["80:80", "443:443"] }
postgres: {}   # no ports
```
❌
```yaml
postgres: { ports: ["5432:5432"] }
```
Why: the database, worker and Hardhat node must not be reachable from the internet. — ADR-012 rule 9

### HOST-02 — Hosted images are pinned by digest.
✅
```yaml
image: ghcr.io/<GITHUB_OWNER>/chainops-app@sha256:<DIGEST>
```
❌
```yaml
image: ghcr.io/<GITHUB_OWNER>/chainops-app:latest
```
Why: the same bytes that passed CI run in production; rollback is exact. — ADR-011 rule 12

### HOST-03 — Backups leave the VPS encrypted, and keys are never stored with them.
✅
```
pg_dump … | age -r <AGE_PUBLIC_KEY> > db.dump.age   # .env kept in the password manager
```
❌
```
upload db.dump and .env to the same bucket
```
Why: a leaked bucket must not reveal wallets or App secrets. — ADR-012 rules 16–18

### HOST-04 — `.env` on the VPS is root-owned with mode 600, and the setup token is removed after setup.
✅
```
-rw------- root root .env
```
❌
```
-rw-r--r-- ubuntu ubuntu .env   # readable by the runner user
```
Why: an escaped run lands as `chainops-runner` and must not read secrets. — ADR-015 rule 3.4, ADR-016

### HOST-05 — Never point the hosted instance at a Neon database.
✅
```
DB_PROFILE=standard  DATABASE_URL=postgresql://…@postgres:5432/chainops
```
❌
```
DATABASE_URL=postgresql://…neon.tech/…   # 24/7 monitoring exhausts 100 CU-h by mid-month
```
Why: Gate1 OQ-04. — ADR-012 rule 10, ADR-008
