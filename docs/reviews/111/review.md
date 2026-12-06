# Claude Review - #111 Stand-ins for the M2 facades

## 1. Phase and reviewed revision
- Handoff: docs/reviews/111/handoff.md
- Module / developer / tool: M2 / Member 2 (local git author Dulmina03) / Antigravity (Gemini 4 Hydrogen)
- Review range: d907a4bd5bc7f45c8312374cfe8fbf6a5ff028c2...28c890e3759be987e85b2b1ca89b88f3508b1f27 (branch 111-m2-facade-stand-ins, PR none)
- Revision check: handoff matches the code. The merge-base equals the stated base. The 10 changed files match section 4. After the reviewed SHA, only `docs/reviews/111/handoff.md` was added (7941677).
- Reviewer: Claude (claude-opus-5-5), 2026-12-06
- Skills applied: code-review + documentation-consistency (contract C-022/C-026/C-027 check only; no security surface)

## 2. Overall decision
**PASS WITH WARNINGS** - The stand-ins implement the contract types, the suites pass, and the fail-closed bindings follow the M5 pattern without crossing module boundaries. The registry stand-in's "latest release" logic differs from C-026, and the shared suite locks in an empty-state behaviour that no decision covers.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R111-01 | Medium | apps/api/test/support/stand-ins/m2/registry-read.stand-in.ts:70 | `listLatestReleases` picks the "newest" Active entry per environment by `version`. C-026 says version vN is counted per family (project, environment, contract name), and RegistryStatus allows one `active` entry per family, so one environment can hold several Active entries from different families. Example: Token v3 (confirmed earlier) and Vault v1 (confirmed later) are both Active in one environment. The stand-in returns Token v3, although Vault v1 is the newest. Consumers (M5 dashboard, release report) would build against wrong data, and the real side would fail the shared suite or copy the bug. | Choose by `confirmedAt` (newest), not `version`. Add a suite case with two Active families in one environment. | CONFIRMED (Contract-Catalogue C-026 rules; Shared-Enums §43 `active` "at most one per family") | Open |
| R111-02 | Medium | apps/api/src/modules/m2-deployment/public/registry-read.int.spec.ts:113 | The shared suite asserts that an environment with no Active entry (Sepolia, `local_network_reset` only) is left out of `listLatestReleases`. `LatestRelease.release` is typed `ReleaseEvidence \| null`, which suggests the real service lists such an environment with `release: null`. The stand-in can never return `null`. The latest-release empty state is still open (FINAL-IMPLEMENTATION-READINESS M5.6.F01 "latest release definition … empty states"). | Remove the omission assertion, or mark it `ASSUMPTION:` and raise the question with M5 in the PR. If `null` is intended, let the stand-in take seeded environments and return `release: null` for them. | POSSIBLE (to confirm: an M5/M2 owner answer on the empty state) | Open |
| R111-03 | Low | apps/api/test/support/stand-ins/m2/registry-read.stand-in.ts:86 | `getLatestDeployments` returns one summary per environment (newest `requestedAt`). C-026 does not define what "latest deployments" means (per environment, or last N). The choice has no `ASSUMPTION:` label (R6). | Add `// ASSUMPTION: one latest attempt per environment; if C-026 means last N, change the reducer and the suite.` | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| [AC-T-M2-001] Contract suites pass against the stand-ins | Met | Met | Re-run: `vitest run --project integration src/modules/m2-deployment/public/` → 3 files, 9 tests passed |
| Scope: stand-ins for DeploymentAttemptPort, DeploymentLifecycleHooks, RegistryReadService; suite skeletons; TEMP-STAND-IN bindings | Met | Met, with warnings R111-01…03 | Each stand-in `implements` the `@chainops/contracts` type. Each suite sits in `public/` and uses `defineContractSuite`, per the stand-ins README. `temp-stand-in.providers.ts` binds the three tokens and fails closed; `temp-stand-in.providers.spec.ts` passes. |
Not counted as requirements (proposals or open questions): the M5.6.F01 latest-release empty state (open; see R111-02)

