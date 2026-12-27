<div align="center">

<img src="docs/assets/readme-banner.png" alt="ChainOps: DevSecOps for Solidity smart contracts" width="100%">

# ChainOps

**An open-source DevSecOps platform for Solidity smart contracts.**<br>
From GitHub push to an audited, monitored deployment.

[![e2e](https://github.com/intelli-collective/ChainOps/actions/workflows/e2e.yml/badge.svg?branch=main)](https://github.com/intelli-collective/ChainOps/actions/workflows/e2e.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)
![Node](https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)
![Solidity](https://img.shields.io/badge/Solidity-smart%20contracts-363636?logo=solidity&logoColor=white)

[How it works](#how-it-works) · [Architecture](#architecture) · [Quick start](#run-the-project) · [Commands](#common-commands) · [Documentation](#documentation)

</div>

---

## Overview

A GitHub push starts a pipeline run (build, test, Slither, policy); after one approval the
contract is deployed (local Hardhat or Sepolia), registered, watched and audited.
Accounts, organizations, projects, roles and permissions sit underneath.

### Project status

You can explore ChainOps locally on `main` with the offline demo data, or follow the
[first pipeline tutorial](https://github.com/intelli-collective/ChainOps/wiki/Run-Your-First-Pipeline-and-Deploy-Locally)
with your own GitHub test repository and Local Hardhat. The web interface is in early development.

The [first public preview milestone](https://github.com/intelli-collective/ChainOps/milestone/8)
tracks the full local workflow from a GitHub push through approval, deployment, and a contract
alert with an audit trail. Sepolia and hosted installation are outside the scope of this preview.

## How it works

```mermaid
flowchart LR
    push(["GitHub push"]) --> build["Build"] --> test["Test"] --> slither["Slither"] --> policy["Policy"]
    policy --> approval{"Approval"}
    approval --> deploy["Deploy<br/>Hardhat or Sepolia"]
    deploy --> confirm["Confirm"] --> registry[("Contract Registry")]
    registry --> watcher["Watcher"] --> alert["Alert"] --> notify["Notification"] --> audit[("Audit")]
```

## Architecture

The `api` and `worker` are two processes built from one codebase. They share work through a
pg-boss queue stored in PostgreSQL, so there is no separate message broker. Both also read and
write a shared artifact store, read the chain over RPC and call the GitHub API.

```mermaid
flowchart TB
    user(["Browser"]) --> web
    github["GitHub App"] -->|"signed webhooks"| api

    subgraph app["Application"]
        web["web<br/>Next.js"] -->|"HTTP"| api["api<br/>NestJS"]
        api -->|"data, jobs"| db[("PostgreSQL<br/>data + pg-boss queue")]
        db <-->|"jobs, data"| worker["worker<br/>NestJS, signs transactions"]
    end

    subgraph sandbox["Sandbox"]
        proxy["run-docker-proxy<br/>restricted Docker API"] --> runner["Runner containers<br/>build, test, Slither"]
    end

    worker -->|"create"| proxy
    worker -->|"deploy, watch"| chain["EVM chain<br/>hardhat-node (Compose) or Sepolia"]
    worker --> mail["SMTP server"]
```

**Security boundaries** (full Compose stack)

- Only the `worker` holds the wallet keys and signs transactions.
- Only the `worker` can reach the Docker socket proxy. Runner containers never join that network.
- Published ports bind to `127.0.0.1` only. A smee client relays GitHub webhooks to the `api` in development.

The native development flow (`pnpm dev:infra`) also publishes the local chain, and with
`dev:infra:runs` the Docker proxy, on `127.0.0.1`, so use it on a developer laptop only.

## Modules

| Module | What it covers | Code |
|---|---|---|
| **M1** Pipeline & Execution | Pipeline runs and the sandbox | [`m1-pipeline`](apps/api/src/modules/m1-pipeline) |
| **M2** Deployment & Registry | Deployments and the contract registry | [`m2-deployment`](apps/api/src/modules/m2-deployment) |
| **M3** Monitoring & Alerts | Watchers and alerts | [`m3-monitoring`](apps/api/src/modules/m3-monitoring) |
| **M4** Security & Governance | Findings, policy and approvals | [`m4-governance`](apps/api/src/modules/m4-governance) |
| **M5** Platform & Access | Accounts, organizations, projects, permissions, audit | [`m5-platform`](apps/api/src/modules/m5-platform) |

## Tech stack

| Layer | Technology |
|---|---|
| Web | Next.js, React |
| API and worker | NestJS, TypeScript (strict, ESM), Node 24 |
| Data and queue | PostgreSQL 18, Drizzle, pg-boss |
| Chain | viem, Hardhat |
| Analysis | Slither |
| Tooling | pnpm monorepo, Turborepo, Docker Compose, Playwright |

## Prerequisites

| Need | Notes |
|---|---|
| Node.js | Exact version in `.nvmrc` (24.x). Use nvm or fnm. |
| Corepack | Ships with Node. Use Corepack 0.37 or newer, because pnpm 12 is a native binary and older Corepack cannot run it (`npm i -g corepack@latest`). |
| pnpm | Installed by Corepack from the `packageManager` field. Do not install it separately. |
| Docker | Docker Engine with the Compose plugin, or Docker Desktop. Give it 8 GB of memory or more. |
| Git | Any recent version. |

## Run the project

Day-to-day development runs `api`, `worker` and `web` natively on the host, with only PostgreSQL,
and the local chain in Docker (2 containers; the run-docker proxy is added only when you test pipeline runs). Debug them with VS Code
Run and Debug. The full all-in-Docker stack (`pnpm dev`, below) stays as an optional prod-like check.

```bash
corepack enable && pnpm install
pnpm chainops:init                  # first time only: creates .env with generated secrets
pnpm chainops:init:local            # first time only: creates .env.local-dev and .env.local-api
                                    # (set CHAINOPS_POSTGRES_PORT=5433 first if 5432 is taken)
pnpm dev:infra                      # postgres + hardhat-node, ports on 127.0.0.1
                                    # pipeline runs too? use pnpm dev:infra:runs (adds the docker proxy)
pnpm dev:packages && pnpm dev:migrate
# then in VS Code: Run and Debug -> "Full local (api + worker + web)"
# or in three terminals: pnpm dev:build:watch (optional), pnpm dev:api, pnpm dev:worker, pnpm dev:web
pnpm dev:infra:down                 # stop the containers (data is kept)
```

Not covered by the native flow yet: `pnpm db:seed:demo` and the smee webhook relay (both run
as Compose services in `pnpm dev`).

Full Docker stack:

```bash
git clone https://github.com/intelli-collective/ChainOps.git
cd ChainOps
corepack enable && pnpm install     # install dependencies
pnpm chainops:init                  # first time only: creates .env with generated secrets
pnpm dev                            # start the full Compose stack with hot reload
```

1. `pnpm chainops:init` copies `.env.example` to `.env` and generates the per-install secrets.
   Never commit `.env`.
2. For GitHub webhooks, create a channel on [smee.io](https://smee.io) and set
   `CHAINOPS_WEBHOOK_PROXY_URL` in `.env`. Use one channel per developer. Without it the
   tunnel container exits quietly and the rest of the stack still runs.
3. `pnpm dev` starts `web`, `api`, `worker`, `postgres`, `hardhat-node`, the one-shot `migrate`
   job and the smee client. Ports bind to `127.0.0.1` only.
   Team members use the shared test GitHub App instead of steps 2 and 4: see
   [section 3.1 of the local setup guide](docs/predev/02-Platform/Local-Setup-and-CI-Outline.md).
4. Open `http://localhost:3000/setup`, enter the setup token from `.env` and create this
   install's GitHub App. Install it on your own test repository and push a commit to see a run.

For offline UI checks, run `pnpm db:seed:demo` after the stack is ready. Sign in with
`owner@chainops.example` and the password entered at its hidden prompt. The seed adds demo
users, ChainVault and run fixtures; see [the demo seed guide](docs/predev/02-Platform/Local-Setup-and-CI-Outline.md#22-runs-screen-fixtures-c-05)
for controlled run-progress checks with `pnpm db:demo:runs:advance`.

To read and try the API, open `http://localhost:3000/api/docs` while `pnpm dev` runs. The page
explains the Origin rule, the session cookie and `Idempotency-Key`. It exists in development on a
local install only.

Stop the stack with `pnpm dev:down`. Wipe containers and volumes with `pnpm dev:reset`.

Only link repositories you own. A laptop install is less isolated than a hosted one
(see `SET-03` and `SET-03a` in the local setup guide).

## Common commands

| Command | What it does |
|---|---|
| `pnpm dev` / `pnpm dev:down` / `pnpm dev:reset` | Start, stop, or wipe the Compose dev stack |
| `pnpm lint` / `pnpm typecheck` | ESLint and Prettier / TypeScript. Both must pass before every commit. |
| `pnpm test` | Unit tests |
| `pnpm test:int` | Integration tests (Docker, Testcontainers) |
| `pnpm test:e2e` | Playwright end-to-end tests (the stack must be running) |
| `pnpm build` | Build all workspaces |
| `pnpm db:generate --name <name>` / `pnpm db:migrate` | Create / apply a Drizzle migration |
| `pnpm openapi:generate` | Regenerate `openapi.json` and `packages/api-client` |

Run one workspace with `pnpm --filter @chainops/api test`.

## Troubleshooting

- **`Cannot find module .../pnpm.mjs`**: Corepack is too old. Run `npm i -g corepack@latest`,
  delete `~/.cache/node/corepack/v1/pnpm/<version>`, then run `pnpm --version`.
- **`ERR_PNPM_PACKAGE_MANAGER_SYMLINK_FAILED` / permission denied** on a `node_modules` folder:
  a container created it as root. Remove the folder (`sudo rm -rf <path>/node_modules`) and
  run `pnpm install` again.
- **Port 5432 already in use**: another Postgres is running on the host. Stop it, or change
  the published port in your local copy of `infra/compose/compose.dev.yaml`.

## Repository layout

```
apps/api         NestJS API and worker
apps/web         Next.js web app
packages/        Shared packages (contracts, api-client, config)
docker/          Runner container images
infra/           Compose files and init scripts
docs/            Pre-Development Pack, requirements, reviews
```

## Documentation

- [Pre-Development Pack](docs/predev/00-README.md): decisions, conventions, contracts and plan
- [Local setup and CI outline](docs/predev/02-Platform/Local-Setup-and-CI-Outline.md)
- [Agent instructions](AGENTS.md)
- [Requirements](docs/requirements/)
- [Architecture decisions](docs/predev/01-Decisions/ADR/)
- [Contributing](CONTRIBUTING.md) and [security policy](SECURITY.md)

## Licence

[Apache License 2.0](LICENSE). See [NOTICE](NOTICE).
