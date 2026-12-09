# Review Handoff - #183 Run Slither through the RunSandbox capability

## 1. Phase

- Ticket #183 / T-M4-003 — run Slither through the RunSandbox capability.
- Module M4 Security & Governance.
- Developer Kaveesha Nethmal.
- Development tool Codex.
- Date 2026-12-09.

## 2. Objective

Run the Slither stage through C-008, bind scan evidence to the exact M1 run, and return the persisted C-009 outcome.

## 3. Implemented

- M5 system authorization and live project checks precede the C-007 revision check and sandbox access.
- A T-22 unique claim commits before execution. Terminal replay checks the binding, and finalization uses a compare-and-set. Running claims stay with M1 recovery.
- The 20 MiB byte cap, fatal UTF-8 decoding, depth 64 and 250,000 structural delimiters bound work before severity counting. The private parser preserves validated detector objects up to the point where #207 can consume them before finalization.
- The worker wires the real Slither service. Policy still rejects through the partial facade and retains its stand-in contract coverage.

## 4. Changed files

- A `apps/api/src/modules/m4-governance/application/slither-output.ts`
- A `apps/api/src/modules/m4-governance/application/slither-stage.service.ts`
- M `apps/api/src/modules/m4-governance/application/temp-stand-in.providers.ts`
- M `apps/api/src/modules/m4-governance/governance.jobs.module.ts`
- M `apps/api/src/modules/m4-governance/public/stage-service.int.spec.ts`
- M `apps/api/src/worker-wiring.int.spec.ts`
- M `apps/api/src/worker.module.ts`
- M `apps/api/test/support/m1/governance-runs.ts`

## 5. Approved references

