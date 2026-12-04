# Claude Review - #82 feat(contracts): add common types, error codes, job names and helpers

## 1. Phase and reviewed revision
- Handoff: docs/reviews/82/handoff.md
- Module / developer / tool: platform (contracts) / Dulmina03 / Claude Code (Claude Opus 5.5)
- Review range: 41283001b11d2ab29e35768872467081e208e885...9857f9163222f299f0b42ec3e4c9ee54af985a8a (branch 82-add-common-contract-types, PR https://github.com/intelli-collective/ChainOps/pull/310)
- Revision check: handoff matches the code (SHA exists; merge-base = stated base; 29 changed files match §4; commits after 9857f91 touch only docs/reviews/82/handoff.md; 3 code commits, each with `Refs #82`; no co-author trailers; no `.only`/`.skip`)
- Reviewer: Claude (Claude Opus 5.5), 2026-12-04. Same session as the implementation, so this is not an independent review; see section 9
- Skills applied: code-review + documentation-consistency (names vs Rule-0 files). Security-deployment-review is not needed: no A–K surface changed, only input schemas

## 2. Overall decision
**PASS WITH WARNINGS** - all four acceptance criteria are met and re-verified. One Medium finding (Turborepo test cache hides doc and route drift) and two Low findings are open.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R82-01 | Medium | turbo.json:9 (affects packages/contracts/src/rule0-names.spec.ts, links.spec.ts) | `rule0-names.spec.ts` reads `docs/predev/**` and `links.spec.ts` reads `apps/web/src/app/**`, but the turbo `test` task hashes only the package's own files. Reproduced in a clean worktree: renaming `'finished'` to `'done'` in contracts.d.ts `RunStatus`, and separately removing the `notifications` route, both gave `contracts:test: cache hit` → "247 passed", while `vitest run` directly fails with 1 failure. Drift is caught only on a cold cache (a fresh CI runner today), not locally, and not in CI once #80 adds caching. The handoff's "any later drift fails CI" holds only without a warm cache | Add `packages/contracts/turbo.json`: `{"extends":["//"],"tasks":{"test":{"inputs":["$TURBO_DEFAULT$","$TURBO_ROOT$/docs/predev/**","$TURBO_ROOT$/apps/web/src/app/**"]}}}` and re-run the reproduction. ASSUMPTION: turbo 2.11 supports `$TURBO_ROOT$`; if not, run these two specs outside turbo's cache | CONFIRMED | Open |
| R82-02 | Low | packages/contracts/src/common/zod.ts (`uuidOf`) | Uppercase UUIDs are accepted and kept as given (`'01936F3E-…'` stays uppercase). Payload IDs are used as plain-string singleton and idempotency keys (Jobs-Queue-and-Outbox §JOB example: `singletonKey: p.attemptId`), so the same entity in two casings gives two keys. Today payloads are built from PostgreSQL rows (lowercase), so the impact needs a non-DB source | Lowercase in the transform: `z.uuid().transform((v) => v.toLowerCase() as T)`, plus a test | POSSIBLE (would be confirmed by a producer that copies an ID from client input into a payload) | Open |
| R82-03 | Low | packages/contracts/src/common/zod.ts:30-32 (`decimalString`) | A malformed value yields two issues, the second misleading: `"1e18"` → "wei must be a decimal integer string…" **and** "wei is out of range". These messages reach `errors[]` in Problem Details (API-23) | Make the refine pass when the regex already failed: `(v) => !DECIMAL.test(v) \|\| BigInt(v) <= max`, and assert one issue in zod.spec.ts | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| AC-T-P-005-01 Every name matches the source docs exactly | Met | Met | `rule0-names.spec.ts` re-run PASS, and it fails when a doc name is changed (vitest run directly, see R82-01); type check proves all 21 payload schemas and contracts.d.ts types are mutually assignable |
| AC-T-P-005-02 Helpers have unit tests incl. boundary cases | Met | Met | helpers.spec.ts (N-1/N/N+1, head < b, > 2^53, required < 1, Kind paths and near-misses), zod.spec.ts, payloads.spec.ts; re-run PASS |
| AC-T-P-005-03 Package builds and is importable from apps/api and apps/web | Met | Met | `pnpm build` PASS at 9857f91; `@chainops/contracts: workspace:*` in both apps; links.spec.ts against apps/web/src/app PASS. The temporary web-page import in the handoff was not re-run (it was reverted) |
| AC-T-P-005-04 Each file starts with @provider / @consumers | Met | Met | headers.spec.ts PASS; spot-checked src/index.ts, jobs/notifications.ts (`@provider m5`), links.ts |
| C-036 rules (ADR-023 r4.1-4.2, ADR-026 r6.2) | - | Met | helpers.ts matches c = head − b + 1, N Local 1 / Sepolia 2, Kind rule wording |
| C-038 / Error-Codes §2 catalogue | - | Met | 94 codes; status, owner and category checked row by row in rule0-names.spec.ts |
| R10 wei and chain numbers as decimal strings | - | Met | weiString, uint64String, blockNumberString reject JSON numbers; chainId is a JSON number (ADR-005 r15) |

Not counted as requirements (proposals or open questions): the PROPOSED codes copied as written (`RunTrigger`, `AuditResourceType`, `PreflightReason`, `SystemComponent`); the new constant and builder names; "exactly one" for `m3.stop-watcher`; deferred helpers (`sha256OfStoredBytes`, `toWatcherDisplay`)

## 7. Security observations
No A–K surface changed. Checked:
- `actor` is a strict discriminated union, and system components are limited to the closed list, so a payload cannot name an unknown component
- every queue schema is strict (unknown keys rejected, BE-32) and pins `v: 1`
- notification `link` must be a relative path, so an absolute URL is rejected
- no secrets, URLs or `.env` content anywhere in the diff
- Node types are kept out of shipped code (`types: []`)

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| pnpm install --frozen-lockfile | - | PASS |
| pnpm lint | PASS | PASS (7 tasks) |
| pnpm typecheck | PASS | PASS (6 tasks) |
| pnpm test | PASS (contracts 247) | PASS (contracts 247; config; api) |
| pnpm build | PASS | PASS |
| each commit separately | PASS | not re-run |
- Coverage and the quality of the tests: strong for a contracts package. Doc-driven name checks, boundary cases, both directions of the type agreement, negative cases for every queue (unknown key, version)
- Missing tests: one-issue assertion for malformed decimals (R82-03); casing of UUIDs (R82-02)

## 9. Unverified items
- Independence: the implementer session also wrote this review. The lead's review on PR #310 is the independent check
- Node 24: runs were on Node 22.23.5 (engines asks 24.23.0); there is no CI yet (`gh pr checks 310`: no checks reported)
- Per-commit green builds (handoff §7): not re-run
- `$TURBO_ROOT$` support in turbo 2.11 (fix suggestion for R82-01): to be confirmed when fixing
- Warnings to track: R82-01, R82-02, R82-03 (owner: Dulmina03); lead decisions listed in handoff §8

---

## Review round 2 - 2026-12-04
- Previous reviewed SHA: 9857f9163222f299f0b42ec3e4c9ee54af985a8a; new reviewed SHA: 081ff3f (see handoff "Fix round 1" for the full SHA); delta reviewed with `git range-diff 41283001..9857f91 41283001..081ff3f`. Only commits 1 and 3 changed: zod.ts (+6/−3), zod.spec.ts (+20), new packages/contracts/turbo.json. The base is unchanged, and commits after 081ff3f touch only docs/reviews/82/

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R82-01 | Open | Fixed and verified | contracts-only turbo runs: hit → doc change miss + 1 failed → restored hit → route removal miss + 1 failed → restored hit. `$TURBO_ROOT$` is accepted by turbo 2.11.13 |
| R82-02 | Open | Fixed and verified | `uuidOf` returns `v.toLowerCase()`; new test passes; no other caller depends on the original casing (`correlationId` and all payload IDs go through `uuidOf`) |
| R82-03 | Open | Fixed and verified | refine is `!DECIMAL.test(v) \|\| BigInt(v) <= max`; tests assert exactly one issue for "1e18", "-1", "01" and one "out of range" for 2^256 |

- New findings: none in the delta. One pre-existing issue outside this PR, recorded in the handoff for the lead: root turbo.json `globalDependencies: packages/config/**` includes `packages/config/.turbo/turbo-test.log`, so every full `pnpm test` changes the global hash (CONFIRMED with `turbo --dry=json`: the only differing input is that log). Not a finding against #82
- Checks re-run at the new revision: pnpm lint, typecheck, test (contracts 252), build PASS; commit 1 alone: tsc + vitest PASS (54)
- Decision: **PASS WITH WARNINGS** - no open findings. Still tracked: the lead's decisions in handoff §8, the root turbo.json follow-up, Node 24 and CI not yet run. The review is not independent (same session as the implementation); the lead's review on PR #310 is the independent check
