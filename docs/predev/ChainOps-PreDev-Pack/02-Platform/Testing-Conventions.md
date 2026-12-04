# Testing Conventions

**Purpose:** rules for writing tests so every module tests the same way, real risks are tested against real PostgreSQL, and every test that proves a requirement is traceable to its AC.
**Scope:** unit, integration, contract, chain and E2E tests in the ChainOps repository. Not in scope: the product's own pipeline test stage for user repositories (M1 feature).
**Read with:** ADR-010 (decisions), ADR-008 (job idempotency), ADR-011 (CI checks), ADR-015 (sandbox tests).

Terms: **Unit test** = no database, network or Docker. **Integration test** = real PostgreSQL via Testcontainers. **Contract test** = the shared test suite that a provider and its stand-in must both pass. **Fixture** = the shared test data set. **AC** = acceptance criterion ID from S-REQ.

Tools (ADR-010): Vitest 5, Testcontainers 12 (`postgres:18-alpine`), supertest, Playwright, the `hardhat-node` Compose service.

---

### TST-01 — Name files by test type: `*.spec.ts` (unit), `*.int.spec.ts` (integration), `apps/web/e2e/**/*.e2e.ts` (E2E).
✅
```
modules/m4-governance/domain/approval-rules.spec.ts
modules/m4-governance/infra/approvals.repo.int.spec.ts
```
❌
```
tests/test1.ts
modules/m4-governance/approvals.test.integration.js
```
Why: CI picks tests by pattern into `test-unit` / `test-integration`. — ADR-010 rule 7

### TST-02 — A test that proves a requirement starts its name with the ID in brackets.
✅
```ts
it('[AC-M4.4.F02-02] rejecting without a reason fails validation', async () => { … });
```
❌
```ts
it('should work', async () => { … });
```
Why: `pnpm coverage:ids` builds `Coverage.md` from these names. — ADR-010 rules 13–14

### TST-03 — Use real PostgreSQL for anything with transactions, locks, constraints or pg-boss.
✅
```ts
const pg = await new PostgreSqlContainer('postgres:18-alpine').start();
```
❌
```ts
vi.mock('../db', () => ({ transaction: (fn) => fn(fakeTx) }));
```
Why: mocks hide exactly the risky parts (outbox, `SKIP LOCKED`, uniqueness). — ADR-010 rule 2

### TST-04 — Isolate integration tests: roll back a transaction per test or use a fresh schema.
✅
```ts
beforeEach(() => tx = await db.beginTestTx()); afterEach(() => tx.rollback());
```
❌
```ts
// tests share rows and depend on running order
```
Why: parallel tests must not interfere. — ADR-010 rule 2

### TST-05 — Unit tests do not touch the database, network, Docker or the clock directly.
✅
```ts
const clock = fixedClock('2026-12-03T10:00:00Z');
expect(isApprovalExpired(approval, clock)).toBe(false);
```
❌
```ts
expect(isApprovalExpired(approval)).toBe(false); // uses Date.now()
```
Why: fast and repeatable tests for `domain/` rules. — ADR-010 rule 1

### TST-06 — Use the shared fixtures and their fixed IDs; do not invent parallel test data.
✅
```ts
import { fx } from '../../test/support/fixtures'; // apps/api/test/support/fixtures
await seed(fx.project.chainVault, fx.run.r128);
```
❌
```ts
const project = { id: randomUUID(), name: 'Test Project 1' };
```
Why: cross-module tests and demos use the same names and IDs. — ADR-010 rules 9–10

### TST-07 — Fixtures and snapshots never contain real keys, tokens or RPC URLs.
✅
```ts
sepolia: { rpcUrl: '<SEPOLIA_RPC_URL>' }
```
❌
```ts
sepolia: { rpcUrl: 'https://sepolia.<provider>/v3/<real-key>' }
```
Why: the repository is public (ASSUMPTION F-5); secrets in tests leak. — ADR-010 rule 11

### TST-08 — Every job handler has a "delivered twice → one effect" test.
✅
```ts
await handler(job); await handler(job);
expect(await registry.countFor(attemptId)).toBe(1);
```
❌
```ts
await handler(job); expect(…) // only the happy path once
```
Why: pg-boss delivers at least once (NFR-008). — ADR-010 rule 16, ADR-008 rule 23

### TST-09 — Every handler and guarded route has a "permission denied" and an "archived project" test.
✅
```ts
it('[BR-023] refuses to start a run in an archived project', …)
```
❌
```ts
// only tests as the PM of an active project
```
Why: re-checks at execution time must be proven (NFR-002). — ADR-008 rule 24, ADR-020

### TST-10 — Consume another module through its stand-in from `apps/api/test/support/stand-ins/<provider>/`.
✅
```ts
const gate = new DeploymentGateStandIn({ approved: true, source: 'human' });
```
❌
```ts
await db.insert(m4Schema.runApprovals).values(…); // writing another module's table
```
Why: modules build in parallel against contracts, not tables. — ADR-010 rule 6

### TST-11 — A provider runs the shared contract suite (next to the facade in `public/`, `<facade>.int.spec.ts`) against both its real service and its stand-in.
✅
```ts
describeContract('DeploymentGate', () => realGate);
describeContract('DeploymentGate', () => standInGate);
```
❌
```ts
// stand-in behaviour drifts from the real provider
```
Why: stand-ins must stay truthful. — ADR-010 rule 6

### TST-12 — Chain tests use `hardhat-node` and reset it per file; no Sepolia in automated tests.
✅
```ts
beforeAll(() => rpc.request({ method: 'hardhat_reset', params: [] }));
```
❌
```ts
const client = createPublicClient({ chain: sepolia, transport: http(process.env.SEPOLIA) });
```
Why: fast, free, deterministic; no secrets in CI. — ADR-010 rule 5

### TST-13 — E2E tests use Playwright against the Compose stack and select elements by role or test ID.
✅
```ts
await page.getByRole('button', { name: 'Approve' }).click();
```
❌
```ts
await page.click('div > div:nth-child(3) > button');
```
Why: stable against layout changes. — ADR-010 rule 4

### TST-14 — Security tests are normal tests in the same suites.
✅
```ts
it('[NFR-009] rejects a webhook with a bad signature', …)
it('[NFR-001] returns 404 for another organization\'s run', …)
```
❌
```ts
// "security will be tested manually before the demo"
```
Why: the risky boundaries must not regress. — ADR-010 security notes

### TST-15 — Coverage: report only in sprints 1–2; from sprint 3, 70 % lines in each module's `domain/` folder.
✅
```
vitest --coverage --coverage.include='**/domain/**'
```
❌
```
// tests added only to raise a global percentage
```
Why: meaningful tests on pure rules; percentage is an ASSUMPTION reviewed at the sprint-2 retro. — ADR-010 rule 17
