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

## 2.0 Quick local setup (default for daily work)

Infrastructure in Docker, apps on the host. Needs `compose.local.yaml` (PROPOSED, lead approval pending: publishes hardhat-node and the run-docker proxy on `127.0.0.1`, see the OPEN note in that file).

1. `corepack enable && pnpm install`, then `pnpm chainops:init` (once).
2. `pnpm chainops:init:local` (once): writes `.env.local-dev` (worker, migrate) and `.env.local-api` (api, without the wallet keys) with `localhost` hosts and `CHAINOPS_STORAGE_DIR=<repo>/.local/storage`. If port 5432 is taken, run it as `CHAINOPS_POSTGRES_PORT=5433 pnpm chainops:init:local`.
3. `pnpm dev:infra` starts `postgres` and `hardhat-node`. Use `pnpm dev:infra:runs` instead when you test pipeline runs: it adds `run-docker-proxy`, which the worker needs to create runner containers. `pnpm dev:packages && pnpm dev:migrate` builds the shared packages and applies migrations.
4. Start the apps: VS Code **Run and Debug → Full local (api + worker + web)** (`.vscode/launch.json`), or `pnpm dev:api`, `pnpm dev:worker`, `pnpm dev:web` in separate terminals. `pnpm dev:build:watch` rebuilds the api on save; the api and worker scripts restart on new output.
5. Check: `http://localhost:3001/api/v1/health/ready` and `http://localhost:3002/internal/health/live` answer 200, and `http://localhost:3000` loads.
6. `pnpm dev:infra:down` stops the containers; the database volume is kept.

ASSUMPTION: the native flow was verified for migrate, api, worker and web health only. Pipeline runs (docker proxy at `tcp://localhost:2375`), a Local Hardhat deploy, `pnpm db:seed:demo` (still a Compose service) and the smee relay are not verified natively; if wrong, use the full stack below.

`pnpm dev` (section 2, the full Compose stack) stays as the optional prod-like check.

### 2.0.1 What runs where

| Part | Native flow (default) | Full stack (`pnpm dev`) |
|---|---|---|
| `postgres`, `hardhat-node` | Docker (`pnpm dev:infra`) | Docker |
| `run-docker-proxy` | Docker, only with `pnpm dev:infra:runs` | Docker |
| `api`, `worker`, `web` | host, started from VS Code or `pnpm dev:*` | Docker |
| `migrate` | host, `pnpm dev:migrate` | Docker one-shot |
| `smee` relay, `demo-seed` | not available (see ASSUMPTION above) | Docker |

The native flow reads two files, both created by `pnpm chainops:init:local`, both git-ignored and mode 600:

| File | Used by | Difference from `.env` |
|---|---|---|
| `.env.local-dev` | worker, migrate | Docker hostnames replaced by `localhost`; `CHAINOPS_STORAGE_DIR=<repo>/.local/storage`; `NODE_ENV=development`; `CHAINOPS_POSTGRES_PORT` |
| `.env.local-api` | api | Same, without `CHAINOPS_WALLET_KEY` and `CHAINOPS_WALLET_KEY_PREVIOUS`. The api refuses deployer keys (ADR-016, CFG-04) and fails to start if they are present. |

The web app needs no env file: it defaults to `http://localhost:3001` for the api. `pnpm chainops:init:local` needs an existing `.env` and never overwrites its own files; delete them to regenerate (for example after `pnpm chainops:init` created a new `.env`). `CHAINOPS_POSTGRES_PORT` only exists in these local files and in `infra/compose/compose.local.yaml`; it is not an application setting (default `5432`).

### 2.0.2 Run and debug in VS Code

1. Open the repository folder in VS Code. Run `pnpm dev:infra` once (or run the task **chainops: infra up**).
2. Open **Run and Debug**, pick **Full local (api + worker + web)** and press start. The api configuration first runs the tasks that build the shared packages, migrate, and watch-compile the api (`tsc --watch`).
3. Set breakpoints in `.ts` files under `apps/api/src`; source maps map them to `apps/api/dist`. After you save a file, restart the **API** or **Worker** configuration to load the new build (the terminal scripts restart by themselves, see below).
4. Stop with the red square. Stopping the compound stops all three.