- The M4 owner approved the architecture, native empty-result handling, validation limits, and size exception. [Checkpoint 2 authorization](https://github.com/intelli-collective/ChainOps/issues/183#issuecomment-7543136960)
- `docs/predev/01-Decisions/ADR/` — ADR-015 r2.3 and r6, ADR-020 r6–7, ADR-021 r4–5, ADR-022 r6, ADR-026 r2/r8/r13, ADR-030 and ADR-031.
- `docs/predev/04-Contracts/Contract-Catalogue.md` — C-001, C-007, C-008 and C-009. `docs/predev/03-Shared-Data/` — Shared-Tables T-22 and Shared-Enums-and-States scan and severity values.
- `docs/predev/07-Development-Plan/Spike-Results/SP-05a.md` and `apps/api/test/fixtures/chainvault/README.md` — observed exit 255 with successful finding output and the ChainVault finding counts.
- Slither 0.11.6 omits an empty detector array. M4 accepts the exact empty results object only with exit 0, no timeout, and a successful envelope with null error. [Pinned Slither source](https://github.com/crytic/slither/blob/0.11.6/slither/__main__.py#L950)
- Requirements FR-M4-001 to FR-M4-003, M4.1.F01 and BR-003.
- Open LATER-M4-001 detector mapping and normalization, and LATER-M4-002 observations. [#207](https://github.com/intelli-collective/ChainOps/issues/207)

## 6. Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| #183 documented success, failure and timeout result | Met | Shared C-009 Slither contract, exit matrix and timeout tests in `stage-service.int.spec.ts` |
| #183 oversized output produces a failed scan | Met | Capability rejection and oversized returned bytes both persist `unreadable_output` with zero counts |
| AC-M4.1.F01-01 | Met | Real C-007, M5 and PostgreSQL checks bind the exact non-main revision and reject project, capability and evidence mismatches |
| AC-M4.1.F01-02 | Partially met | M4 persists timeout with zero counts. M1's existing handler test covers `execution_error` and Cleanup dispatch with a stand-in |
| AC-M4.1.F01-03 | Not verified | Production sandbox Cleanup belongs to M1 and requires the real capability |

## 7. Verification

| Command | Scope | Result | Notes |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` | Local workspace | PASS | Node 24.23.0 and pnpm 12.25.1. API unit suite 410 passed. Final lint and commit hook passed after the whitespace follow-up. |
| `pnpm exec eslint scripts .github/scripts/test/ticket-contract-checks.test.mjs`, `node --test ".github/scripts/test/*.test.mjs"` | Local CI scripts | PASS | 64 tests passed. |
| `pnpm --filter @chainops/api test:int stage-service.int.spec.ts worker-wiring.int.spec.ts run-sandbox.int.spec.ts security-scans.int.spec.ts default-policy.int.spec.ts` | Local focused PostgreSQL 18 and contracts at `3553b41` | PASS | 63 tests passed across 5 files. |
| `pnpm test:int` | Local full PostgreSQL 18 integration | PASS | 529 passed, 1 skipped across 67 files. The run began as the whitespace follow-up was being committed. The pinned CI run below independently verifies the exact revision. |
| `pnpm openapi:generate`, migration journal, Drizzle check and generation | Local drift checks | PASS | Tracked artifacts matched. |
| `bash .github/scripts/migrations-apply.sh` | Local PostgreSQL 18 | PASS | Fresh and upgrade each applied 25/25 migrations. |
| [CI](https://github.com/intelli-collective/ChainOps/actions/runs/48249676068) and [E2E](https://github.com/intelli-collective/ChainOps/actions/runs/48249675981) | Pinned implementation SHA | PASS | All checks except the separate PR title check passed. Integration passed 529 with 1 optional RPC test skipped. |
| [PR title check](https://github.com/intelli-collective/ChainOps/actions/runs/48249676068/job/148116929191) | Exact requested draft title | FAIL | The repository requires a lowercase subject. |

- Coverage UNAVAILABLE - coverage collection was disabled.
- Not run locally — the optional Local Hardhat RPC test requires `CHAINOPS_LOCAL_RPC_URL`. Production Slither/Cleanup and SP-05a reproduction are outside this phase.
- Tests use the real worker DI, M5 permission service, C-007 and PostgreSQL 18 with a supplied RunSandbox stand-in. Commit-scoped races use a private migrated database because the service commits between calls.
- Clean-main baseline at the base SHA passed lint, typecheck, unit, build, OpenAPI and migration checks. Integration passed 496 with one optional skip. Frozen install first hit a permissions error in the original checkout and passed in the clean worktree used here.

## 8. Known limitations and unfinished items

- #226 owns the fixed offline argv, detector/JSON/fail-on settings, remaining run budget, shared output path and fresh, contained retrieval. M4 requests the configured Slither timeout, which defaults to ten minutes, and passes a random relative basename to avoid collisions. Hostile-repository integrity remains a provider and sandbox boundary. [M1 owner notification](https://github.com/intelli-collective/ChainOps/issues/226#issuecomment-7543137522)
- M1 commits the Slither stage start before C-009. C-007 exposes Build and Test status and revision binding, while M1 owns the stage marker, lease, interruption and Cleanup. A duplicate with a running claim receives `UnavailableError` and cannot reclaim it.
- #207 can normalize the validated in-memory detectors before T-22 becomes terminal. Historical terminal scans retain counts after Cleanup. [#207](https://github.com/intelli-collective/ChainOps/issues/207)
- The authorized size exception covers 985 handwritten changed lines on the implementation revision. The shared contract, output matrix, and PostgreSQL authorization and concurrency tests account for most of the additions.
- The requested draft title uses capitalized product names. The repository title check requires a lowercase subject. Title resolution stays open for the owner.

## 9. Git

- Base branch `main`.
- Base commit SHA `c602dfce760721c67d02ec706a1b1167ab05e688`.
- Implementation branch `183-run-slither-through-sandbox`.
- Reviewed implementation commit SHA `3553b41de9d10910ad79a09183e2085bb65f8676`.
- Pushed to origin yes.
- Working tree clean after the handoff commit.
- Draft PR and human review request for Trishan0 as M4 backup, M1 owner and worker wiring owner. [PR #397](https://github.com/intelli-collective/ChainOps/pull/397)

## 10. Instructions for Claude's review

- Review range `c602dfce760721c67d02ec706a1b1167ab05e688...3553b41de9d10910ad79a09183e2085bb65f8676`.
- Focus first on scoping before evidence access, unique-claim races and CAS recovery, precedence of timeout and exit 255, exact native-empty handling, resource caps, and the worker DI graph.
- Security surfaces B (authorization), C (governance evidence), G (sandbox boundary), J (logging), and K (timeouts and retries).
- Documentation consistency check needed for ADR-015, ADR-021, ADR-026, C-008/C-009 and the #226 guarantees.
- Re-run `pnpm --filter @chainops/api test:int stage-service.int.spec.ts worker-wiring.int.spec.ts run-sandbox.int.spec.ts security-scans.int.spec.ts default-policy.int.spec.ts`.
- Review boundary — production M1 sandbox and Cleanup, #207 detector normalization, Policy evaluation and unrelated providers remain separate tickets.

## Fix round 1

- Base `main` at `c602dfce760721c67d02ec706a1b1167ab05e688`. Previous implementation `3553b41de9d10910ad79a09183e2085bb65f8676`. Corrected implementation `cae7c78de862553488be009487328f4e4964cd03`.
- ADR-030 fixup autosquashed into the original feature commit. The original review at `0c07ab0` was replayed as `b8a6ef7` with the same file blob, author and author timestamp. [Original independent review](https://github.com/intelli-collective/ChainOps/blob/0c07ab0d11c39246422ba0c5e08e061b55453905/docs/reviews/183/review.md) · [M4 owner dispositions](https://github.com/intelli-collective/ChainOps/issues/183#issuecomment-7543825572)

| Finding | Disposition and evidence |
| --- | --- |
| R183-01 | A matching running claim now throws the existing `NonRetryableJobError` with `PLATFORM_INTERNAL_ERROR`. The condition is an unexpected stage state in M1's single-claim path. M1 only claims queued runs, maps stage exceptions to Execution error and attempts Cleanup dispatch, and treats an escaping post-claim exception as non-retryable. The tests prove a concurrent duplicate and a replay after failed finalization cannot access the sandbox again. Genuine database and sandbox outages still throw `UnavailableError`. |
| R183-02 | Accepted as a #226 production dependency. The provider must reject oversize during bounded retrieval before buffering or allocating based on an unbounded file size. [#226 follow-up](https://github.com/intelli-collective/ChainOps/issues/226#issuecomment-7543826056) |
| R183-03 | #207 must commit normalized findings and successful scan finalization in one transaction. A failed or lost finalization rolls back findings from that attempt. [#207 follow-up](https://github.com/intelli-collective/ChainOps/issues/207#issuecomment-7543826564) |
| R183-04 | Verified draft PR #397 uses `feat(m4): run slither through the sandbox capability`. [Passing title check after rename](https://github.com/intelli-collective/ChainOps/actions/runs/48253013006/job/148128056252) |

The two new boundary tests accept depth exactly 64 and exactly 250,000 structural delimiters. The invalid cases now exceed those bounds by one. The existing exit-255 `success: false` and invalid UTF-8 tests remain in the matrix.

The owner accepted partial verification of AC-M4.1.F01-02 and unverified production Cleanup for AC-M4.1.F01-03. Production sandbox, interruption recovery and Cleanup remain with #226. The owner authorized the original 985-line exception subject to lead confirmation. The corrected implementation totals 1,009 changed lines, including the focused regression coverage.

Validation on rebased head `b8a6ef7`:

- Frozen install, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, CI-script lint and all 64 CI-script tests passed. OpenAPI and Drizzle drift checks passed. PostgreSQL 18 fresh and upgrade checks each applied 25/25 migrations.
- `pnpm --filter @chainops/api test:int stage-service.int.spec.ts execute-run.handler.int.spec.ts worker-wiring.int.spec.ts run-sandbox.int.spec.ts security-scans.int.spec.ts default-policy.int.spec.ts` passed all 75 focused tests.
- Local `pnpm test:int` first failed to start PostgreSQL for `webhook.controller.int.spec.ts` because RootlessKit could not bind port 32816. The same command passed on retry across all 67 files, with 531 tests passed and one optional Local Hardhat RPC test skipped.
- Rebased CI passed every check, including title and full integration, and the separate E2E workflow passed. [CI](https://github.com/intelli-collective/ChainOps/actions/runs/48253013006) · [E2E](https://github.com/intelli-collective/ChainOps/actions/runs/48253013591)

For targeted Claude review, compare `git diff 3553b41de9d10910ad79a09183e2085bb65f8676 cae7c78de862553488be009487328f4e4964cd03`. The delta is confined to `slither-stage.service.ts` and `stage-service.int.spec.ts`. Prioritize the thrown error classification at the M1 boundary, preservation of interrupted claims and genuine infrastructure errors, and the exact parser limits. Re-run the focused command above.