## 7. Security observations
No security surface is touched. The TEMP-STAND-IN providers reject every call (R1 fail-closed), the same as the M5 bindings. `src/` does not import test code. No `packages/contracts/**` change (R4). No cross-module import: `notReady` is copied, not imported from M5 (R3). The fixtures contain no secrets, keys or RPC URLs (R7). The attempt port lowercases wallet addresses, which matches the Jobs-and-Events `<walletAddress lowercase>` key, and the choice carries an ASSUMPTION label.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS (29 files, 266 tests) | PASS (29 files, 266 tests) at 7941677 (code identical to 28c890e) |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/public/` | PASS (3 files, 9 tests) | PASS (3 files, 9 tests) |
| `pnpm lint` / `pnpm typecheck` | PASS | not re-run (the pre-commit hooks ran on each commit; CI will confirm) |
- Coverage and the quality of the tests: the suites test only what the contracts promise, with negative cases (not found, idle project, other chain, other wallet). No `.only` or `.skip`.
- Missing tests: two Active families in one environment (R111-01).

## 9. Unverified items
- `pnpm lint` was not re-run locally. To verify, check the CI `lint` job on the PR.
- The real side of each suite is deferred to the tickets that build the real facades, as the README requires.

## Review round 2
- Reviewed revision: 5596613ade0570b92f8953eab188e6229e569dec (fixups 9bdeace, 5596613), previous 28c890e3759be987e85b2b1ca89b88f3508b1f27
- Revision check: merge-base with origin/main is still d907a4bd (no rebase). `git diff 28c890e..5596613` changes only `registry-read.stand-in.ts`, `registry-read.int.spec.ts` and the handoff, as Fix round 1 says. After 5596613, only `docs/reviews/111/handoff.md` changes (d002ef7). No AI co-author trailers. The fixup commits must be autosquashed before the PR (ADR-030 r5).
- Reviewer: Claude (claude-opus-5-5), 2026-12-06

### Outcome of earlier findings
| ID | Outcome | Evidence |
|---|---|---|
| R111-01 | Fixed and verified | `listLatestReleases` now compares `confirmedAt` (stand-in line 70). The new fixture `activeTokenV3` (Token, v3, confirmed 10:30) and `activeV2` (Vault, v2, confirmed 11:00) share `envLocal`. The test expects `activeV2`, so the old version-based logic would fail it. The test discriminates. |
| R111-02 | Fixed and verified | The omission assertion is gone. The test checks only the `envLocal` entry, and an `ASSUMPTION:` comment names the open M5.6.F01 empty state. |
| R111-03 | Fixed and verified | `ASSUMPTION:` comment added above `getLatestDeployments` (stand-in line 82). |

### New findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R111-04 | Low | apps/api/src/modules/m2-deployment/public/registry-read.int.spec.ts:124 | After the R111-02 fix, nothing asserts that a `local_network_reset` entry is never "latest". The only reset fixture is in `envSepolia`, and the test now looks only at `envLocal`. A real side that returns `{ environmentId: envSepolia, release: resetSepolia }` would pass, although the test name still says "excludes … reset" (ADR-027 rule 3.5). | Add an assertion that holds under both empty-state options, for example `expect(releases.find((r) => r.environmentId === envSepolia)?.release ?? null).toBeNull()`. | CONFIRMED | Open |
| R111-05 | Low | apps/api/test/support/stand-ins/m2/registry-read.stand-in.ts:70 | `confirmedAt` is compared as a string. This is correct only while every value uses the same fixed ISO-UTC format (`…sssZ`). The `IsoUtcString` brand implies that format, and the fixtures follow it. | None needed for now. If the real side compares timestamps, use `Date.parse`. | POSSIBLE (only wrong if a value has another format) | Open |

### Testing (re-run by reviewer at the working tree, code identical to 5596613)
| Command | Handoff result | Re-run |
|---|---|---|
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/public/` | PASS (3 files, 9 tests) | PASS (3 files, 9 tests) |
| `pnpm --filter @chainops/api test` | PASS (29 files, 266 tests) | PASS (29 files, 266 tests) |
| `pnpm lint` / `pnpm typecheck` | PASS | not re-run (the hooks ran; CI will confirm) |

### Decision
**PASS WITH WARNINGS** - R111-01…03 are fixed and verified. Open: R111-04 (Low, owner: Member 2) and R111-05 (Low, POSSIBLE, owner: Member 2). Before the PR, autosquash the fixup commits. Blocking items: none.

## Review round 3
- Change: one assertion added to `registry-read.int.spec.ts` (`envSepolia` release must be absent or `null`), squashed into `test(m2): add m2 contract suites`. Fixups autosquashed and the branch rebased onto main aaee07a (#140 landed; no overlap with M2 files). Final head: see the PR. After the rebase: lint PASS, typecheck PASS, API unit tests PASS (30 files, 273 tests), M2 contract suites PASS (3 files, 9 tests).
- R111-04: Fixed and verified. The integration suite re-run passes (3 files, 9 tests).
- R111-05: still open (Low, POSSIBLE, owner: Member 2). No change needed for now.
- Decision: **PASS WITH WARNINGS**. Blocking items: none.
