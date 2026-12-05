# Review Handoff - #86 build(infra): add compose stack with hot reload and hardhat node

## 1. Phase
- Ticket: #86 / T-P-007 - build(infra): add Compose stack with hot reload and Hardhat node
- Module: platform (shared infra, lead paths `infra/`, root `package.json`; reviewer: lead)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Make `pnpm dev` start the full local stack in Docker (postgres, migrate, api, worker, web, hardhat-node) with hot reload, plus the role init script and the root `dev`, `dev:down`, `dev:reset` and `chainops:init` scripts.

## 3. Implemented
- `infra/compose/compose.yaml`: base services per ADR-011 r14; per-service environment lists (CFG-04: wallet keys worker only, migrator URL migrate only); `stop_grace_period: 45s` on api/worker (r18); hardhat-node not published (r17).
- `infra/compose/compose.dev.yaml` + `dev.Dockerfile`: repo bind mount, dependencies and pnpm store/cache in named volumes, one-shot `deps` service; `tsc --watch` + `node --watch` for api/worker, `next dev` for web; ports on 127.0.0.1 (SET-01); `tunnel` profile with smee-client 5.0.0 that exits 0 when no URL is set.
- `infra/compose/hardhat-node/`: Hardhat 3.24.0 node image (chain 31337) with its own npm lockfile; healthcheck checks `eth_chainId == 0x7a69`.
- `infra/compose/postgres-init/10-chainops-roles.sh`: creates `chainops_migrator` and `chainops_app` from `.env` passwords (psql variables), REVOKE CREATE/TEMPORARY from PUBLIC, GRANT CREATE to migrator (issue #86 comment from #87).
- `infra/compose/scripts/chainops-init.mjs`: copies `.env.example` to `.env` (refuses to overwrite, mode 600), generates the per-install values of Configuration-List §11, prints names only.
- `infra/compose/compose.hosted.yaml`: placeholder for T-P-029.
- Root `package.json`: `dev`, `dev:down`, `dev:reset`, `chainops:init`.

## 4. Changed files
- A infra/compose/compose.dev.yaml
- A infra/compose/compose.hosted.yaml
- A infra/compose/compose.yaml
- A infra/compose/dev.Dockerfile
- A infra/compose/hardhat-node/.dockerignore
- A infra/compose/hardhat-node/Dockerfile
- A infra/compose/hardhat-node/hardhat.config.js
- A infra/compose/hardhat-node/package-lock.json
- A infra/compose/hardhat-node/package.json
- A infra/compose/postgres-init/10-chainops-roles.sh
- A infra/compose/scripts/chainops-init.mjs
- M package.json

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-011-ci-images-compose-contract-rule.md - rules 10, 14, 15, 16, 17, 18
- docs/predev/01-Decisions/ADR/ADR-006-database-hosting-and-connections.md - rules 1, 2, 7, 8
- docs/predev/01-Decisions/ADR/ADR-010-testing.md - rule 5 (Hardhat 3.24 node, chain 31337)
- docs/predev/06-AI-Dev-Kit/Repository-Scaffold-Spec.md - section b.6
- docs/predev/02-Platform/Local-Setup-and-CI-Outline.md - §2 steps 3 and 5, §3, SET-01
- docs/predev/02-Platform/Configuration-List.md - CFG-04, "Services" column, §2 SQL, §11
- docs/predev/03-Shared-Data/Shared-Enums-and-States.md - `local_hardhat` chain 31337
- Not approved / open: base `web` image `chainops-web:local` has no Dockerfile (no ticket owns one; developer chose "image name only" on 2026-12-05).

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| `pnpm dev` on a clean clone brings all services up healthy | Met | `pnpm chainops:init` then `pnpm dev`: postgres, hardhat-node, api, web healthy, worker up; deps, migrate, smee exit 0. First start about 7 min (install), next about 30 s |
| api health returns 200; web loads | Partially met | web `GET /` = 200. api health endpoints do not exist until #88 (T-P-009); `/api/v1/health/live` = 404; healthcheck is a TCP port check (developer decision 2026-12-05) |
| `eth_chainId` on hardhat-node answers the Local chain ID | Met | from the api container to `CHAINOPS_LOCAL_RPC_URL`: `0x7a69`; host `127.0.0.1:8545` not reachable |
| Editing an api file reloads the api without rebuilding the image | Met | appended a line to `apps/api/src/app.module.ts`: tsc incremental build, `Restarting 'dist/main.js'`, same container ID and StartedAt; worker restarted too; edit reverted |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `docker compose ... config --quiet` | merged dev config | PASS | env keys per service checked by name only |
| `pnpm dev` (and `up -d --wait`) | full stack | PASS | `--wait` reports smee `exited (0)`, expected |
| psql `has_database_privilege` / `pg_namespace` | roles | PASS | app: CREATE f, TEMP f; migrator: CREATE t, owns 6 schemas |
| `pnpm chainops:init` | fresh copy in scratch dir; existing `.env` | PASS | mode 600, no missing names; second run refuses with exit 1 |
| `pnpm dev:down` | stack | PASS | |
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | repo | PASS | `eslint infra/compose/scripts/chainops-init.mjs` PASS |
| CI on PR #322 | all checks | PASS | |
| `pnpm dev:reset` | volumes | NOT RUN | deletes dependency and DB volumes |
- Coverage: UNAVAILABLE - infrastructure only, no test code
- Not run, and why: `dev:reset` (destructive); macOS / Windows hosts (none available)
- Test limitations: Linux host with Docker Desktop 29.10.1, Compose 5.5.1 only

## 8. Known limitations and unfinished items
- api healthcheck: switch to `GET /api/v1/health/ready` when #88 merges.
- No web production image; hosted overlay (T-P-029) or a new ticket must supply `chainops-web`.
- Dev containers run as uid 1000; other host uids get `dist/` and `.next/` owned by 1000.
- hardhat-node npm lockfile is 1,203 lines, outside the pnpm workspace.
- Open questions for owners: who owns the web Dockerfile (lead)

## 9. Git
- Base branch: main
- Base commit SHA: 2a06a58ef6b4cb4a331cfed737b0ce9f1b19abd4
- Implementation branch: 86-compose-stack-hot-reload
- Reviewed implementation commit SHA: 5ff8f964bf65a14570e5f34cb1293fc2568dbcee
- Pushed to origin: yes
- Working tree at handoff: clean (except this file)
- PR: https://github.com/intelli-collective/ChainOps/pull/322

## 10. Instructions for Claude's review
- Review range: `2a06a58...5ff8f96`
- Focus first on: secret routing per service in `compose.yaml` (CFG-04); `postgres-init` SQL and quoting; `chainops-init.mjs` (never overwrite, never print values); published ports in `compose.dev.yaml`
- Security surfaces touched: secrets and environment separation, chain node exposure, DB roles
- Documentation consistency check needed: yes, service names and variables against Configuration-List and ADR-011
- Commands to re-run: `docker compose --env-file .env -f infra/compose/compose.yaml -f infra/compose/compose.dev.yaml --profile tunnel config --quiet`; `pnpm lint`
- Out of scope, don't review: `apps/**`, `packages/**`, docker socket proxy (T-M1-014), hosted overlay (T-P-029)

## Fix round 1
- Previous reviewed SHA: 5ff8f964bf65a14570e5f34cb1293fc2568dbcee (base 2a06a58ef6b4cb4a331cfed737b0ce9f1b19abd4)
- New reviewed SHA: 75e322f (base 5a1ac65, rebased: `main` gained #99 pg-boss QueueService). Fixups autosquashed, so every commit SHA changed. Delta: `git range-diff 2a06a58..5ff8f96 5a1ac65..75e322f`

| Finding | Change | Files | Evidence |
|---|---|---|---|
| R86-01 | Empty read-only file mounted over `/repo/.env` in every dev service | `infra/compose/compose.dev.yaml`, `infra/compose/dev-empty.env` (new, empty) | `test -s /repo/.env` false in api, web, worker, migrate, smee, deps |
| Rebase | `migrate.ts` on new `main` reads `CHAINOPS_INSTALL_PROFILE` and `CHAINOPS_RUN_TIMEOUT_MINUTES` (Configuration-List now lists migrate for both); added to the migrate service | `infra/compose/compose.yaml` | migrate exit 0; `pgboss.queue` has 42 rows |
| R86-02 | Not fixed: low, dev-only; accepted as is pending lead view | - | - |
| R86-03 | Not fixed: hardhat-node image for hosted is a T-P-029 / T-P-026 question for the lead | - | - |

Commands re-run on 75e322f's tree: `config --quiet` PASS; `up -d --wait` all healthy in 47 s (deps reinstall for pg-boss); web 200; `eth_chainId` `0x7a69`; api edit → `Restarting 'dist/main.js'`, same container, healthy again; `pnpm dev:down` PASS; `prettier --check infra` PASS.
AC 2 (api health 200) unchanged: still waits for #88 or the lead's acceptance.
