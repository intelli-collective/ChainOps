# #94 validation and evidence index

The original validation record below is retained. The current correction-stage
validation and owner decisions are recorded in **Post-review correction round 1**.

## Revisions and isolation

- Experiment baseline: `1f101c40ce8d77ab3da2281d7fe964b9cd205892`.
- Main validation baselines: initial `447319804e709c33edb449e7891c53c189c0b230`,
  then `1f101c4…`, `70c427790bf56700f9cfce4e76e80ba2ed6f457f`, and
  `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6` after material upstream changes.
- Reviewed result SHA: `16ee8ee56d35e522dca8b2a381a444d6dff9c7c9`.
- Latest primary local gates began at pre-amend result `f0520ec3503572360a68f9e70a972b4244aebea4`;
  the unchanged integration rerun ran at `16ee8ee…`. Their application trees equal
  main `29d1bfd…`; only the result note changed between those two result revisions.
- Scratch: `647e34d211b97342042c031abd022ad3a4506d2c`, remotely retrievable.
- The original `/workspace/ChainOps` checkout stayed on its original branch;
  result and scratch used separate worktrees. No #105 working resources changed.
- Result diff allowlist: SP-05a.md and docs/reviews/94/{handoff,validation}.md.
  No scratch code, canonical fixture, dependencies, generated artifacts or binary
  caches are included in the mergeable branch.

## Local repository checks

Commands used the pinned temporary launcher
`npm exec --yes --package=node@24.23.0 --package=pnpm@12.25.1 -- …`.
No .env was read/generated; hooks were retained. No test limit/assertion changed.

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `pnpm install --frozen-lockfile` | Latest-main worktree | PASS | Frozen lock and supply-chain checks |
| `pnpm lint` | Latest-main worktree | PASS | 7 tasks; 39.934 s |
| `pnpm typecheck` | Latest-main worktree | PASS | 6 tasks; 6.687 s |
| `pnpm test` | Latest-main worktree | PASS | API 387; contracts 611; api-client 2; config 24; web 18 + 49 tests/subtests |
| `pnpm build` | Latest-main worktree | PASS | 4 tasks; 13.985 s |
| `pnpm test:int` attempt 1 | Latest-main worktree | FAIL | 421 passed, 2 failed, 1 skipped; 171.74 s |
| `pnpm --filter @chainops/api exec vitest run --project integration src/platform/db/database.int.spec.ts -t 'SIGTERM lets\|exits with the cause'` | Focused unchanged startup cases | PASS | 3 passed, 14 unrelated cases skipped; 30.80 s |
| `pnpm test:int` unchanged full rerun | Latest-main worktree | PASS | 423 passed, 1 skipped; 57 files; 165.71 s |
| `node --test '.github/scripts/test/*.test.mjs'` | Latest-main CI scripts | PASS | 52 passed, 0 failed |
| `pnpm openapi:generate` + scoped `git diff --exit-code` | Latest-main generated API files | PASS | Both exit 0; no drift |
| `git diff --check` | Result documentation | PASS | No whitespace errors |

Initial/main `1f101c4…` checks all passed, including integration 401 passed/1 skipped.
Main `70c4277…` checks all passed, including integration 411 passed/1 skipped.
Those results are not attributed to later application revisions.

The latest full integration attempt failed in unchanged
`apps/api/src/platform/db/database.int.spec.ts`: line 386's worker-ready poll
exceeded 5,000 ms (`expected false to be true`), and line 407's DB-37 API
migrator-role case exceeded the default 5,000-ms test timeout. The three affected
startup cases subsequently passed in isolation. This demonstrates timing
sensitivity; the precise cause is not established. No application code, timeout,
concurrency setting or assertion was changed to obtain a pass. The unchanged
full rerun is recorded separately rather than overwriting the failed attempt.
It passed with the same command and configuration: 423 passed, 1 skipped.

