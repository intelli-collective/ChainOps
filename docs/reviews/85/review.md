# Claude Review - #85 feat(contracts): add module facade interfaces and DI tokens for m1–m5

## 1. Phase and reviewed revision
- Handoff: docs/reviews/85/handoff.md
- Module / developer / tool: platform (contracts, lead path; M1–M5 provider folders) / Dulmina03 / Claude Code (Opus 5.5)
- Review range: 6f9238eb52dba4cbe713607afdfba1f8c86d848c...9150e44295835479dde9be6f26f93a5fb9c8d0db (branch 85-add-module-facade-interfaces, PR https://github.com/intelli-collective/ChainOps/pull/312)
- Revision check: the handoff matches the code. The reviewed SHA exists, `merge-base origin/main` = the stated base, `--name-status` = the handoff's 46 files, and `9150e44..HEAD` adds only `docs/reviews/85/handoff.md`
- Reviewer: Claude (claude-opus-5-5), 2026-12-04
- Skills applied: code-review + documentation-consistency (security-deployment-review limited to the SIGNER token, see §7)

## 2. Overall decision
**FAIL** - the `SIGNER` DI token is exported from the public `m1` namespace with a global `Symbol.for` key. This contradicts contracts.d.ts §18 and ADR-017 rule 1.2, and the lead has not decided it yet. AC-03 (lead approval, owners tagged) is also still pending.
Blocking items: R85-01; AC-03 (closes when the lead approves the PR)

## 3. Critical findings
None

## 4. High findings
### R85-01 SIGNER token exported from the public m1 index, with a forgeable global key
- File: packages/contracts/src/m1/tokens.ts:16, re-exported by packages/contracts/src/m1/index.ts:15 and packages/contracts/src/index.ts:7
- Evidence: `export const SIGNER: unique symbol = Symbol.for("chainops.m1.SIGNER");`. contracts.d.ts:1925 says `/** Exported ONLY from '@chainops/m1/signer-internal' (ADR-017 rule 1.2). */`. ADR-017:23 says "The DI token is **not** exported from M1's public index. It is exported from a separate entry point `@chainops/m1/signer-internal`". ADR-017:92 relies on an ESLint rule that blocks imports of that entry point.
- Impact: any module can get the signer token with `import { m1 } from "@chainops/contracts"` → `m1.SIGNER`, or with `Symbol.for("chainops.m1.SIGNER")` and no import at all. So the ADR-017 lint guard has no import to block. Worker-only registration (R8) is still the main control, which is why this is High and not Critical. This is a security design change (AGENTS.md §8.3) and contradicts a Rule-0 file (§8.5). The handoff labels it ASSUMPTION, but a Rule-0 conflict is a stop-and-ask item and can't be settled by an assumption.
- Recommended fix: remove `SIGNER` from `m1/tokens.ts`; keep the `Signer` types in `m1/signer.ts`. Declare the token value only at the ADR-017 entry point (`@chainops/m1/signer-internal`, or a dedicated contracts subpath export if the lead prefers), using a plain `Symbol()` and not `Symbol.for`. Update `facades.spec.ts` (`TOKEN_PROVIDER`, 32 → 31 for the public tokens) to match. Get the lead's decision recorded on the PR before this merges.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R85-02 | Medium | packages/contracts/src/m*/tokens.ts | contracts.d.ts:1905 says the tokens are "Declared here; values created in each module's `public/`". The ticket scope says "DI tokens (`Symbol`) per facade, exported from the provider folder" (contracts package). The sources disagree, and the PR picks the ticket plus `Symbol.for` (handoff §8 ASSUMPTION). | Lead decides which source wins and records it on the PR. If the ticket wins, also fix the comment in contracts.d.ts §18 in a lead-approved docs change. | CONFIRMED (source conflict) | Open - owner: lead |
| R85-03 | Low | packages/contracts/src/m1/queue.ts:2; packages/contracts/src/m2/tokens.ts:2 | The headers don't match the Contract-Catalogue. C-006 lists consumers M1, M2, M3, M5, but `queue.ts` adds m4. C-026 lists M3 as a Registry-read consumer, but `m2/tokens.ts` names only "m1, m5". | Change `queue.ts` to `m1, m2, m3, m5`, or raise a catalogue note if M4 really sends jobs. Add m3 to `m2/tokens.ts`. | CONFIRMED | Open - owner: developer |
| R85-04 | Low | packages/contracts/src/facades.spec.ts:94-96 | The "lives in its provider folder" test accepts `common` or `jobs` for every name, so a §5–§16 facade moved into `common/` would still pass. The suite checks names only, not declaration bodies. | Limit the `common`/`jobs` allowance to an explicit list of the names #82 ported. | CONFIRMED | Open - owner: developer |
| R85-05 | Low | handoff §8 / C-036 | `toWatcherDisplay` was deferred from #82 to T-P-006, and is now deferred again because of "no implementation code". `sha256OfStoredBytes` is also still unowned. Neither has a ticket yet. | Open a follow-up ticket (lead + M3) and link it from the PR. | CONFIRMED | Open - owner: lead |
| R85-06 | Low | PR #312 | 2,215 insertions, against the ~600-line target (AGENTS.md §6.9). Almost all of it is copied declarations, which I verified (§8). | Lead accepts the size on the PR. Splitting it would add churn without making review easier. | CONFIRMED | Open - owner: lead |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| AC-01 Every interface in contracts.d.ts exists exactly once | Met (§5–§16; §17 excluded) | Met | A TypeScript-AST comparison of contracts.d.ts:523–1858 against `src/m1…m5` (comments, whitespace, quote style and trailing separators normalised) found 0 body differences, 0 duplicates and 0 extra declarations. The only names missing from the new files are those #82 ported into `common/`/`jobs/` (present) and the helper functions. Leaving out §17 is correct: C-037 is served by T-P-015 / T-P-024, and this ticket serves C-001…C-035 (tickets.json). |
| AC-02 `pnpm typecheck` passes; no implementation code | Met | Met | Re-ran the contracts typecheck: PASS. The spec's "no implementation" test passes, and the only `export const`s are in `tokens.ts`. |
| AC-03 Lead approved; all five owners tagged and commented | Not met (pending) | Not met | PR #312 is still a draft with no owner comments. Process AC; it closes at approval. |
| Scope: DI token per facade in the provider folder | Met | Met, apart from R85-01 / R85-02 | 32 tokens, one owner each (spec re-run). SIGNER placement is R85-01. |
| Scope: `@provider` / `@consumers` headers | Met | Met, apart from R85-03 | Every new file has both header lines. Compared against Contract-Catalogue C-001…C-035. |
Not counted as requirements (proposals or open questions): the `Symbol.for` token values (ASSUMPTION), C-003's PROPOSED methods.

## 7. Security observations
- Surfaces: signer (C-020) and sandbox (C-008) appear only as type declarations; this PR adds no runtime code or bindings.
- The signer isolation invariant (ADR-017 r1, R8) is weakened at the import-boundary layer by R85-01. Worker-only registration is untouched.
- `UnsignedCreationTx` has no `to` field, and wei/gas/nonce fields are `bigint` (R10), as in contracts.d.ts. No secrets in any file or fixture.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/contracts typecheck` | PASS | PASS |
| `pnpm --filter @chainops/contracts test` | PASS (7 files, 607 tests) | PASS (7 files, 607 tests) |
| `pnpm --filter @chainops/contracts lint` | PASS (repo `pnpm lint`) | PASS (contracts only) |
| `pnpm lint` / `pnpm typecheck` (repo) | PASS | not re-run |
| `pnpm --filter @chainops/contracts build` | PASS | not re-run |
| `npx prettier --check packages/contracts/src` | PASS | not re-run |
| Reviewer: AST fidelity script (contracts.d.ts §5–§16 vs src) | - | PASS (0 differences) |
- I re-ran on HEAD b2b89f5. It differs from the reviewed SHA only by the handoff doc. Local Node is 22.23.5; the engine wants 24.23.0.
- Coverage and the quality of the tests: good for names, placement, tokens and the audit/notification type equalities. Bodies are not checked (R85-04); my script covered that for this revision.
- Missing tests: none needed for AC-01/02. After R85-01, add a test that `SIGNER` is not in `contracts.m1`.

## 9. Unverified items
- CI: `gh pr checks 312` reports no checks on the branch. Verify once the CI workflow runs on the PR.
- Repo-wide lint/typecheck, build and prettier: not re-run. Verify in CI.
- Node 24 run: not available locally. Verify in CI.

---

## Review round 2 - 2026-12-05
- Previous reviewed SHA: 9150e44 (base 6f9238e); new reviewed SHA: 1ac2470329fa033e388cc46a2638cfd5be1d8a7f (base b6347beb8339d44a804d8307ad0801423eeb70c9). Delta reviewed with `git range-diff 6f9238e..9150e44 b6347be..1ac2470`. `main` moved by docs only (SP-06, reviews/76), and the rebase was clean. `1ac2470..HEAD` touches only docs/reviews/85/.
- Note: Claude also wrote the round 1 fixes at the developer's request, so this round is not an independent review. The lead's review on PR #312 is the independent check.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R85-01 | Open (High) | Fixed and verified | `SIGNER` is removed from `m1/tokens.ts`, and the header explains why. New test "SIGNER is not exported by any provider folder". The existing "tokens are not on the package root" test still covers all 32 §18 names. |
| R85-02 | Open (Medium) | Not fixed - waiting for lead decision | Asked on PR #312 (issuecomment-7420596038) |
| R85-03 | Open (Low) | Fixed and verified | `m1/queue.ts:2` = `m1, m2, m3, m5` (C-006); `m2/tokens.ts:2` adds `m3` (C-026) |
| R85-04 | Open (Low) | Fixed and verified | `PORTED_BY_82` holds 30 names, which match the names the AST script found outside m1…m5. Any other name must sit in its provider folder. |
| R85-05 | Open (Low) | Not fixed - asked lead for a follow-up ticket | PR #312 comment |
| R85-06 | Open (Low) | Not fixed - asked lead to accept | PR #312 comment |

- Re-run on HEAD: contracts typecheck PASS; contracts test PASS (7 files, 607 tests); contracts lint PASS; pre-commit repo typecheck PASS. CI: still no checks reported (UNVERIFIED).
- New findings: none
- Decision: **FAIL** - the code has no open finding above Medium, but AC-03 (lead approval, owners tagged) is still Not met, and R85-02 needs the lead's decision. Once the lead approves and the owners are tagged, the expected result is PASS WITH WARNINGS (R85-02, R85-05 and R85-06 tracked by the lead).
