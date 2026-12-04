# Claude Review - #306 fix(platform): close review gaps from #72

## 1. Phase and reviewed revision
- Handoff: docs/reviews/306/handoff.md
- Module / developer / tool: platform / trishan-dev / Claude Code
- Review range: ca07de78f01886bbb9a257b3fc08c1510083f210...fe49521d4bece21408e4c741da0f8ceb7ff8a9a3 (branch 306-close-review-gaps-from-72, PR https://github.com/intelli-collective/ChainOps/pull/307)
- Revision check: handoff matches the code (merge-base, 10 changed files; only handoff.md after the reviewed SHA, head ce61c46)
- Reviewer: Claude (Claude Sonnet 5.5), 2026-12-04
- Skills applied: code-review + security-deployment-review (D)

## 2. Overall decision
**PASS** - all three acceptance criteria are met and reproduced; only Low items remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R306-01 | Low | packages/config/commitlint-refs.js:4,14-19 | Further body text after `Refs #1` still passes when it looks like a trailer (`Note: more body text`, `see #5 for details`, `Todo: x` / `Also: y` paragraphs) or starts with `#` (`#123 body`, dropped as a comment). Blank lines are removed, so the "last paragraph" in the ticket scope is not what is checked. | Check only the last paragraph and accept known trailer tokens there; or the lead accepts the looser rule. Owner: lead. | CONFIRMED (probe of `hasRefsFooter`) | Open |
| R306-02 | Low | packages/config/commitlint-refs.js:17-19 | A `BREAKING CHANGE:` footer wrapped onto a second line and placed after `Refs #n` is rejected. It passes if placed before `Refs #n`. | Allow continuation lines after a `BREAKING CHANGE:` line, with a test case. Owner: lead. | CONFIRMED (probe) | Open |
| R306-03 | Low | turbo.json:6-9 and root `lint-staged` / pre-commit hook | The build-first order applies only to Turborepo tasks. On a tree with no `dist/`, direct `eslint` on a `contracts` consumer (the lint-staged path, which the hook runs before `pnpm typecheck`) fails with `no-unsafe-argument`, and a consumer `test` that imports `contracts` fails with `ERR_MODULE_NOT_FOUND`. Neither is in this ticket's acceptance criteria. | Add `"dependsOn": ["^build"]` to `test`; build before lint-staged in the hook. Owner: lead; T-P-002. | CONFIRMED (temporary consumer) | Open |

Earlier findings: R72-01 fixed and verified for literal and template specifiers; R72-03 fixed for ordinary body text (remainder: R306-01); R72-04 fixed and verified for `lint` and `typecheck`; R72-02 out of scope.

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| dynamic signer import fails lint; submit handler passes | Met | Met | boundary tests pass; probes: subpath and interpolated-template imports rejected in api, web and another handler |
| text after `Refs #n` rejected; normal footer accepted | Met | Met (see R306-01) | refs-footer tests pass; plain `body after` rejected; commitlint over ca07de7..ce61c46 exit 0 (the exit 1 case was checked through the tests and probe, not the CLI) |
| consumer of contracts typechecks with no `dist/` | Met | Met | temporary consumer, `dist/` removed, `--force`: typecheck 0 and lint 0 at HEAD; 2 and 1 with the base turbo.json |

Not counted as requirements (proposals or open questions): none.

## 7. Security observations
Surface D (signer lint restriction, ADR-017 r1.3). The override lifts the dynamic-import selectors only for the submit handler and keeps the HTML ban. No later config block replaces `no-restricted-syntax` for other files.
Lint still does not catch `import(name)`, `require()` (both disclosed in handoff section 8), `import("@chainops/m1/signer-internal" as string)` (probe: no messages; needs a deliberate cast) or the type-only `import("…").T` form. Lint is one control; the DI scope and runtime check (ADR-017 r1.1, r1.4) do not exist yet and were not reviewed.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| pnpm install --frozen-lockfile | PASS | PASS |
| pnpm lint | PASS | PASS (`--force`, no `dist/`) |
| pnpm typecheck | PASS | PASS (`--force`) |
| pnpm test | PASS (24) | PASS (`--force`, 0 failed, 0 skipped) |
| pnpm build | PASS | PASS (`--force`) |
| pnpm exec commitlint | PASS | PASS (all 5 branch commits) |

- Coverage and the quality of the tests: no coverage figure. New fixtures assert the exact rule ID; the handler fixture proves the allowed case.
- Missing tests: trailer-like body text (R306-01); wrapped `BREAKING CHANGE:` (R306-02). The consumer case has no committed regression test until a real consumer exists.
- No AI co-author trailer in the reviewed commits.

## 9. Unverified items
- CI: no checks on PR #307; arrives with T-P-003.
- Windows and macOS: needs one member on each.