Coverage: **UNAVAILABLE** - not enabled. Local product E2E: **NOT RUN**, no product
flow changed. The GitHub E2E workflow is reported separately. One local-chain
integration case remains gated without a Local RPC URL; no real RPC was supplied.

## Experimental evidence

Exact scratch files: `spike-94/evidence/summary.json`, `environment.json`,
`image.json`, `build.json`, `fixture-inputs.json`, `python-wheel-provenance.json`,
per-trial JSON records and `observations/`. The README distinguishes analysis of
recorded observations from executing fresh experiments.

- 25 trial records preserve qualification failures as well as successful trials.
- 3 HH2 and 3 HH3 fresh offline compiles passed. Both native compiler paths were
  observed; no WASM compilation claim. HH3 Solidity tests: 2 passed offline.
- 3 default finding comparisons matched all 8 findings; fixed comparison matched
  6, retaining unrelated expected findings. All detector fields/multiplicity retained.
- No-recompile scans invoked only `console --no-compile`; artifacts were unchanged;
  a trace control observed no additional compiler execution during the scan.
- solc-select observations: imports and empty HOME directories only; no compiler
  management calls or executable invocations. Complete closure hash verified.
- Actual inspection plus /proc evidence records network none, loopback/no route,
  UID 10001, read-only root, cap-drop ALL, no-new-privileges and active default seccomp.
- HOME cache native execution failed on noexec; workspace cache succeeded without
  removing noexec. Missing caches/build-info failed; root writes were denied.
- Qualified timeout start marker, exit 124, forced removal and absence from Docker
  inspection were verified. All trial containers/volumes were removed.
- Container CPU/memory/PID enforcement: **NOT VERIFIED**. External monitoring is
  not equivalent. Peak memory/CPU and wheel preparation timing: **UNAVAILABLE**.
- Build failure/recovery is preserved: VFS disk exhaustion, then bounded layer
  construction; fixture readability and audit qualification corrections are explicit.

## CI, Git and review status

