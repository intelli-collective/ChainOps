# Claude Review - #158 feat(m1): add environment and wallet reads and the RPC client factory

## 1. Phase and reviewed revision
- Handoff: docs/reviews/158/handoff.md
- Module / developer / tool: M1 / Dulmina03 / Antigravity
- Review range: 36e0fe09644b17b3e450a601f570b57648c086ab...cc2a31081722ddad5396b85af0d3bfbc2ed29f2f (branch 158-environment-wallet-reads-rpc-factory, PR none; stacked on #141 / PR #382)
- Revision check: handoff matches the code (all SHAs exist; merge-base with origin/main = 29d1bfd as stated; changed-file list identical; only docs/reviews/158/handoff.md after the reviewed SHA)
- Reviewer: Claude (claude-opus-5-5), 2026-12-07
- Skills applied: code-review + security-deployment-review (RPC URL decryption, SSRF, deploy client scope)

## 2. Overall decision
**FAIL** - the production image cannot load `viem`, and the facades fail open when `ctx.projectId` is missing.
Blocking items: R158-01, R158-02

## 3. Critical findings
None

## 4. High findings
### R158-01 `viem` is a devDependency but is now imported by production code
- File: apps/api/package.json:55; apps/api/src/modules/m1-pipeline/public/rpc-client-factory.ts:14-15
- Evidence: `pnpm --filter @chainops/api why viem` → `@chainops/api (devDependencies)` only. `apps/api/Dockerfile:12` runs `pnpm --filter @chainops/api deploy --prod --legacy /out`; reproduced locally: the deploy output has no `node_modules/viem`. The build is plain `tsc`, so nothing bundles it.
- Impact: `PipelineModule` imports `RpcClientFactoryImpl`, so the production API and worker crash at boot with `ERR_MODULE_NOT_FOUND`. Tests and dev do not show it because dev dependencies are installed.
- Recommended fix: move `viem` to `dependencies` in apps/api/package.json (same pinned version) and update the lockfile. ADR-014 already names viem, so this is not a new dependency.
- Status: CONFIRMED - Open

### R158-02 Project scope fails open when `ctx.projectId` is undefined
- File: apps/api/src/modules/m1-pipeline/public/environment-read.facade.ts:77, :88, :105; apps/api/src/modules/m1-pipeline/public/rpc-client-factory.ts:252
- Evidence: `if (ctx.projectId !== undefined && record.env.projectId !== ctx.projectId) return notFound();` - with no `projectId` on the context, every environment id is in scope. `pipeline.environments` has no organization column, so nothing else limits the read. `RunReadServiceImpl` (application/run-read.service.ts:158-159) fails closed: `if (projectId === undefined) return notFound();`.
- Impact: any org-level `CallContext` (optional `projectId`, packages/contracts/src/common/context.ts:47) can read another organization's environment and wallet, and get a **deploy** RPC client (with `sendRawTransaction`) for another tenant's Sepolia RPC. This breaks the C-018 "`project.view` scope" rule and R1.
- Recommended fix: fail closed in all four places (`projectId === undefined` → `PLATFORM_NOT_FOUND` / `[]`), as `RunReadServiceImpl` does. Add unit tests for a context without `projectId` in the facade and factory specs. Remove the ASSUMPTION in the handoff that says the opposite.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R158-03 | Medium | public/rpc-client-factory.ts:190-196 | `getLogs` drops `filter.topics` (it is part of the C-019 type, packages/contracts/src/m1/rpc.ts:87), so M3 gets every log of the address instead of the matching events | Pass `topics` to viem (`client.request({ method: "eth_getLogs", params: [...] })` or the `events`/raw filter form) and add a unit test that asserts the topics reach the RPC | CONFIRMED | Open |
| R158-04 | Medium | public/environment-read.facade.ts:148 | `links.environment(ctx.organizationId, …)` passes an org **id** where `links.environment` expects `orgSlug` (packages/contracts/src/links.ts:69); the web route is `apps/web/src/app/orgs/[orgSlug]`, so the notification link is broken | Resolve the slug through M5's public facade if one exists; otherwise ask M5/lead how producers get `orgSlug` and record it as an OPEN question in the PR. Do not change contracts in this PR | CONFIRMED | Open |
| R158-05 | Medium | public/rpc-client-factory.ts:275-281 | ADR-021 r6.3 requires a 1 MB response cap on the safe RPC transport; the viem `http` transport has none (the #128 probe has one) | Add the cap with a custom `fetchFn` that limits the body, or record it explicitly as part of #375 (shared safe transport) in the handoff and the #375 issue | CONFIRMED | Open |
| R158-06 | Low | public/environment-read.facade.ts:131-132 | `ctx.organizationId !== undefined` is always true (`organizationId` is required in `CallContext`); the ASSUMPTION about a "bare CallContext" is wrong and the dead branch could set the flag without publishing | Remove the check and the ASSUMPTION | CONFIRMED | Open |
| R158-07 | Low | public/rpc-client-factory.ts:177-181 | When viem returns a hash string, the code returns `{} as m1.RpcTransaction`, an empty object typed as a full transaction | Throw `M1_RPC_ERROR` (with `includeTransactions: true`, viem returns objects, so this branch should not happen) | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Balance below 0.02 ETH → one `wallet.balance_low` until it recovers | Met | Met | facade.ts:125-162 conditional update `WHERE balance_low_flagged_at IS NULL` (environments.repository.ts:161) + publish in the same short tx; RPC call outside tx; test `[AC-M1.T027-01] Sepolia emits one…` asserts 1 → 1 → clear → 2 events |
| Contract suites pass (C-018, C-019) | Met | Met (in test) | Re-run: 19 passed, 1 skipped (hardhat-node, no `CHAINOPS_LOCAL_RPC_URL`). R158-01 means the real wiring would not start in production |
| Replace TEMP-STAND-INs for the two tokens | (scope) | Met | temp-stand-in.providers.ts: both bindings and tokens removed; pipeline.module.ts binds the real classes |
Not counted as requirements: handoff's self-named `[AC-M1.T027-02]` (not an AC in the ticket; reviewed as a test only).

## 7. Security observations
- Secrets: RPC URL is decrypted in memory only (rpc-client-factory.ts:263-267) and never returned; `mapRpcError` drops viem's message (which contains the URL) and throws only a code. Descriptor has no URL/ciphertext (tested). OK.
- SSRF: `isAllowedSepoliaRpcUrl` re-checked on every `clientFor`, `redirect: "error"`, 10 s timeout. Missing 1 MB cap (R158-05); DNS pinning deferred to #375 (accepted ASSUMPTION, already tracked).
- Scope / tenant isolation: fails open (R158-02).
- Purpose split: monitor client has no `sendRawTransaction` (tested). The factory is also exported to the API process; C-019 says API use is only for M1 Test connection. Acceptable while no API caller exists; watch in #201.
- Signer / keys: not touched.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS (53 files, 395 tests) | PASS (53 files, 395 tests) |
| `pnpm --filter @chainops/api exec vitest run --project integration …environment-read.int.spec.ts …rpc-client-factory.int.spec.ts src/app-wiring.int.spec.ts` | PASS (19 passed, 1 skipped) | PASS (19 passed, 1 skipped) |
| `pnpm lint`, `pnpm typecheck` | PASS | not re-run (pre-commit hook runs them) |
- Coverage and the quality of the tests: the tests are real; the low-balance test checks event count, the UUID v5 format and that the flag clears.
- Missing tests: context without `projectId` (R158-02); `getLogs` topics (R158-03); a check that production dependencies include `viem` (R158-01 is caught only by an image build).

## 9. Unverified items
- Real Sepolia / Hardhat RPC calls: the hardhat-node test was skipped (no `CHAINOPS_LOCAL_RPC_URL`). Verify with `pnpm dev` running, or in CI.
- Production image boot was not built end to end; R158-01 was confirmed with `pnpm deploy --prod --legacy`, the same step the Dockerfile uses.

---

## Review round 2 - 2026-12-07
- Previous reviewed SHA: cc2a31081722ddad5396b85af0d3bfbc2ed29f2f; new reviewed SHA: 69be506e980cfc619a52c8970bb8ff816e22da5b; delta reviewed: cc2a310..69be506 (fixups 8a7e5fe, 06af7fd, 69be506) + handoff fix round 1 (6bf33ec)
- Revision check: all SHAs exist; only docs after 69be506.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R158-01 | Open | Fixed and verified | viem now in `dependencies` (apps/api/package.json:44); re-ran `pnpm --filter @chainops/api deploy --prod --legacy` → `node_modules/viem` present |
| R158-02 | Open | Fixed and verified | `ctx.projectId === undefined` → `PLATFORM_NOT_FOUND` / `[]` in environment-read.facade.ts (getDescriptor, listForProject, getBalance) and rpc-client-factory.ts `clientFor`; tests in both specs. The int-spec fixture now carries `projectId` (fixture fix, not a weakened check) |
| R158-03 | Open | Fixed and verified | `getLogs` sends `topics` via raw `eth_getLogs`; test asserts the request params include `["0xabc123", null]` |
| R158-04 | Open | Open - owner question | Handoff §8 records `OPEN: links.environment needs orgSlug; CallContext has only organizationId`. Owner: lead + M5, raise in the PR |
| R158-05 | Open | Fixed and verified | `boundedFetch` caps by `content-length` and by streamed byte count; `mapRpcError` unwraps the cause. Test covers a >1 MiB body |
| R158-06 | Open | Fixed and verified | dead check and ASSUMPTION removed |
| R158-07 | Open | Fixed and verified | throws `M1_RPC_ERROR` instead of an empty object |

- New findings:
  - **R158-08 (Low, CONFIRMED)** - public/rpc-client-factory.ts getLogs: a log with null `blockNumber`/`blockHash`/`transactionHash` (pending) is mapped to `0n`/`"0x"`, which looks like a real value. Recommended: throw `M1_RPC_ERROR` or skip such logs. Owner: M1, can be a follow-up.
  - **R158-09 (Low, CONFIRMED)** - the >1 MiB test sends one `res.end()`, so Node sets `content-length` and only the header branch of `boundedFetch` is exercised; the streamed-count branch has no test. Owner: M1, follow-up.
  - **R158-10 (process, CONFIRMED)** - fixup 06af7fd targets 1e82f93 but edits `getBalance`, which first appears in a89990c; `git rebase -i --autosquash` stops with a conflict. A trial rebase with the fixup moved after a89990c succeeds and gives a tree identical to 6bf33ec. Must be done before the PR (Claude does it in the git step).
- Re-run: `pnpm --filter @chainops/api test` PASS (53 files, 397 tests); integration command from the handoff PASS (19 passed, 1 skipped hardhat-node).
- Unverified: lint/typecheck of each intermediate commit after the squash (final tree passes via the pre-commit hook).
- Decision: **PASS WITH WARNINGS** - both High findings fixed and verified; R158-04 (owner question), R158-08 and R158-09 (Low) stay open with owners; R158-10 is handled at squash time.

---

## Review round 3 - 2026-12-07
- Delta reviewed: fixup 4d3ca9e (handoff Fix round 2).

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R158-08 | Open | Fixed and verified | rpc-client-factory.ts getLogs throws `M1_RPC_ERROR` on a null position field; new unit test passes |
| R158-09 | Open | Fixed and verified | chunked >1 MiB test passes; fails when the streamed byte check is disabled (mutation run) |
| R158-10 | Open | Fixed and verified | fixup 06af7fd moved after the balance commit; autosquash clean, final tree identical |
| R158-04 | Open - owner question | Open - owner question | raised in the PR for lead + M5 |

- New findings: none
- Decision: **PASS WITH WARNINGS** - only R158-04 (OPEN owner question, not a code defect) remains.
