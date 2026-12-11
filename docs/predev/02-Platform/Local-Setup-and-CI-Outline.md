# Local Setup and CI Outline

**Purpose:** how a team member (or a self-hoster) runs ChainOps on a laptop, receives GitHub webhooks, and what the CI pipeline does. An outline: exact scripts and workflow files are written in Phase 4.
**Scope:** Windows, macOS and Linux with Docker; first-run steps; webhook tunnel (smee or ngrok); the CI pipeline. Not in scope: hosted operation (`Hosting-Outline.md`), sandbox internals (ADR-015).
**Read with:** ADR-011 (CI, Compose, branch protection), ADR-009 (configuration), ADR-006 (database), ADR-008 (DB profiles), ADR-010 (tests), `Configuration-List.md`.

Terms: **Compose** = Docker Compose, which starts all services from YAML files. **Tunnel** = a public URL that forwards GitHub's webhook calls to a laptop (smee.io or ngrok). **smee** = a free webhook relay: GitHub posts to a smee channel URL, and a small client on the laptop forwards each delivery to the local API. **ngrok** = a tunnelling service with an agent that exposes a local port at a public URL.

## 1. Prerequisites (all operating systems)

| Need | Windows | macOS | Linux |
|---|---|---|---|
| Docker | Docker Desktop with the WSL 2 backend | Docker Desktop | Docker Engine + Compose plugin (or Docker Desktop) |
| Git | Git for Windows, **clone inside the WSL 2 filesystem** (`\\wsl$\…`) for fast file watching | Git | Git |
| Node.js | Node 24 (exact version in `.nvmrc`) via nvm-windows / fnm | nvm / fnm | nvm / fnm |
| pnpm | via Corepack (`corepack enable`), version from `packageManager` | same | same |
| Memory for Docker | ≥ 8 GB assigned recommended (runs use up to 4 GB locally, ADR-015) | same | same |

ASSUMPTION: Node and pnpm on the host are needed for editors, hooks and running tests; the Compose stack itself runs in containers. Line endings: the repository sets `* text=auto eol=lf` in `.gitattributes` so shell scripts work on Windows.

## 2. First run (target: under 30 minutes)

1. Clone `intelli-collective/ChainOps` and `cd` into it. Default (and only long-lived) branch is `main` (ADR-030).
2. `corepack enable && pnpm install`.
3. `pnpm chainops:init` (Phase 4 script): copies `.env.example` to `.env`, generates per-install secrets (`<CHAINOPS_DATA_KEY>`, `<CHAINOPS_WALLET_KEY>`, `<CHAINOPS_SETUP_TOKEN>`, `<POSTGRES_PASSWORD>`, `<DB_APP_PASSWORD>`, `<DB_MIGRATOR_PASSWORD>`, `CHAINOPS_INSTALL_ID`) with Node `crypto`, sets `CHAINOPS_INSTALL_PROFILE=local`, `DB_PROFILE=standard`.
4. Create a webhook tunnel (section 3) and put its URL in `CHAINOPS_WEBHOOK_PROXY_URL`.
5. `docker compose -f infra/compose/compose.yaml -f infra/compose/compose.dev.yaml --profile tunnel up` (wrapped as `pnpm dev`). Services: `web`, `api`, `worker`, `postgres`, `hardhat-node`, `migrate` (one-shot), smee client.
6. `pnpm db:seed` (optional): loads the shared fixtures (ChainOps Team / ChainVault / Escrow), ADR-010.
7. Open `http://localhost:3000/setup`, enter the setup token from `.env`, and create this install's GitHub App through the manifest flow. The App's webhook URL is the tunnel URL. The App secrets are stored encrypted in the database (Gate1 OQ-16).
8. Install the App on a test repository with a `main` branch (Gate1 OQ-27); push a commit; a run appears.

Using the shared Neon dev project instead of local Postgres: set `DATABASE_URL` and `DATABASE_MIGRATOR_URL` to that project's direct-endpoint URLs (with `sslmode=require`) and `DB_PROFILE=neon`, and follow JOB-19/JOB-20 (stop the worker when done).

## 3. Webhook tunnel

| Option | How | Notes |
|---|---|---|
| **smee (default)** | Create a channel on smee.io; set `CHAINOPS_WEBHOOK_PROXY_URL=https://smee.io/<CHANNEL_ID>`; the `tunnel` Compose profile runs a smee client forwarding to `http://api:3001/api/v1/webhooks/github` | Free, no account. Anyone who knows the channel URL can read deliveries, so keep it private and use one channel per member. The signature check still runs in our API (ADR-018). |
| **ngrok (alternative)** | Set `NGROK_AUTHTOKEN`; the `tunnel` profile runs the ngrok agent exposing `api:3001`; use the ngrok URL + `/api/v1/webhooks/github` | Needs a free ngrok account. |

Hosted installs do not need a tunnel: GitHub calls `https://<HOSTED_DOMAIN>/api/v1/webhooks/github`.