PR: [#381](https://github.com/intelli-collective/ChainOps/pull/381), draft.
The first run passed all checks except `pr-title`, including integration and E2E:
[CI](https://github.com/intelli-collective/ChainOps/actions/runs/47800335303),
[E2E](https://github.com/intelli-collective/ChainOps/actions/runs/47800335270).
The requested mixed-case title was rejected as `description must be lower case`.
Under the user's repository-authority instruction and AGENTS.md §6/PR checks,
the title was corrected to lowercase; no validation rule was weakened.
The exact published HEAD's [live checks](https://github.com/intelli-collective/ChainOps/pull/381/checks)
are the current CI evidence. The PR description and Checkpoint 2 report record
the completed final run after publishing this handoff; no future CI pass is
asserted by this commit.

Both scratch commits and result commits use Kaveesha Nethmal's exact account-linked
noreply identity as author and committer, verified from actual commit objects;
Refs #94 footers and hooks are preserved. Scratch has no PR and is excluded from
the result diff. Lead-review is applied and Trishan0 requested.
Independent review and formal ADR-015 disposition are **PENDING**; keep draft.

## Post-review correction round 1

Owner disposition: [Trishan0, M1 owner/lead, with M4 concurrence, 2026-12-07](https://github.com/intelli-collective/ChainOps/pull/381#issuecomment-7490208017).
D1 records acceptance of r5.4; D2 clarifies the dependency/PATH/HOME requirements;
D3 accepts native cloud-Linux amd64 scope with laptop work in existing #387;
D4 adds binding r2.5 and [#96 requirements](https://github.com/intelli-collective/ChainOps/issues/96#issuecomment-7490209072);
D5 ratifies the exceptions for the spike only. The accepted decision is recorded;
the lead's ADR amendment is **not yet merged**. The original review remains FAIL
until a genuine independent delta review supplies its own disposition.

Preserved history: lead commit `8647dc0cf4a50937f13a19cd35c131b906ad89b8`, original
review at `cbcdf85`, and frozen scratch `647e34d211b97342042c031abd022ad3a4506d2c`.
GitHub's verified Update branch merge `17acdcb77c23f0f6d8a352d843516b3019025789`
incorporates main `ecbbc5d77ede486395055c6a57fd305fa38c22e0` without rewriting the
lead's commit. The correction is new post-lead history: autosquashing into the
original result would rewrite the lead's descendant commit, contrary to the
developer's preservation instruction. No unsquashed fixup commits are published.
Corrected result revision: `8cd8e1b2aa48c42c94b64677b08cccdc2564623d`.

Local gates ran on the synchronized `17acdcb…` worktree, whose application tree
equals main `ecbbc5d…`; only documentation corrections were in progress.
The same Node 24.23.0 / pnpm 12.25.1 launcher was used; no tests or limits changed.

| Command | Result | Actual output |
|---|---|---|
| `pnpm install --frozen-lockfile` | PASS, exit 0 | Frozen lock/supply-chain checks; 8.4 s |
| `pnpm lint` | PASS, exit 0 | 8 tasks; 40.928 s |
| `pnpm typecheck` | PASS, exit 0 | 7 tasks; 9.139 s |
| `pnpm test` | PASS, exit 0 | API 392, contracts 611, api-client 2, config 24, web 18 + 60 tests/subtests |
| `pnpm build` | PASS, exit 0 | 4 tasks; 15.369 s |
| `pnpm test:int` | PASS, exit 0 | 59 files; 444 passed, 1 skipped; 174.82 s; no retry needed this round |
| `node --test '.github/scripts/test/*.test.mjs'` | PASS, exit 0 | 52 passed, 0 failed |
| `pnpm openapi:generate` and scoped drift check | PASS, exit 0 | No change in generated OpenAPI/schema files |
| `git diff --check` / preservation checks | PASS | Lead ADR/review blobs identical; timing, findings, negative-control and qualification-failure sections unchanged |

No experimental matrix was repeated. Neither experimental harness configured
CPU, memory or PID limits; original inspections show Memory 0, NanoCpus 0,
PidsLimit null. Enforcement remains NOT VERIFIED and must be exercised explicitly
in SP-02. New per-stage cache integrity, tampered-copy failure and PATH-exclusion
requirements belong to #96; they are not retroactively claimed as tested here.
Hostile-repository/Hardhat-config finding integrity remains SP-09.

ADR-015 r5.2 continues to prohibit host binds. The r2.5 read-only-bind alternative
is flagged to the lead for any implementation that would conflict with r5.2;
no host-bind interpretation, production implementation or ADR rewrite was made.
The fresh-copy-on-workspace path is available under the recorded decision.
Coverage, peak resource metrics and the other original limitations remain as
recorded. No #161 working resources were modified.

Current CI is available at [PR #381 checks](https://github.com/intelli-collective/ChainOps/pull/381/checks).
Completed final-head results are reported after publication; this commit does
not pre-claim future CI or an independent delta-review verdict. Keep draft.

### Final main synchronization and new helper gates

All 13 checks for `1013167b4496b05026aff016f765663fc490bf1d` passed:
[CI 47882426229](https://github.com/intelli-collective/ChainOps/actions/runs/47882426229)
and [E2E 47882126633](https://github.com/intelli-collective/ChainOps/actions/runs/47882126633).
The prior run was superseded/canceled when the PR description was updated.
Main then added #107's scripts, CI checks and workflow instructions; verified
Update branch merge `988a90c55c7563ec70c7b37b60e4a71007d0edb8` incorporates
main `7aa3ec0c41a35518006a1adb0396e045e90e61eb` without rewriting existing history.
Application/package/lockfile trees are identical to `ecbbc5d…`; no experiment or
unchanged application suite was repeated locally for this tooling-only update.
New helper lint passed; all 64 CI-script tests passed; the committed Rule-0
advisory scan reported 0 warnings; `ticket.mjs show T-SP-05a` passed. Exact-head
CI after this synchronization remains linked above and in the final report.