Without VS Code, use one terminal per process: `pnpm dev:build:watch` (optional), `pnpm dev:api`, `pnpm dev:worker`, `pnpm dev:web`. `dev:api` and `dev:worker` restart when `apps/api/dist` changes.

### 2.0.3 Troubleshooting the native flow

| Symptom | Cause and fix |
|---|---|
| `failed to bind host port 127.0.0.1:5432: address already in use` | Another Postgres uses 5432. Delete `.env.local-*` and run `CHAINOPS_POSTGRES_PORT=5433 pnpm chainops:init:local` again, then `pnpm dev:infra`. |
| `Invalid config: CHAINOPS_WALLET_KEY (not allowed)` | The api was started with `.env.local-dev` or `.env`. Use `.env.local-api` (`pnpm dev:api` and the **API** launch configuration do). |
| `.env not found` from `pnpm chainops:init:local` | Run `pnpm chainops:init` first. |
| `password authentication failed` | The `postgres-data` volume was created with different passwords (the passwords are set only on the first start of an empty volume). Run `pnpm dev:infra:down`, `docker volume rm chainops_postgres-data` (this deletes the local database) and start again. |
| api, worker or web cannot reach the database after changing the port | `.env.local-*` still has the old port. Regenerate them as in the first row. |
| A pipeline run stays queued or fails at Checkout | Use `pnpm dev:infra:runs`; verify `http://127.0.0.1:2375/v1.47/containers/json` responds and the configured runner image exists locally. Docker does not activate the published port when the proxy is attached only to an internal network, so the local overlay also attaches it to `runner-local-host`. |
| `--env-file= is not allowed in NODE_OPTIONS` | Do not start Next.js with `node --env-file`. Use `pnpm dev:web` or the **Web (next dev)** configuration. |
| `ECONNREFUSED 127.0.0.1:8545` when deploying to Local Hardhat | `hardhat-node` is not running. `pnpm dev:infra`. |

Ports used on the host: 3000 web, 3001 api, 3002 worker health, `CHAINOPS_POSTGRES_PORT` (5432) Postgres, 8545 local chain, 2375 docker proxy (only with `dev:infra:runs`). All bind to `127.0.0.1` (SET-01).

PROPOSED, lead decision pending (ADR-011 rule 17, ADR-015 rule 3): `compose.local.yaml` publishes `hardhat-node` and, with `dev:infra:runs`, `run-docker-proxy` on loopback. While the proxy port is open, any local process can start containers through it. Use this flow on a developer laptop only, never on a shared host or hosted install.
The proxy alone joins the additional `runner-local-host` network so Docker can activate its loopback port; `runner-control` stays internal and the hosted overlay is unchanged.

## 2. First run (target: under 30 minutes)

1. Clone `intelli-collective/ChainOps` and `cd` into it. Default (and only long-lived) branch is `main` (ADR-030).
2. `corepack enable && pnpm install`.
3. `pnpm chainops:init` (Phase 4 script): copies `.env.example` to `.env`, generates per-install secrets (`<CHAINOPS_DATA_KEY>`, `<CHAINOPS_WALLET_KEY>`, `<CHAINOPS_SETUP_TOKEN>`, `<POSTGRES_PASSWORD>`, `<DB_APP_PASSWORD>`, `<DB_MIGRATOR_PASSWORD>`, `CHAINOPS_INSTALL_ID`) with Node `crypto`, sets `CHAINOPS_INSTALL_PROFILE=local`, `DB_PROFILE=standard`.
4. Create a webhook tunnel (section 3) and put its URL in `CHAINOPS_WEBHOOK_PROXY_URL`.
5. `docker compose -f infra/compose/compose.yaml -f infra/compose/compose.dev.yaml --profile tunnel up` (wrapped as `pnpm dev`). Services: `web`, `api`, `worker`, `postgres`, `hardhat-node`, `migrate` (one-shot), smee client.
6. `pnpm db:seed:demo` (optional) provisions the offline demo accounts, ChainOps Team and ChainVault. See §2.1.
7. Open `http://localhost:3000/setup`, enter the setup token from `.env`, and create this install's GitHub App through the manifest flow. The App's webhook URL is the tunnel URL. The App secrets are stored encrypted in the database (Gate1 OQ-16).
8. Install the App on a test repository with a `main` branch (Gate1 OQ-27); push a commit; a run appears.