## 4. Daily commands (names fixed in Phase 4)

| Command | What it does |
|---|---|
| `pnpm dev` | Compose dev stack with hot reload |
| `pnpm lint` / `pnpm typecheck` | ESLint + Prettier / TypeScript |
| `pnpm test` / `pnpm test:int` / `pnpm test:e2e` | unit / integration (Docker) / E2E (stack running) |
| `pnpm db:generate` / `pnpm db:migrate` / `pnpm db:seed` | Drizzle migration generate / apply / seed (ADR-004) |
| `pnpm openapi:generate` | regenerate `openapi.json` and `packages/api-client` |
| `pnpm jobs:dead <queue>` | list dead-letter jobs |
| `docker compose stop worker` | stop the worker (required habit on Neon) |

## 5. Rules

### SET-01 — Local ports bind to `127.0.0.1` only.
✅
```yaml
ports: ["127.0.0.1:3000:3000"]
```
❌
```yaml
ports: ["3000:3000", "8545:8545"]
```
Why: other devices on a café Wi-Fi must not reach the API or the Hardhat node (account #0 key is public). — ADR-011 rules 15, 17

### SET-02 — Never commit `.env`; only `.env.example` with placeholders.
✅
```
CHAINOPS_DATA_KEY=<CHAINOPS_DATA_KEY>
```
❌
```
CHAINOPS_DATA_KEY=q8fZ…   # in .env.example or a test
```
Why: per-install secrets protect stored keys and App secrets. — ADR-009 rule 5

### SET-03 — Do not run untrusted repositories on a laptop install.
✅
```
Install the dev GitHub App only on the team's own test repositories.
```
❌
```
Install a laptop's App on a public repository that strangers can push to.
```
Why: laptops use Docker Desktop without the hosted rootless daemon (ADR-015 rule 3.3).

### SET-03a — Laptop runs are less isolated than hosted runs (Gate 2 G2-02 = A).
⚠️ **Warning.** On Docker Desktop (Windows, macOS) a Build-stage run container can reach services on your laptop through `host.docker.internal` (for example a database or dev server you started outside Compose). The strict network blocks (ADR-015, Security-Decisions page 1) are enforced only on the hosted VPS. Accepted by the owner on 4 Dec 2026 because a laptop runs only its owner's own repositories.
✅
```
Stop other local servers you don't need while running pipelines; only link your own test repositories.
```
❌
```
Run a pipeline for a repository you didn't write while a local admin panel listens on localhost.
```
Why: risk R-09 in `05-Security/Risk-List.md`; spike SP-08 documents what a laptop run can reach.

### SET-04 — One webhook tunnel and one GitHub App per member install.
✅
```
Member 3 → smee channel A → App "chainops-dev-m3"
```
❌
```
Five laptops share one smee channel and one App
```
Why: deliveries would be consumed by the wrong install; each install creates its own App (master prompt §1.3).

## 6. CI pipeline outline (GitHub Actions, ADR-011)

```
PR to main
 └─ install (pnpm, frozen lockfile, cache)
     ├─ lint
     ├─ typecheck
     ├─ test-unit
     ├─ test-integration        (Testcontainers, postgres:18-alpine)
     ├─ migrations-check        (apply to empty PG 18 + drizzle-kit check)
     ├─ openapi-drift
     ├─ pr-title                (title format)
     ├─ pr-body                 ("Closes #<n>" in the body)
     ├─ commitlint              (every commit: Conventional Commits, ADR-030 r2)
     ├─ commit-hygiene          (human linked authors, no bots/web-flow; no AI co-author trailers, ADR-030 r3)
     └─ build                   (apps + images, amd64, no push)
PR to main + nightly on main
 └─ e2e                         (Playwright on the Compose stack; required once S-04 lands)
Push to main / v* tag
 └─ images                      (amd64 + arm64 native runners → one multi-arch manifest → GHCR)
```

Required checks on `main`: lint, typecheck, test-unit, test-integration, migrations-check, openapi-drift, commitlint, commit-hygiene, pr-title, pr-body, build (+ smoke e2e once S-04 lands, ADR-030 rule 7.5). Ruleset: PR only, 1 approval (anyone but the author), Code Owner review (lead paths only), stale approvals dismissed, branch up to date, linear history, **rebase and merge only**, no bypass (ADR-030 rule 6).

Git workflow reminder (DECIDED, ADR-030): ticket branch from the latest `main` (`<issue-no>-<short-slug>`, no prefixes), Conventional Commits on every commit with `Refs #<n>`, PR to `main` with `Closes #<n>`, module owner approves, author rebases and merges. No AI co-author trailers.

## OPEN / ASSUMPTIONS
- F-5 repository name and visibility (affects free arm64 runners and CODEOWNERS on private repos).
- ASSUMPTION: smee's public relay and client remain free and available; ngrok is the fallback.
- ASSUMPTION: Docker Desktop on Windows with WSL 2 runs the Testcontainers integration tests (checked in week 1 on one Windows laptop).
