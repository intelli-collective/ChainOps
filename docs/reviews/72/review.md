# Claude Review - #72 build(platform): scaffold pnpm workspace, config package and root files

## 1. Phase and reviewed revision
- Handoff: docs/reviews/72/handoff.md
- Module / developer / tool: platform / trishan-dev / Claude Code
- Review range: 4ff2418880e154b9be928edbd43b56a96337b2e1...b02cdca9df25ee99d04613deabd9db8a32ccba22 (branch 72-scaffold-pnpm-workspace, PR https://github.com/intelli-collective/ChainOps/pull/305)
- Revision check: handoff matches the code (merge-base, changed files; only handoff.md after the reviewed SHA, head 9cc21a0)
- Reviewer: Claude (Claude Sonnet 5.5), 2026-12-04
- Skills applied: code-review + security-deployment-review (D, J) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all four acceptance criteria are met and reproduced; two Medium and two Low items remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R72-01 | Medium | packages/config/eslint.boundaries.js:57-101 | Invariant D1, ADR-017 r1.3: `import("@chainops/m1/signer-internal")` in an M2 application file passes lint (probe: no messages). `no-restricted-imports` does not check dynamic imports and the boundary rule cannot resolve the package yet. Static, subpath and relative dynamic imports are rejected. May close once T-P-002 makes the specifier resolve (not verified). | Add an `ImportExpression` selector for the signer specifier to `no-restricted-syntax`, lift only that selector for the submit handler, add a fixture. Owner: lead; no later than T-P-002. | CONFIRMED | Open |
| R72-02 | Medium | SECURITY.md:5-6 | The only reporting route is GitHub private vulnerability reporting, which is disabled (`gh api .../private-vulnerability-reporting` returns `enabled: false`), while the file also forbids a public issue. A reporter has no channel. Disclosed in the handoff and PR. | Enable the repository setting. Owner: lead/repository owner. | CONFIRMED | Open |
| R72-03 | Low | commitlint.config.js:7-10 | `Refs #n` is accepted on any line, not only in the footer: `Refs #1` followed by more body text passes (ADR-030 r2.1 says footer). | Check the last paragraph (or the parsed footer) only. Owner: lead. | CONFIRMED | Open |
| R72-04 | Low | turbo.json:8, packages/contracts/package.json:12 | `contracts` exports types from `dist`, but its `typecheck` is `--noEmit` and `typecheck` depends only on `^typecheck`. The first consumer will likely fail typecheck on a clean clone. No consumer exists yet. | Make `typecheck` depend on `^build`, or use project references with `tsc -b`. Owner: lead; T-P-002. | POSSIBLE (confirm with a consumer package on a clean clone) | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| install, lint, typecheck pass on a clean clone | Met | Met (Linux) | detached worktree at b02cdca: frozen install, lint, typecheck exit 0 (shared pnpm store) |
| `updated stuff` rejected by commit-msg hook | Met | Met | re-run: husky commit-msg failed with code 1 |
| importing another module's non-public path fails lint | Met | Met | 11/11 boundary tests; probes for static, re-export, type, relative dynamic and nested `infra/public/` imports all rejected |
| no real secret or URL in `.env.example` | Met | Met | placeholders, localhost and Compose names; names match Configuration-List sections 1-9 (none missing or extra) |

Documentation: branch-name wording matches ADR-030 r1.3; `AGENTS.md`, `CLAUDE.md` and `.claude/settings.json` are identical to the kit copies. Five `.env.example` values use the safe default instead of the placeholder column, which Configuration-List section 11 allows.
Not counted as requirements (proposals or open questions): `scope-empty`, `.editorconfig` and other PROPOSED scaffold rows.

## 7. Security observations
Surfaces: D (signer lint restriction only, D1) and J (secrets, J1). D1: see R72-01; DI scope and the runtime check do not exist yet and were not reviewed. J1: no secret found in `.env.example` or by pattern search of the diff (LICENSE and lockfile excluded). `.claude/settings.json` change only removes allow rules; deny list unchanged.

Decisions needed: none.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| pnpm install --frozen-lockfile | PASS | PASS |
| pnpm lint | PASS | PASS |
| pnpm typecheck | PASS | PASS |
| pnpm test | PASS (11) | PASS (11) |
| pnpm build | PASS | PASS |
| pnpm exec commitlint, every branch commit | PASS | PASS (9 commits) |

- Coverage and the quality of the tests: no coverage figure. The boundary tests assert exact rule IDs for both allowed and rejected fixtures; they run without the type-aware preset.
- Missing tests: dynamic signer import (R72-01); commitlint rule cases.

## 9. Unverified items
- Windows and macOS verification (ADR-001): needs one member on each.
- CI: no checks on PR #305; arrives with T-P-003.
- LICENSE text against apache.org: out of scope per handoff.
- Lead approval of `@eslint/js` and `@types/node`: reported in handoff and PR only; the lead's PR approval would confirm it.
- `docs/diagrams/` is on the branch and not named in Repository-Scaffold-Spec a.2; ASSUMPTION: it is team documentation, not old app files. Lead to confirm.
