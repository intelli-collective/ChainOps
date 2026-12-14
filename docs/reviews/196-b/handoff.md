# Review Handoff - #196 part B, real checkout

## 1. Phase
- Ticket: #196 / F-01a, part B · Module: M1 Pipeline & Execution · Developer: Trishan · Tool: Claude Code · Date: 2026-12-14

## 2. Objective
Checkout puts the exact pushed commit into a run container without the installation token reaching it or any log.

## 3. Implemented
- Per-run token: one repository, `contents: read`, never cached, revoked after download.
- Source download by SHA, repacked (top folder stripped, runner-owned, links refused), uploaded into `/workspace`.
- Cleanup removes the container, also when the run stops early.
- Setting `CHAINOPS_RUNNER_IMAGE_DIGEST`.

## 4. Changed files
`git diff --name-status 53720db3...23c8a07a` (24 files).

## 5. Approved references
- ADR-015 rules 3, 4.1, 5, 8; ADR-018 rules 4.1, 4.4; LOG-10.
- Decided by the lead on 2026-12-14: the digest is a setting; the branch is stacked on #464.
- Not approved / open: the assumptions in section 8.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Fixture repo checked out at the exact SHA | Met | local run #3 of `chainvault-demo` on 2026-12-14 (author): push `4436ed51`, log "Checked out commit 4436ed51…: 9 files" |
| Token absent from stored logs | Met | service spec; run #3: no token-like string in stored logs or worker output; no run container or volume left |
| A deleted commit ends as Execution error | Partially met | service spec (404) and handler spec; not run against GitHub |
| Secret echoed by fixture is masked | Deferred to F-01b (#210) | accepted by the M1 owner, 2026-12-14 |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint`, `pnpm typecheck` | all | PASS | |
| `turbo run test --continue --force` | unit | FAIL (1) | web `#91 drift check`, path with spaces; API 77 files pass |
| `pnpm test:int` | integration | FAIL (2), then PASS alone | 676 pass, 1 skipped; `database.int.spec.ts` and `cleanup.repositories.int.spec.ts` pass 22/22 alone |
- Coverage: UNAVAILABLE - not collected
- Not run, and why: a deleted commit against a real run; e2e passes in CI on PR #466
- Test limitations: GitHub is faked; the upload is proved on real Docker with a fixture image, not the runner image

## 8. Known limitations and unfinished items
- ASSUMPTION: no symlinks or executable bits needed; 100 MB cap applies packed and unpacked; at most 20,000 files; signed archives come from `codeload.github.com`.
- A crashed worker, or a container create that fails after the volume exists, leaves resources for the sweeper (not built).
- `repository@<local digest>` works for the locally built runner image (run #3).
- Run #3 ended as Execution error at Slither ("Stage unavailable"), as runs #1 and #2 did before this change; #207 supplies the sandbox.

## 9. Git
- Base branch: main · Base commit SHA: `cda177f9` (stacked on #464; part B starts after `53720db3`)
- Branch: `196-checkout-real-source` · Reviewed SHA: `23c8a07a` · Pushed: yes
- Working tree at handoff: `infra/compose/compose.dev.yaml` (local port, not part of this work)
- PR: https://github.com/intelli-collective/ChainOps/pull/466 (draft)

## 10. Instructions for Claude's review
- Review range: `53720db3...23c8a07a`
- Focus first on: `checkout-stage.service.ts`, `source-archive.client.ts`, `source-tar.ts`, `execute-run.handler.ts`
- Security surfaces: GitHub token, sandbox container, untrusted archive
- Documentation consistency check needed: yes, the digest setting
- Commands to re-run: M1 integration and unit specs
- Out of scope: part A (`cda177f9...53720db3`)

## Fix round 1 (2026-12-14, Claude Code)
- Reviewed SHA: `aff04f8c` (previous `23c8a07a`). Commits `31e5b750`, `aff04f8c`.
- R196-09, R196-15: parent folders are written in linear time; depth, path length and folder count are capped.
- R196-13: a refused archive names the reason in the stage log.
- R196-10: a 404 from the signed address is reported as a missing commit.
- Not fixed: R196-11, R196-12, R196-14.
- ASSUMPTION: at most 64 folders deep, 1,024-byte paths and 20,000 folders.
- Verification: M1 unit 368 passed, 1 skipped; M1 integration 209 passed, 1 skipped; lint and typecheck pass.
- Written by the same tool that reviews it; see review round 2.

## Rebase onto main (2026-12-14)
- Previous base/head: `cda177f9d8e52f28a0059db55318205721e396e7` / `f5dabea7cc8daef7b52d08579bf37a535228d542`; part B started after `53720db3e1c0c955efb674e1c653b313277772d0`.
- New base: `7ff64c74c04d19f7ffc47112ba3e47f87cf566fd`; rebased implementation head: `050892d873f4f2f047fe23f17c2b2a62e73e97f0`; last code commit: `0742af6`.
- Replayed only the 11 part B commits after #464's integrated dependency. All original authors, messages and patches are preserved; the 26 checkout-specific file blobs match the previous branch head before this handoff update.
- Every other tracked file matches main, including M4 governance, migrations, OpenAPI and generated API-client types. No contracts, sandbox limits or security controls changed.
- Delta review: `git range-diff 53720db3..f5dabea7 7ff64c74..050892d` (all 11 entries equal). The following handoff-only commit records this rebase.
- Verification: `pnpm lint` PASS; `pnpm typecheck` PASS; `pnpm test` PASS (API: 78 files, 638 tests; contracts: 622 tests; API client: 2; config: 24; web: 253).
- M1 integration: `pnpm --filter @chainops/api test:int src/modules/m1-pipeline --maxWorkers=2` initially passed 25 files / 191 tests; webhook setup (30 seconds) and the Docker foreign-container refusal test (5 seconds) timed out under concurrent lint/unit load. Both complete files passed sequentially with `--maxWorkers=1` (20/20), without changing timeouts or assertions. Across the original run and rerun, all 209 runnable M1 tests passed; one existing test remains skipped.
- Local tooling: Node `24.22.3`, pnpm `11.25.0` (the environment's installed versions; package engines request Node `24.23.0` and packageManager pins pnpm `12.25.1`). Reused the provisioned dependency tree in the isolated worktree; no dependency manifests or lockfiles changed.
- Acceptance limitations remain as recorded above: no new non-author end-to-end ticket run, and the orphan sweeper remains outside this PR.
