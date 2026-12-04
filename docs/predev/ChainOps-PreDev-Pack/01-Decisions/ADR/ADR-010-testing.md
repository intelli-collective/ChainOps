# ADR-010 — Testing

Status: Accepted (owner, 2026-12-03, Gate 1) — routine items accepted with the recommendation [Gate1 routine, IMP-X-047…049]. OPEN parts: the coverage percentage (70 % for `domain/` folders from sprint 3) is an ASSUMPTION for review at the sprint-2 retrospective.

Terms used here:
- **Unit test**: tests one function or class with no database, network or Docker.
- **Integration test**: tests our code with real PostgreSQL (and pg-boss) started for the test.
- **E2E (end-to-end) test**: drives the web app in a real browser against the full Compose stack.
- **Testcontainers**: a library that starts Docker containers (here PostgreSQL) from inside a test.
- **Fixture**: fixed test data that every module uses.
- **Stand-in**: a test double that follows a published contract, used until the real module exists.
- **AC**: acceptance criterion from S-REQ (`AC-…` IDs).

## Context
- S-REQ `09-Verification/Test-Strategy.md` (PROPOSED layers: unit for rules, integration for PostgreSQL jobs and handoffs, webhook fixtures, container cleanup and masking, Local Hardhat chain, end-to-end traceability); `Coverage-Matrix.csv` (380 test records); "tests must demonstrate business-effect uniqueness despite at-least-once work"; NFR-008, NFR-014, NFR-015.
- The December 2026 reconciliation tests (approval, self-approval, auto-approval, reevaluation, archive, organization rules) must exist as named tests.
- Gate 1: NestJS 12 [OQ-01]; Drizzle 0.45 [OQ-03]; PostgreSQL 18 for hosted [OQ-04]; the "80 % coverage gate" **product feature** is out of MVP [OQ-24] — that is a pipeline feature for user repositories and is unrelated to this ADR's coverage rule for the ChainOps codebase.
- Integration plan: one shared correlation fixture (S-REQ illustrative values: ChainVault run #128, Escrow v1.4).

## Decision

### Tools (IMP-X-047)
1. **Vitest 5** for unit and integration tests in `apps/api`, `apps/web` and `packages/*` (Nest 12's default for ESM). Decorator metadata through the SWC transform. Week-1 spike: Nest 12 DI + Vitest + SWC.
2. **Testcontainers 12** with `postgres:18-alpine` for integration tests. One container per test file group; each test runs inside a transaction that is rolled back, or uses a fresh schema. Tests that check transactions, `SKIP LOCKED`, constraints or pg-boss use real PostgreSQL — never mocks.
3. **supertest** for HTTP-level API tests.
4. **Playwright** for E2E against `docker compose up` (dev stack), Chromium only in CI.
5. **Chain tests** use the `hardhat-node` Compose service (Hardhat 3.24 node, chain 31337), reset between test files (`hardhat_reset`). No Sepolia in automated tests.
6. **Contract tests**: for each cross-module contract (Phase 3 catalogue), the provider ships a stand-in in `apps/api/test/support/stand-ins/<provider>/` and a shared contract test suite, placed next to the facade in `public/` as `<facade>.int.spec.ts`, that both the stand-in and the real provider must pass (locations as in `02-Platform/Repository-Structure.md` §6).
7. **File names**: `*.spec.ts` (unit, next to the code), `*.int.spec.ts` (integration, next to the code), `apps/web/e2e/**/*.e2e.ts` (Playwright). Vitest projects: `unit`, `integration`.
8. **Commands**: `pnpm test` (unit), `pnpm test:int` (integration, needs Docker), `pnpm test:e2e` (E2E, needs the Compose stack).

### Fixtures and seed data (IMP-X-048)
9. One canonical fixture set in `apps/api/test/support/fixtures/` (the web E2E tests import the same constants) with **fixed UUIDv7 constants**: organization "ChainOps Team" (Owner, Admin, Member users); project "ChainVault" (PM, two Developers, one on the run-approver list); a repository; pipeline configuration v1; run #128 on a placeholder commit SHA; an Escrow artifact (Deployable) and a mock (Test only); Local Hardhat and Sepolia environments; policy v1; an approval; a deployment; Registry entry "Escrow v1.4"; a watcher, event, rule, alert and notification.
10. Each module provides a seeder for its own tables. `pnpm db:seed` runs them in dependency order: M5 → M1 → M4 → M2 → M3.
11. Fixtures contain **no real keys or RPC URLs**. Sepolia RPC values are placeholders (`<SEPOLIA_RPC_URL>`). Local signing uses Hardhat's well-known public test account #0, configured by M1, not written into fixtures.
12. Fixture values are S-REQ illustrative values, not real records.

### ACs → tests, coverage (IMP-X-049)
13. A test that proves a requirement starts its name with the ID in brackets: `it('[AC-M4.4.F02-02] reject without reason fails validation', …)`. Several IDs are allowed: `[AC-…][BR-007]`.
14. A script `pnpm coverage:ids` extracts these IDs and updates `08-Review/Coverage.md`.
15. A PR that changes a feature adds or updates tests for the ACs it touches (Definition of Done, Phase 4).
16. Every job handler has a test that delivers the same job twice and checks the business effect happens once (NFR-008).
17. Coverage: **report only** in sprints 1–2. From sprint 3, a gate of **70 % line coverage for `domain/` folders** (pure rules) per module. No gate for UI or glue code. (ASSUMPTION; review at sprint-2 retro.)

Accepts: IMP-X-047, IMP-X-048, IMP-X-049

## Options considered
- Jest 30: works, but needs extra ESM setup with Nest 12; slower.
- Mocks instead of real PostgreSQL: hide exactly the risky parts (locks, transactions, in-transaction enqueue).
- Each module invents its own test data: cross-module tests and demos would not line up.
- A separate traceability spreadsheet: drifts from code; AI agents do not see it.
- A global 80 % coverage gate from day one: encourages low-value tests.

## Consequences
- Positive: the same IDs and names in every module's tests and in demos; real-database tests catch transaction bugs early.
- Negative: integration tests need Docker (fine: Docker is required anyway) and take minutes in CI.
- Follow-ups: week-1 spike (Vitest + Nest 12 decorators); Phase 4 `Testing-Conventions.md` examples per module; the shared contract test suites come with Phase 3 contracts.

## Security notes
- Security tests are first-class: webhook signature rejection and replay (NFR-009), sandbox escape fixture (ADR-015), signer refusals (ADR-017), cross-tenant 404 (ADR-007).
- No secrets in fixtures, snapshots or CI logs.

## Verification
- CI runs `test-unit` and `test-integration` as required checks (ADR-011); E2E runs nightly and on PRs into `main`.
- `pnpm coverage:ids` output is reviewed in Phase 5 (`Coverage.md`).

## Sources
- npm (checked 2026-12-02, re-checked 2026-12-03): vitest 5.1.2, jest 30.5.2, @playwright/test 1.65.2, testcontainers / @testcontainers/postgresql 12.2.2, hardhat 3.24.0.
- "Vitest is now the primary default for ESM workflows" — https://docs.nestjs.com/migration-guide (checked 2026-12-02).
- `postgres:18-alpine` amd64 + arm64/v8 — https://hub.docker.com/_/postgres (tags checked 2026-12-02).
- S-REQ `09-Verification/Test-Strategy.md`.
- Discovery: `P1-Platform-and-Data.md` IMP-X-047…049.