Using the shared Neon dev project instead of local Postgres: set `DATABASE_URL` and `DATABASE_MIGRATOR_URL` to that project's direct-endpoint URLs (with `sslmode=require`) and `DB_PROFILE=neon`, and follow JOB-19/JOB-20 (stop the worker when done).

### 2.1 Offline demo accounts and project (S-02)

After starting the standard local PostgreSQL stack with `pnpm dev`, run `pnpm db:seed:demo` from the repository root. A GitHub App, tunnel URL and repository access are unnecessary for this command. Use a dedicated development password at the hidden prompt. For automation, pipe one UTF-8 password line from an approved secret input to stdin. Keep the password out of shell arguments, exported variables and logs.

| Sign-in role | Local email | Demo access |
|---|---|---|
| Owner | `owner@chainops.example` | Organization owner |
| Admin | `admin@chainops.example` | Organization admin |
| PM | `pm@chainops.example` | Organization member and ChainVault PM |
| Developer | `dev1@chainops.example` | Organization member and ChainVault developer |
| Outsider | `outsider@chainops.example` | Account only |

Use the password supplied on your first run to sign in at `http://localhost:3000/sign-in`. The four members can open ChainOps Team and see ChainVault. The outsider can sign in and cannot open the team's projects. ChainVault's repository is intentionally disconnected.

The command requires `NODE_ENV=development`, `CHAINOPS_INSTALL_PROFILE=local`, the standard Compose Postgres database, and an open sign-up and compatible email verification configuration. A complete rerun with the same password prints `already seeded`. A conflict, partial baseline or different password exits with an error and preserves existing records. Later demo data can coexist with the baseline. The demo seed also writes run #128's artifact files to the `storage` volume (the `demo-seed` service mounts it like the api and worker), so the Artifacts tab shows them as verified; a database seeded before this was added is repaired on the next run.

Three setup problems seen on a machine that already ran an older version of the stack:
- **`storage` volume owned by root.** The api, worker and `demo-seed` run as `node` and cannot write to it; the seed fails with "Demo seed failed". The dev and app images now create the folder owned by `node`, but a volume made earlier keeps its old owner. Run `docker compose -f infra/compose/compose.yaml -f infra/compose/compose.dev.yaml down --volumes` once (this also deletes the local database) and start again with `pnpm dev`.
- **Stale `packages/contracts` build.** Tools that run on the host (typecheck, the commit hook, `pnpm --filter @chainops/web build`) read `packages/contracts/dist`. After pulling a change in `packages/contracts`, run `pnpm build` before them, or they report missing exports. Inside Compose the `deps` step rebuilds it on every `pnpm dev`.
- **Older demo data conflicts.** A database holding demo data from an earlier version can make `pnpm db:seed:demo` refuse with a conflict. Reset it with the same `down --volumes` command and seed again.

For later demo tickets, pass additional steps to `seedDemoDatabase` from the development CLI in dependency order. Each module owns its step and verifies persisted state with its `inspect` function. Return `empty` only if the entire step is missing, `complete` for valid existing data, or `conflict` for partial or inconsistent data. Each `insert` must use the supplied transaction. S-02 is always verified first, and all steps share one lock and transaction. Subsequent runs add only missing steps and report `already seeded` once all steps are complete.

### 2.2 Runs screen fixtures (C-05)

The development CLI extends the S-02 baseline with one pipeline configuration and runs #128–#135 in ChainVault. Run `pnpm db:seed:demo` with the **same password** used for the existing demo accounts. It adds missing fixtures atomically and preserves a complete rerun. A different password, existing conflicting configuration, partial fixtures or modified fixture evidence causes a refusal; existing records are preserved.

- #128: canonical Passed run; #129: Queued; #130: Running on branch `all`.
- #131–#135: Policy blocked, Compile failed, Test failed, Cancelled and Execution error.
- Each run has six ordered stage rows. Stage summaries explicitly identify development fixture data; raw logs and artifacts are not provisioned by this extension.

**Stop the worker first, before you seed.** Run #130 has an old start time and no worker behind it, so a running worker's sweeper ends it at worker start or at the next 10-minute check (#240): as Execution error, or as Passed when step 2 below was already done. Its author may then get a "Run failed" notification. For the full Compose stack, stop it with:

```bash
docker compose --env-file .env -f infra/compose/compose.yaml -f infra/compose/compose.dev.yaml stop worker
```

For native processes, stop the `pnpm dev:worker` terminal or the VS Code worker.

Open the Build (CI) Pipeline page, then open run #130. Keep the browser tab visible. In a second terminal run:

```bash
pnpm db:demo:runs:advance
```

Enter the same demo password at the hidden prompt. Each invocation advances only the verified fixture #130 by one step:

1. Build running → Test running.
2. Test running → Cleanup running, with outcome Passed already decided. The screen must keep polling.
3. Cleanup running → Finished / Passed. Detail polling must stop.

Wait for the screen's three-second polling interval after each command; do not refresh the browser. Running the advance command again after Finished reports `already seeded` and preserves the terminal evidence. Normal reseeding also preserves the current phase. A run that the sweeper ended is also kept, and both commands report `already seeded`; to repeat the check, use a freshly seeded development install. Another tester can start from the initial phase on their own freshly seeded development install.

These commands use the existing local/development/standard-Postgres guards, password verification, shared lock and transaction. No seed helper is included in the hosted application build. This is a controlled **UI polling fixture**, with fixed sample timestamps: it does not run builds, jobs, governance handoffs, notifications or chain transactions and cannot establish executor or deployment acceptance.

## 3. Webhook tunnel

| Option | How | Notes |
|---|---|---|
| **smee (default)** | Create a channel on smee.io; set `CHAINOPS_WEBHOOK_PROXY_URL=https://smee.io/<CHANNEL_ID>`; the `tunnel` Compose profile runs a smee client forwarding to `http://api:3001/api/v1/github/webhook` | Free, no account. Anyone who knows the channel URL can read deliveries, so keep it private and use one channel per install (exception: section 3.1). The signature check still runs in our API (ADR-018). |
| **ngrok (alternative)** | Set `NGROK_AUTHTOKEN`; the `tunnel` profile runs the ngrok agent exposing `api:3001`; use the ngrok URL + `/api/v1/github/webhook` | Needs a free ngrok account. |

### 3.1 Shared test GitHub App (team members, about 10 minutes)

