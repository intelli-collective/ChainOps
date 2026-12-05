# Review Handoff - #83 test(platform): add ChainVault Hardhat fixture project

## 1. Phase
- Ticket: #83 / T-P-017 - test(platform): add ChainVault Hardhat fixture project
- Module: platform (shared infra, lead path)
- Developer: Dulmina03
- Development tool: Claude Code (Claude Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Provide one small Hardhat project (ChainVault / Escrow) for sandbox, Slither, deploy and e2e tests and as the demo repository, with at least one known Slither finding and a variant without it.

## 3. Implemented
- Hardhat 3.24.0 project (solc 0.8.31) at `apps/api/test/fixtures/chainvault/`, own `package.json` + `package-lock.json`, local `.gitignore` for `node_modules/`, `artifacts/`, `cache/`.
- `contracts/Escrow.sol`: `constructor(address arbiter_, address payable payee_)`; `deposit`, `release`, `refund`; known finding: `settled` written after the ether transfer in `release()`.
- `contracts/Escrow.t.sol`: Hardhat Solidity test, 2 tests, cheatcodes via a local `Vm` interface (no forge-std).
- `variants/fixed/Escrow.sol`: same contract, checks-effects-interactions in `release()`.
- README: commands, offline note, expected Slither findings table, demo-repo manual step.
- Fixture excluded from api ESLint (`eslint.config.js`) and tsc (`apps/api/tsconfig.json`); its build output excluded from Prettier (`.prettierignore`). Reason: Hardhat writes generated `artifacts/**/artifacts.d.ts` that failed `@typescript-eslint/no-empty-object-type`, and tsc pulled in the fixture's `node_modules/hardhat` types.

## 4. Changed files
- M .prettierignore
- A apps/api/test/fixtures/chainvault/.gitignore
- A apps/api/test/fixtures/chainvault/README.md
- A apps/api/test/fixtures/chainvault/contracts/Escrow.sol
- A apps/api/test/fixtures/chainvault/contracts/Escrow.t.sol
- A apps/api/test/fixtures/chainvault/hardhat.config.js
- A apps/api/test/fixtures/chainvault/package-lock.json
- A apps/api/test/fixtures/chainvault/package.json
- A apps/api/test/fixtures/chainvault/variants/fixed/Escrow.sol
- M apps/api/tsconfig.json
- M eslint.config.js

## 5. Approved references
- docs/predev/02-Platform/Testing-Conventions.md - TST-06 (shared fixtures), TST-12 (no Sepolia in automated tests)
- docs/predev/05-Security/Risk-List.md - SP-05 (offline compile, Slither on ChainVault), SP-09
- docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md - rule 2.1 (pre-warmed solc list), 2.4 (arm64 solc)
- docs/requirements/00-System-Overview/System-Purpose.md - ChainVault / Escrow with arbiter release/refund
- infra/compose/hardhat-node/package.json - Hardhat 3.24.0 version line
- Not approved / open: ASSUMPTION that solc 0.8.31 is in the runner image's pre-warmed list (image not built yet)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| `npx hardhat compile` and `npx hardhat test` pass offline after the first install | Met | `rm -rf artifacts cache && unshare -rn sh -c 'npx hardhat compile && npx hardhat test'` in the fixture folder: 2 passing (2 solidity) |
| README lists the expected findings | Met | `apps/api/test/fixtures/chainvault/README.md` "Expected Slither findings"; checked with Slither 0.11.6 on both variants |
| Scope: at least one known Slither finding and a variant without it | Met | Slither JSON: default has `reentrancy-eth` (High) 1, `reentrancy-events` (Low) 1; fixed variant has 0 of both |
| Scope: push a copy to `<DEMO_REPO>` (manual) | Not met | Manual step for the developer; README section "Demo repository" |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `unshare -rn sh -c 'npx hardhat compile && npx hardhat test'` | fixture, default contract | PASS | 2 passing, no network |
| `npx hardhat test` (copy with fixed variant in `contracts/`) | fixture, fixed variant | PASS | 2 passing, in a scratch copy |
| `slither . --json` (Slither 0.11.6, crytic-compile 0.4.2, scratch venv) | both variants | PASS | counts match the README table |
| `pnpm lint` | repo | PASS | |
| `pnpm typecheck` | repo | PASS | also `tsc --listFilesOnly` shows 0 fixture files |
| `pnpm --filter @chainops/api test` | api unit | PASS | 52 passed |
- Coverage: UNAVAILABLE - no coverage run; fixture has no TypeScript code
- Not run, and why: `pnpm test:int`, e2e - nothing in the api runtime changed; Slither inside the runner image - image not built yet (SP-05)
- Test limitations: amd64 Linux only; arm64 and Hardhat 2 not checked

## 8. Known limitations and unfinished items
- Solidity test is in `contracts/`, not `test/`: crytic-compile 0.4.2 maps only `project/contracts/...` Hardhat 3 source names; with the test under `test/` Slither fails (`Unknown file: project/test/Escrow.t.sol`). Side effect: Slither reports 4 findings on the test file (`incorrect-equality` x2, `naming-convention` x2), listed in the README. M4's scan stage will meet the same crytic-compile limit on user repos.
- Demo repository push: manual, not done.
- Open questions for owners: is solc 0.8.31 on the runner image's curated list (M1 + lead)? Should M4 know about the crytic-compile / Hardhat 3 `test/` limitation (M4)?

## 9. Git
- Base branch: main
- Base commit SHA: e693f702e7da69625a9e8078c65722e05dd31d24
- Implementation branch: 83-chainvault-hardhat-fixture
- Reviewed implementation commit SHA: 261690494434cadc6b40e1ad19cc6171f55131e0
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/328

## 10. Instructions for Claude's review
- Review range: `e693f702e7da69625a9e8078c65722e05dd31d24...261690494434cadc6b40e1ad19cc6171f55131e0`
- Focus first on: `eslint.config.js` and `apps/api/tsconfig.json` exclusions (must not hide real api code); README findings table vs the contracts; no secrets in `hardhat.config.js`.
- Security surfaces touched (A-K): none (fixture is input to sandbox and Slither; no runtime code)
- Documentation consistency check needed: no
- Commands to re-run: `pnpm lint && pnpm typecheck`; in the fixture: `npm ci && npx hardhat compile && npx hardhat test`
- Out of scope, don't review: `apps/api/test/fixtures/chainvault/package-lock.json` contents
