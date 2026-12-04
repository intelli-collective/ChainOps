# ADR-012 — Hosting on the Oracle VPS: tenancy, reverse proxy/TLS, backups, artifact storage

Status: Accepted (owner, 2026-12-03, Gate 1) — OQ-06 (tenancy), OQ-09 (artifact storage), OQ-04 (hosted database) and routine items [Gate1 routine, IMP-X-055, IMP-X-056]. Accepted with OPEN parts: F-1 (`uname -m`, kernel, cgroup version), F-2 (VPS shape), F-6 (domain). Placeholders: `<HOSTED_DOMAIN>`, `<VPS_ARCH>`, `<VPS_SHAPE>`.

Terms used here:
- **VPS**: the owner's Oracle Cloud virtual machine that runs the hosted instance.
- **Tenancy**: the Oracle Cloud account. **Pay-As-You-Go (PAYG)**: an account type with a payment card on file; Always Free resources stay free.
- **Idle reclaim**: Oracle may take back an Always Free VM that looks idle for 7 days.
- **Reverse proxy**: the one public entry point (Caddy) that forwards requests to `web` or `api` and handles TLS.
- **TLS**: the encryption behind `https://`. **ACME**: the protocol Caddy uses to get free certificates automatically.
- **Content-addressed**: a file is stored under the SHA-256 hash of its bytes.

## Context
- DECIDED 2 Dec: the owner's Oracle VPS runs the hosted instance (web, api, worker, run sandboxes); free resources only.
- Gate 1: hosted database = Compose `postgres` (PostgreSQL 18) on the VPS with nightly off-site backups; Neon Free only for team dev/demo [OQ-04]. PAYG tenancy + $1 budget alert; rebuild scripts + backups [OQ-06]. `ArtifactStore` interface, filesystem adapter on a VPS Docker volume, content-addressed by SHA-256, nightly backup [OQ-09]. Artifacts retained for the life of the project [OQ-30]. Separate rootless Docker daemon for runs [OQ-11 → ADR-015].
- Oracle Always Free: Ampere A1 (arm64) up to 2 OCPU / 12 GB in total; AMD micro 1/8 OCPU / 1 GB; 200 GB block storage; Object Storage 20 GB; 5 volume backups. Idle rule: during 7 days CPU p95 < 20 %, network < 20 %, and (A1 only) memory < 20 %.
- Deployment-Models (S-REQ): "define backup/restore and encryption-key recovery together"; "TLS termination" and backup schedules are not specified. Security-Architecture: "Encryption master-key loss". FR-M1-053/054, NFR-007, NFR-012, DEC-M1-002, DEC-M1-013.

## Decision

### Tenancy and idle reclaim (IMP-X-054)
1. The tenancy is upgraded to **Pay-As-You-Go** with a **$1 budget alert** emailed to the owner [Gate1 OQ-06]. Only Always Free shapes and storage are used.
2. ASSUMPTION: Oracle's idle-reclaim rule targets Always Free tenancies, so PAYG removes the risk. Oracle's page does not say this. If it is wrong, the next rule still limits the damage.
3. **Rebuild path**: `infra/hosting/` holds a written bootstrap script (Docker, rootless runner daemon, firewall, Compose stack) and the restore procedure, so a reclaimed or broken VM can be rebuilt from backups in hours.

### Architecture and size (F-1, F-2)
4. Images are multi-arch (ADR-011), so `<VPS_ARCH>` can be `aarch64` or `x86_64`. ASSUMPTION: Ampere A1 (arm64), because the AMD micro (1 GB) cannot run the stack. If F-2 shows the micro shape, hosting is re-planned.
5. The run limits in ADR-015 are rechecked after F-2 [Gate1 OQ-13].

