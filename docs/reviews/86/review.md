# Claude Review - #86 build(infra): add compose stack with hot reload and hardhat node

## 1. Phase and reviewed revision
- Handoff: docs/reviews/86/handoff.md
- Module / developer / tool: platform (lead paths) / Dulmina03 / Claude Code (Opus 5.5)
- Review range: 2a06a58...5ff8f96 (branch 86-compose-stack-hot-reload, PR https://github.com/intelli-collective/ChainOps/pull/322)
- Revision check: handoff matches the code (merge-base = 2a06a58; 12 changed files match section 4; only `docs/reviews/86/handoff.md` after 5ff8f96; no co-author trailers; author and committer Dulmina03 on all commits)
- Reviewer: Claude (Opus 5.5), 2026-12-05
- Skills applied: code-review + security-deployment-review (secrets, environment separation, chain node exposure, DB roles) + documentation-consistency

## 2. Overall decision
**FAIL** - AC 2 ("api health returns 200") is not met: the health endpoints belong to #88, which this ticket does not list as a dependency. Only the lead can accept deferring it.
Blocking items: AC 2 (needs #88 or lead acceptance). R86-01 should be fixed before approval.

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R86-01 | Medium | infra/compose/compose.dev.yaml:11 | The bind mount `../..:/repo` also mounts the git-ignored root `.env`. Every dev container (api, web, worker, migrate, smee) can read all secrets, including `CHAINOPS_WALLET_KEY` and `DATABASE_MIGRATOR_URL`. That undoes the per-service lists in compose.yaml (CFG-04, ADR-016) on local installs. Reviewer saw `/repo/.env readable` in the api, web and smee containers (checked with `test -r`; contents not read). | Cover the file in the `x-dev` volumes with an empty read-only file, e.g. `./dev-empty.env:/repo/.env:ro`, and check `test -s /repo/.env` fails in the api container | CONFIRMED | Open |
| R86-02 | Low | infra/compose/compose.dev.yaml:56-57 | `tsc --watch` runs in the background and `node` is exec'd. If tsc crashes, the api keeps serving stale `dist/` with no visible failure beyond the log. | Accept for dev, or note it in the README / Local-Setup later | POSSIBLE | Open |
| R86-03 | Low | infra/compose/compose.yaml (hardhat-node) | ADR-011 r10 names three images (app, web, runner); the new `chainops-hardhat-node` image is not named, so the hosted overlay (T-P-029) has no published image for hardhat-node. | Raise with the lead for T-P-029 / T-P-026 (build on the VPS or publish a 4th image) | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| `pnpm dev` on a clean clone brings all services up healthy | Met | Met (not re-run end to end by the reviewer) | Merged config valid (`config --quiet` re-run PASS); service health shown in handoff run; healthchecks present for postgres, hardhat-node, api, web |
| api health returns 200; web loads | Partially met | Not met (api part) | `/api/v1/health/*` does not exist before #88; compose.yaml api healthcheck is a TCP port check |
| `eth_chainId` answers the Local chain ID | Met | Met | hardhat-node healthcheck requires `0x7a69` (31337, Shared-Enums `local_hardhat`); port 8545 not in any `ports:` |
| Editing an api file reloads without image rebuild | Met | Met (not re-run) | source bind mount + `tsc --watch` + `node --watch-path=dist`; handoff shows same container ID |
Not counted as requirements: web image `chainops-web:local` with no Dockerfile (developer decision, no ticket owns it).

## 7. Security observations
- Environment separation (CFG-04): per-service lists in compose.yaml match the "Services" column of Configuration-List (wallet keys worker only; migrator URL migrate only; App slug/secret/client values api only). Weakened in dev by R86-01.
- Ports: dev publishes only `127.0.0.1:3000`, `:3001`, `:5432` (SET-01, ADR-011 r15); hardhat-node never published (r17).
- DB roles: init script passes passwords as psql variables (`:'name'`), no shell interpolation into SQL; REVOKE CREATE/TEMPORARY from PUBLIC and GRANT CREATE to migrator match Configuration-List §2 and ADR-006 r7.
- `chainops-init.mjs`: `COPYFILE_EXCL` prevents overwriting, mode 600 set before secrets are written, output lists names only (CFG-03).
- No signer, sandbox, webhook verification or permission code touched.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `docker compose ... --profile tunnel config --quiet` | PASS | PASS |
| `pnpm lint` | PASS | PASS |
| CI checks on PR #322 | PASS | PASS (`gh pr checks 322`, all green) |
| `pnpm dev` / hot reload / psql privilege checks | PASS | not re-run |
| `smee-client@5.0.0 --help` | n/a | flags `--url` and `--target` exist |
- Coverage and the quality of the tests: infra only; evidence is manual commands in the handoff, consistent with the code.
- Missing tests: none expected for this ticket; e2e on the stack arrives with T-P-018.

## 9. Unverified items
- Hot reload and file watching on macOS and Windows (WSL 2) hosts: verify on one laptop each.
- `pnpm dev:reset` not run (destructive).
- smee forwarding with a real channel URL: verify when the webhook route exists (M1).

---

## Review round 2 - 2026-12-05
- Previous reviewed SHA: 5ff8f96 (base 2a06a58); new reviewed SHA: 75e322f (base 5a1ac65); delta reviewed: `git range-diff 2a06a58..5ff8f96 5a1ac65..75e322f` (two added hunks only)

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R86-01 | Open | Fixed and verified | `compose.dev.yaml` x-dev volumes mount `./dev-empty.env:/repo/.env:ro`; reviewer saw `.env empty` in api, web, worker, migrate, smee, deps |
| R86-02 | Open | Not fixed (Low, dev only) | - |
| R86-03 | Open | Not fixed (Low, lead question for T-P-029) | - |

- Rebase check: `migrate.ts` on base 5a1ac65 reads `CHAINOPS_INSTALL_PROFILE` and `CHAINOPS_RUN_TIMEOUT_MINUTES`; the migrate service now receives both, matching Configuration-List (Services: migrate). api/worker variables read by the new queue code (`DB_PROFILE`, `CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS`, `CHAINOPS_WORKER_INTERNAL_URL`, `CHAINOPS_WORKER_PORT`) were already passed. Stack re-run on the new tree: all healthy, 42 pg-boss queues created by migrate.
- New findings: none
- Decision: **FAIL** - only AC 2 remains: `/api/v1/health/*` arrives with #88. Turns to PASS WITH WARNINGS (R86-02, R86-03) once the lead (Trishan0) accepts deferring the api half of AC 2 to #88, recorded here with name and date, or once #88 merges and the healthcheck uses `/api/v1/health/ready`.
