# Review Handoff - #306 fix(platform): close review gaps from #72

## 1. Phase
- Ticket: #306 / UNAVAILABLE - follow-up ticket, not in tickets.json - close review gaps from #72
- Module: platform (reviewer: lead or backup)
- Developer: trishan-dev
- Development tool: Claude Code (Claude Sonnet 5.5)
- Date: 2026-12-04

## 2. Objective
Close findings R72-01, R72-03 and R72-04 of docs/reviews/72/review.md.

## 3. Implemented
- Lint rejects `import()` of the signer entry point (string and template literal); lifted only for the M2 submit handler
- commitlint requires `Refs #n` among the trailer lines that end the message
- Turborepo `lint` and `typecheck` build dependencies first

## 4. Changed files
```
M	commitlint.config.js
A	packages/config/commitlint-refs.js
M	packages/config/eslint.boundaries.js
M	packages/config/package.json
M	packages/config/test/boundaries.test.js
A	packages/config/test/fixtures/apps/api/src/modules/m2-deployment/application/forbidden-signer-dynamic.ts
A	packages/config/test/fixtures/apps/api/src/modules/m2-deployment/application/forbidden-signer-template.ts
M	packages/config/test/fixtures/apps/api/src/modules/m2-deployment/jobs/submit-deployment.handler.ts
A	packages/config/test/refs-footer.test.js
M	turbo.json
```

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-017-signing-and-nonce.md - r1.2-r1.3
- docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md - r2.1
- docs/reviews/72/review.md - R72-01, R72-03, R72-04
- Requirements: UNAVAILABLE - ticket cites review findings only
- Not approved / open: none

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| dynamic signer import fails lint; submit handler passes | Met | boundaries.test.js, `forbidden-signer-dynamic.ts`, `forbidden-signer-template.ts`, `submit-deployment.handler.ts` |
| text after `Refs #n` rejected; normal footer accepted | Met | refs-footer.test.js; `pnpm exec commitlint` exit 1 and 0 |
| consumer of contracts typechecks with no `dist/` | Met | temporary package in a throwaway worktree: typecheck and lint failed before the turbo.json change, passed after |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| pnpm install --frozen-lockfile | clean worktree at reviewed SHA | PASS | shared pnpm store |
| pnpm lint | same | PASS | |
| pnpm typecheck | same | PASS | |
| pnpm test | same | PASS | 24 tests |
| pnpm build | same | PASS | |
| pnpm exec commitlint | the three code commits | PASS | |
- Coverage: UNAVAILABLE - node:test run without coverage
- Not run, and why: CI (T-P-003); Windows and macOS, no such machine
- Test limitations: the consumer package was temporary and is not committed

## 8. Known limitations and unfinished items
- Computed specifiers (`import(name)`) and `require()` are not caught by lint; DI scope and the runtime check (ADR-017 r1) remain the other controls
- R72-02 (private vulnerability reporting) is a repository setting, not part of this ticket
- Open questions for owners: none

## 9. Git
- Base branch: main
- Base commit SHA: ca07de78f01886bbb9a257b3fc08c1510083f210
- Implementation branch: 306-close-review-gaps-from-72
- Reviewed implementation commit SHA: fe49521d4bece21408e4c741da0f8ceb7ff8a9a3
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/307

## 10. Instructions for Claude's review
- Review range: `ca07de78f01886bbb9a257b3fc08c1510083f210...fe49521d4bece21408e4c741da0f8ceb7ff8a9a3`
- Focus first on: signer selectors and the handler override in eslint.boundaries.js; commitlint-refs.js
- Security surfaces touched (A-K from the security invariants): D (signer lint restriction)
- Documentation consistency check needed: no
- Commands to re-run: pnpm lint, pnpm typecheck, pnpm test
- Out of scope, don't review: docs/reviews/72
