# Review Handoff - #95 Encrypted GitHub App credentials and first-run setup

## 1. Phase
- Ticket: #95 / T-M1-003 - feat(m1): add encrypted GitHub App credentials and first-run setup
- Module: M1 Pipeline & Execution
- Developer: Trishan (UNAVAILABLE - local git author used)
- Development tool: Antigravity (Gemini 4 Hydrogen)
- Date: 2026-12-06

## 2. Objective
Store GitHub App credentials encrypted with ADR-016 envelope encryption (`HKDF-SHA256` + `AES-256-GCM`) in an M1-private table, and expose a `/setup` API protected by a one-time `CHAINOPS_SETUP_TOKEN` and single-use manifest `state` that turns off once an App exists.

## 3. Implemented
- M1-private tables `pipeline.github_app_credentials` and `pipeline.github_setup_sessions` with single migration `0012_m1_add_github_app_credentials.sql`.
- Reusable ADR-016 envelope encryption helper (`encryptEnvelope`, `decryptEnvelope`, `deriveSubkey`, `buildKeyRing`) and `DataEncryptionService` under `apps/api/src/modules/m1-pipeline/infra/crypto/envelope-encryption.ts` (with unit tests in `envelope-encryption.spec.ts`).
- `GithubAppCredentialsRepository`, `GithubSetupService` (`.env` override support, one-time setup token + single-use 1 h state, no network call inside DB tx, logs `appId` only), and `@Public()` `/setup` routes (`GET /setup/status`, `POST /setup/start`, `POST /setup/complete`) with integration tests in `github-setup.int.spec.ts`.

## 4. Changed files
A	apps/api/db/migrations/0012_m1_add_github_app_credentials.sql
A	apps/api/db/migrations/meta/0012_snapshot.json
M	apps/api/db/migrations/meta/_journal.json
A	apps/api/src/modules/m1-pipeline/application/github-setup.int.spec.ts
A	apps/api/src/modules/m1-pipeline/application/github-setup.service.ts
A	apps/api/src/modules/m1-pipeline/http/github-setup.controller.ts
A	apps/api/src/modules/m1-pipeline/http/github-setup.schema.ts
A	apps/api/src/modules/m1-pipeline/infra/crypto/envelope-encryption.spec.ts
A	apps/api/src/modules/m1-pipeline/infra/crypto/envelope-encryption.ts
A	apps/api/src/modules/m1-pipeline/infra/github-app-credentials.repository.ts
A	apps/api/src/modules/m1-pipeline/infra/tables/github-app-credentials.table.ts
M	apps/api/src/modules/m1-pipeline/pipeline.http.module.ts
M	apps/api/src/modules/m1-pipeline/pipeline.module.ts

## 5. Approved references
- `AGENTS.md` - root rules (R1-R11, Git workflow, no secrets)
- `docs/predev/06-AI-Dev-Kit/modules/M1/AGENTS.md` - M1 scope, security rules
- `docs/predev/01-Decisions/ADR/ADR-016-secrets-and-keys.md` - rules 1-3, 6 (HKDF-SHA256, AES-256-GCM, `v1.<kid>.<iv>.<ct>.<tag>`, AAD, setup token, `.env` overrides)
- `docs/predev/01-Decisions/ADR/ADR-018-github-integration-security.md` - GitHub App manifest & token security
- `docs/predev/05-Security/Security-Decisions.md` - secret redaction & setup guards
- `docs/predev/02-Platform/Configuration-List.md` - `CHAINOPS_DATA_KEY`, `CHAINOPS_DATA_KEY_PREVIOUS`, `CHAINOPS_SETUP_TOKEN`, `CHAINOPS_INSTALL_ID`, `CHAINOPS_GITHUB_APP_*`
- `docs/predev/04-Contracts/Permission-Catalogue.md` - `@Public()` for GitHub App setup
- `docs/predev/04-Contracts/Error-Codes.md` - `M1_SETUP_TOKEN_INVALID`, `M1_SETUP_ALREADY_COMPLETED`
- Not approved / open: see Section 8 (`ASSUMPTION:` items)

## 6. Acceptance criteria
| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| [AC-T-M1-003] Encrypt/decrypt round-trip unit test; wrong key fails | Met | `pnpm test` (`envelope-encryption.spec.ts`, 6/6 tests passed) |
| [AC-T-M1-003] Setup token single use | Met | `pnpm test:int` (`github-setup.int.spec.ts`, `[AC-T-M1-003] rejects wrong setup token and allows setup token to start only once`) |
| [AC-T-M1-003] Secrets absent from logs | Met | `pnpm test:int` (`github-setup.int.spec.ts`, `[AC-T-M1-003] keeps setup token, PEM, webhook secret, and client secret absent from logs`) |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm lint` | Full monorepo ESLint + Prettier + token check | PASS | 7/7 turbo tasks passed |
| `pnpm typecheck` | Full monorepo `tsc --noEmit` | PASS | 6/6 turbo tasks passed |
| `pnpm test` | Full monorepo unit tests | PASS | `@chainops/api`: 31 files, 279 tests passed |
| `pnpm test:int` | Full API integration suite (Testcontainers PG 18) | PASS | 26 files, 202 tests passed |
- Coverage: UNAVAILABLE - not requested by vitest run
- Not run, and why: `pnpm test:e2e` — no web UI in this ticket
- Test limitations: `GitHubManifestClient` is mocked in `github-setup.int.spec.ts` (no outbound GitHub API call)

## 8. Known limitations and unfinished items
- `ASSUMPTION:` `kid` in `buildKeyRing` defaults to `"k1"` (current) and `"k0"` (previous); if `chainops keys rotate` expects content-derived kids, update `buildKeyRing`.
- `ASSUMPTION:` `deriveSubkey` encodes `CHAINOPS_INSTALL_ID` as UTF-8 bytes of the UUID string.
- `ASSUMPTION:` `github_setup_sessions` uses `singletonKey = 'default'` so `CHAINOPS_SETUP_TOKEN` can start the manifest flow at most once; if retrying an abandoned setup before completion is desired, enforce single-use on completion instead.
- Open questions for owners: confirm `kid` naming convention for `chainops keys rotate` and whether `CHAINOPS_SETUP_TOKEN` should be consumed on `/setup/start` (strictest, chosen) or on `/setup/complete`.

## 9. Git
- Base branch: main
- Base commit SHA: d2308548296d1799104dbe296ba5385f2f96ecc9
- Implementation branch: 95-github-app-credentials-setup
- Reviewed implementation commit SHA: 7d5efb4437a322b2c1fe8d06864231a5a5931873
- Pushed to origin: no
- Working tree at handoff: clean
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `d2308548296d1799104dbe296ba5385f2f96ecc9...7d5efb4437a322b2c1fe8d06864231a5a5931873`
- Focus first on: `apps/api/src/modules/m1-pipeline/infra/crypto/envelope-encryption.ts`, `apps/api/src/modules/m1-pipeline/application/github-setup.service.ts`, and `apps/api/db/migrations/0012_m1_add_github_app_credentials.sql`
- Security surfaces touched (A-K from the security invariants): secrets/envelope encryption (ADR-016), `@Public()` setup routes & one-time setup token, log redaction
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api test`, `pnpm --filter @chainops/api test:int`
- Out of scope, don't review: `packages/contracts/**` (untouched)
