# ChainOps

An open-source DevSecOps platform for Solidity smart contracts.
A GitHub push starts a pipeline run (build, test, Slither, policy); after one approval the
contract is deployed (local Hardhat or Sepolia), registered, watched and audited.
Accounts, organizations, projects, roles and permissions sit underneath.

## Status

Early development. The pipeline, deployment, monitoring, governance and platform modules are
being built module by module. See the [Pre-Development Pack](docs/predev/00-README.md) for the plan.

## Tech stack

pnpm monorepo, Node 24, TypeScript (strict, ESM), NestJS (`apps/api`, with the worker as a
second entry point), Next.js (`apps/web`), Drizzle, PostgreSQL 18, pg-boss, viem, Hardhat,
Slither and Docker Compose.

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
infra/           Compose files and init scripts
docs/            Pre-Development Pack, requirements, reviews
```

## Documentation

- [Pre-Development Pack](docs/predev/00-README.md): decisions, conventions, contracts and plan
- [Local setup and CI outline](docs/predev/02-Platform/Local-Setup-and-CI-Outline.md)
- [Agent instructions](AGENTS.md)
- [Requirements](docs/requirements/)
- [Contributing](CONTRIBUTING.md) and [security policy](SECURITY.md)

## Licence

[Apache License 2.0](LICENSE). See [NOTICE](NOTICE).
