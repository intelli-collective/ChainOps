# Review Handoff - #497 run apps natively and keep only infra in Docker

## 1. Phase
- Ticket: #497 - chore(infra): run apps natively and keep only infra in Docker
- Module: platform; lead paths touched: `AGENTS.md`, `docs/predev`
- Developer: trishan-dev
- Development tool: Claude Code
- Date: 2026-12-17

## 2. Objective
Daily local development needs 2 containers (postgres, hardhat-node) instead of about 8. api, worker and web run on the host and are debugged from VS Code. The full Compose stack (`pnpm dev`) stays as the optional prod-like check. Production and hosted setup are out of scope.

## 3. Implemented
- `infra/compose/compose.local.yaml`: overlay that publishes postgres (`CHAINOPS_POSTGRES_PORT`, default 5432), hardhat-node (8545) and run-docker-proxy (2375) on `127.0.0.1`.
- `infra/compose/scripts/chainops-local-env.mjs` (`pnpm chainops:init:local`): writes `.env.local-dev` (worker, migrate) and `.env.local-api` (api, no wallet keys) from `.env` with localhost hosts and `.local/storage`.
- Root scripts: `dev:infra`, `dev:infra:runs` (adds the docker proxy), `dev:infra:down`, `dev:packages`, `dev:migrate`, `dev:build:watch`, `dev:api`, `dev:worker`, `dev:web`.
- `.vscode/launch.json` and `tasks.json` (API, Worker, Web, compound "Full local"); `.gitignore` allows them and ignores `.local/`.
- Docs: README, Local-Setup guide (sections 2.0 to 2.0.3, command table), `AGENTS.md` commands and its identical copy in `docs/predev/06-AI-Dev-Kit/`.

## 4. Changed files
- A infra/compose/compose.local.yaml
- A infra/compose/scripts/chainops-local-env.mjs
- A .vscode/launch.json
- A .vscode/tasks.json
- A docs/reviews/497/handoff.md
- M package.json
- M .gitignore
- M README.md
- M AGENTS.md
- M docs/predev/06-AI-Dev-Kit/AGENTS.md
- M docs/predev/02-Platform/Local-Setup-and-CI-Outline.md

## 5. Approved references
- GitHub issue #497
- docs/predev/02-Platform/Local-Setup-and-CI-Outline.md
- ADR-011 rules 14, 15, 17; ADR-015 rule 3; ADR-016 (api never holds wallet keys); CFG-04; SET-01

## 6. Verification run (Linux, Docker, Node 24)
- `pnpm chainops:init:local`, `pnpm dev:infra`: only postgres and hardhat-node ran; both healthy.
- `pnpm dev:migrate`: "Database migrations are up to date".
- `pnpm dev:api`, `pnpm dev:worker`, `pnpm dev:web`: `/api/v1/health/ready` 200, `/internal/health/live` 200, web `/` 200.
- `pnpm dev:infra:runs` started the proxy as a third container; `pnpm dev:infra:down` removed all.
- `docker compose ... config --quiet` valid; `prettier --check .` and eslint on the new script pass.
- Not run: VS Code debugger, a real pipeline run through the proxy, a Local Hardhat deploy, `pnpm dev` regression, `pnpm test`.

## 7. ASSUMPTION and OPEN
- OPEN (lead, AGENTS.md section 8): ADR-011 rule 17 says hardhat-node is never published; ADR-015 rule 3 makes the proxy the only socket holder. The overlay publishes both on loopback only. Alternative for the proxy: keep it unpublished and run the worker in Docker for run tests.
- ASSUMPTION: `RunDockerClient` accepts `tcp://localhost:2375`; if not, pipeline runs need the full stack.
- ASSUMPTION: `pnpm db:seed:demo` and the smee relay stay Compose-only. If a native seed is wanted, it is a follow-up ticket.
- `CHAINOPS_POSTGRES_PORT` exists only in the local env files and the overlay; it is not in Configuration-List.md because the apps never read it.
