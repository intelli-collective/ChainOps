# Stand-ins and contract suites

A **stand-in** is a small in-memory implementation of another module's facade. You use it in your
tests until (and after) the real module exists, so modules build in parallel against contracts,
not tables (ADR-010 rule 6, TST-10, TST-11).

## Layout

```text
apps/api/test/support/stand-ins/
  m1/  m2/  m3/  m4/  m5/          one folder per provider module (same names as packages/contracts/src/<provider>/)
    <facade>.stand-in.ts           the stand-in class, e.g. m4/deployment-gate.stand-in.ts
    index.ts                       re-exports the module's stand-ins
apps/api/src/modules/<mX>/public/
  <facade>.int.spec.ts             the shared contract suite, run against the real facade and the stand-in
```

Only the **provider** module writes its stand-in and its contract suite. Consumers import the
stand-in; they never write another module's tables (TST-10, AGENTS.md R3).

## Add a stand-in

1. Take the facade type from `packages/contracts/src/<provider>/` (never redefine it). The stand-in
   `implements` that type, so a contract change breaks the stand-in at compile time.
2. Create `stand-ins/<provider>/<facade>.stand-in.ts`. Keep it in memory: no database, network or
   clock. Let tests set the answer through the constructor, for example
   `new DeploymentGateStandIn({ approved: true, source: "human" })`.
3. Use names and codes from the Rule-0 files only (AGENTS.md R5). Return `Result` values and
   error codes exactly as the real facade does.
4. Use the shared fixture IDs from `../fixtures` as defaults (TST-06). No keys, tokens or RPC URLs
   (TST-07).
5. Export it from `stand-ins/<provider>/index.ts`.

## Add its contract suite

1. Next to the facade, in `src/modules/<provider>/public/<facade>.int.spec.ts` (ADR-010 rule 6),
   define the suite once with `defineContractSuite` from `test/support/contract-suite.ts`. Keep it
   in that spec file: a non-spec file under `src/` is compiled into the app build, which must not
   import test code or Vitest.

   ```ts
   const deploymentGateContract = defineContractSuite<DeploymentGate>(
     "DeploymentGate",
     (gate) => {
       it("[AC-…] refuses a run without an approval", async () => {
         expect(await gate().check(ctx, input)).toEqual(err("…"));
       });
     },
   );
   ```

   The callback gets a function, `gate()`, that returns a fresh implementation for each test.
   Test only what the contract promises (inputs, outputs, error codes), not internals.

2. In the same file, run it against both sides:

   ```ts
   deploymentGateContract("stand-in", () => new DeploymentGateStandIn(/* seeded state */));
   deploymentGateContract("real", () => buildRealGate(/* uses withRollbackTx */));
   ```

3. Until the real facade exists, run only the stand-in side and add the real side in the ticket
   that builds the facade. A behaviour change goes into the suite first; both sides must pass.

## Database helpers for the real side

Integration tests (`*.int.spec.ts`) share one PostgreSQL 18 container that the `integration` Vitest
project starts once, with migrations applied (`test/support/db/global-setup.ts`). Wrap each test
body in `withRollbackTx` from `test/support/db/test-database.ts`; everything it writes is rolled
back, so tests running in parallel do not see each other's rows (TST-04).