DECIDED (lead, 12 Dec 2026, #108): the team shares **one** test App and one smee channel, installed only on [`intelli-collective/chainvault-demo`](https://github.com/intelli-collective/chainvault-demo). It replaces steps 4, 7 and 8 of section 2. Self-hosters still create their own App on the setup page.

1. Finish section 2, steps 1 to 3.
2. Ask the lead for access to the entry **ChainOps shared test App** in the team password manager. Never copy its values into chat, an issue, a PR or a screenshot.
3. In `.env`, replace the commented lines of section 6 with the seven values:

   ```
   CHAINOPS_GITHUB_APP_ID=<GITHUB_APP_ID>
   CHAINOPS_GITHUB_APP_SLUG=<GITHUB_APP_SLUG>
   CHAINOPS_GITHUB_APP_PRIVATE_KEY="<GITHUB_APP_PRIVATE_KEY>"
   CHAINOPS_GITHUB_APP_WEBHOOK_SECRET=<GITHUB_APP_WEBHOOK_SECRET>
   CHAINOPS_GITHUB_APP_CLIENT_ID=<GITHUB_APP_CLIENT_ID>
   CHAINOPS_GITHUB_APP_CLIENT_SECRET=<GITHUB_APP_CLIENT_SECRET>
   CHAINOPS_WEBHOOK_PROXY_URL=https://smee.io/<CHANNEL_ID>
   ```

   Keep the **double quotes** around the private key. Paste the whole PEM between them, line breaks included. Without quotes Compose passes a broken key.
4. Run `pnpm dev`. Open `http://localhost:3001/api/v1/setup/status`: it answers `{"configured":true}`. This shows only that the values are set, not that the private key is valid.
5. Clone `chainvault-demo`, change a line in its README and push to `main`.
6. Run `docker logs --tail 5 chainops-smee-1`. The last line ends in `/api/v1/github/webhook - 200`.

| You see | Meaning |
|---|---|
| `401` | The webhook secret in `.env` is wrong. Fix it and run `pnpm dev` again. |
| `404` | Your branch is older than the relay fix of #108. Update from `main`. |
| `git push` is refused | You have no write access to `chainvault-demo`. Ask the lead. |
| No new line | The smee URL is wrong, or the push went to another repository. |

A `200` means the API verified the push. It starts a run only after the installation is linked to an organization (C-03) and a project uses the repository (C-04). Every laptop that is running gets a copy of every push, so a run can start on several laptops at once.

Lead only, App settings on GitHub (owner `intelli-collective`):

| Setting | Value |
|---|---|
| Webhook | active, URL = the smee channel, secret = a new random value |
| Repository permissions | Contents: read-only, Metadata: read-only. Nothing else. |
| Subscribe to events | Push |
| Request user authorization (OAuth) during installation | on (ADR-018 rule 1.1) |
| Callback URL | `http://localhost:3000/setup`. This page handles both returns from GitHub: after creating an App and after connecting an organization (#153). |
| Where it can be installed | only on this account |
| Installed on | only `chainvault-demo` |
| Write access to `chainvault-demo` | team members only. Laptops run what is pushed there (SET-03). |

When a member leaves or a value leaks: create a new private key, webhook secret, client secret and smee channel, delete the old ones, and update the password manager entry.

Hosted installs do not need a tunnel: GitHub calls `https://<HOSTED_DOMAIN>/api/v1/github/webhook`.

## 4. Daily commands (names fixed in Phase 4)

| Command | What it does |
|---|---|
| `pnpm dev` | Full Compose dev stack with hot reload (optional prod-like check) |
| `pnpm chainops:init:local` | Once: write `.env.local-dev` and `.env.local-api` for the native flow |
| `pnpm dev:infra` / `pnpm dev:infra:runs` / `pnpm dev:infra:down` | Start postgres + hardhat-node / also the docker proxy for pipeline runs / stop all |
| `pnpm dev:packages` / `pnpm dev:migrate` | Build shared packages / apply migrations natively |
| `pnpm dev:api` / `pnpm dev:worker` / `pnpm dev:web` / `pnpm dev:build:watch` | Run one process natively; rebuild the api on save |
| `pnpm lint` / `pnpm typecheck` | ESLint + Prettier / TypeScript |
| `pnpm test` / `pnpm test:int` / `pnpm test:e2e` | unit / integration (Docker) / E2E (stack running) |
| `pnpm db:generate` / `pnpm db:migrate` | Drizzle migration generate / apply (ADR-004) |
| `pnpm db:seed:demo` | Offline demo fixtures for the standard local Compose stack (S-02) |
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
⚠️ **Warning.** On Docker Desktop (Windows, macOS) a Build-stage run container can reach services on your laptop through `host.docker.internal` (for example a database or dev server you started outside Compose). The strict network blocks (ADR-015, Security-Decisions page 1) are enforced only on the hosted VPS. On Docker Engine (Linux) it can reach services that listen on all interfaces (`0.0.0.0`), but not those on `127.0.0.1` (SP-08, IPv4 only). Measured on Docker Desktop for Linux (#443, 15 Dec 2026): the same `host.docker.internal` route works, and a run container also reached the Compose Postgres by its container address, which Docker Engine (Linux) did not allow. Windows and macOS are not measured. Other devices on your network were not tested, so assume it can reach them. Accepted by the owner on 4 Dec 2026 because a laptop runs only its owner's own repositories.
✅
```
Stop other local servers you don't need while running pipelines; only link your own test repositories.
```
❌
```
Run a pipeline for a repository you didn't write while a local admin panel listens on localhost.
```
Why: risk R-09 in `05-Security/Risk-List.md`; [SP-08](../07-Development-Plan/Spike-Results/SP-08.md) records what a laptop run can reach.

### SET-04 — One webhook tunnel and one GitHub App per install, except the shared test App.
✅
```
Own App: member 3 → smee channel A → App "chainops-dev-m3"
Shared test App (section 3.1): installed on chainvault-demo only
```
❌
```
Install the shared test App on a personal, private or customer repository
```
Why: each install creates its own App (master prompt §1.3). Exception DECIDED by the lead, 12 Dec 2026 (#108): everyone with the shared App's key can read every repository it is installed on, and every laptop receives every delivery. One public sample repository keeps that harmless.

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
     ├─ pr-body                 ("Closes #<n>" or "Refs #<n>" in the body)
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