### Reverse proxy, TLS, domain (IMP-X-055)
6. **Caddy 2** (`caddy:2-alpine`) is the only service with public ports (80, 443). Automatic HTTPS: certificate issuance and renewal, HTTP → HTTPS redirect. Caddy's `/data` is a persistent volume.
7. Routes: `/api/*` → `api:3001`; everything else → `web:3000`. Caddy sets `X-Request-Id` (ADR-008/009). Headers: HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`; Content Security Policy is set by the web app (ADR-003/021).
8. Requires `<HOSTED_DOMAIN>` (F-6) with an A/AAAA record to the VPS, and ports 80/443 open in the Oracle security list and host firewall. Without a domain, the hosted instance cannot get TLS or a stable GitHub webhook URL; until F-6, hosted testing waits.
9. Never published: `postgres` (5432), `worker` (3002), `hardhat-node` (8545), the run-daemon socket proxy.

### Database on the VPS
10. Compose `postgres:18-alpine` with data on a named volume on the VPS block volume. `DB_PROFILE=standard`. Connection settings from ADR-006.

### Artifact and log storage (IMP-X-057)
11. `ArtifactStore` interface owned by M1 (`apps/api/src/modules/m1-pipeline/public/artifact-store.ts`), with a filesystem adapter on the Docker volume mounted at `CHAINOPS_STORAGE_DIR` (default `/var/lib/chainops/storage`) in `api` and `worker`.
12. Layout: `artifacts/<projectId>/<sha256-hex>` (content-addressed; lowercase hex of the exact stored bytes, Gate1 OQ-30); run logs `logs/<projectId>/<runId>/<stage>.log`. Write to a temp file, fsync, then atomic rename; never modify after publish.
13. `readVerified(artifactId)` recomputes SHA-256 on every read used for deployment (NFR-007).
14. Retention: everything is kept for the life of the project [Gate1 OQ-30]. The worker logs `storage.disk_high` at `warn` when the volume passes 70 % full (ASSUMPTION threshold).
15. An S3-compatible adapter (for example OCI Object Storage) is "later, if needed" — trigger: disk above 70 % that cleanup cannot fix.

### Backups and restore (IMP-X-056)
16. **Database**: nightly `pg_dump --format=custom`, encrypted with `age` to the owner's public key, uploaded to an OCI Object Storage bucket (Always Free 20 GB). Keep 14 daily + 8 weekly (ASSUMPTION counts).
17. **Artifacts and logs**: nightly incremental sync of the storage volume to the same bucket (encrypted).
18. **Keys**: `.env` (with `CHAINOPS_WALLET_KEY`, `CHAINOPS_DATA_KEY`, `CHAINOPS_SETUP_TOKEN`) is backed up **separately** — the owner's password manager plus one sealed offline copy — never in the bucket with the dumps. Without the keys the dumps cannot decrypt wallets, RPC URLs or App secrets; with only the dumps an attacker gets ciphertext.
19. **Restore drill**: before the first public demo, and once per semester, restore the latest backup into a scratch Compose stack and run the smoke test.
20. Neon dev/demo projects rely on Neon's own restore window; they hold no evidence that must survive.

Accepts: IMP-X-054, IMP-X-055, IMP-X-056, IMP-X-057

## Options considered
- Size the VM so memory stays above 20 % (avoid idle): reduces headroom for run containers. Artificial load: wastes resources and goes against the free tier's spirit.
- nginx + certbot: more configuration and a renewal job. Cloudflare Tunnel: adds a third party in the request path.
- Rely on Neon history or VPS volume backups only: Neon's restore window is hours; volume backups are coarse and not off-site.
- Object storage for artifacts from day one: extra credentials and latency for no MVP need. Artifacts in PostgreSQL: grows the database and backups quickly.

## Consequences
- Positive: zero recurring cost; 24/7 monitoring works (no Neon budget); one public entry point.
- Negative: we operate our own database and backups; a payment card is on file (budget alert mitigates).
- Follow-ups: Phase 4 `Hosting-Outline.md` detail and bootstrap script; F-1/F-2/F-6 answers; week-1 rootless-Docker spike (ADR-015).

## Security notes
- Only Caddy is public. The run daemon is rootless and separate (ADR-015); `.env` and platform volumes are root-owned, mode 600.
- Turn off Oracle instance metadata v1 (IMDSv1); run containers can never reach `169.254.169.254` (ADR-015).
- Backups are encrypted before leaving the VPS; the decryption key is not on the VPS.
- SSH: key-only, no password login, no root login (ASSUMPTION standard practice; written in the bootstrap script).

## Verification
- Bootstrap a scratch VM from `infra/hosting/` and restore last night's backup (restore drill).
- `curl -I http://<HOSTED_DOMAIN>` redirects to HTTPS; certificate valid.
- From outside, ports 5432, 3002, 8545 are closed (`nmap`).
- Budget alert test notification received.

## Sources
- Oracle Always Free resources (A1 limits, AMD micro, 200 GB block storage, 20 GB Object Storage, 5 volume backups, idle-reclaim criteria) — https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm (checked 2026-12-02).
- Caddy automatic HTTPS requirements — https://caddyserver.com/docs/automatic-https (checked 2026-12-02); `caddy:2-alpine` multi-arch — Docker Hub (checked 2026-12-02).
- Neon Free restore window "6 hours (1 GB limit)" — https://neon.com/pricing (checked 2026-12-02).
- Discovery: `P1-Platform-and-Data.md` IMP-X-054…057.
