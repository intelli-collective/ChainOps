# Review Handoff - #94 SP-05a offline Hardhat and Slither runner result

## 1. Phase
- Ticket: #94 / T-SP-05a - Offline Hardhat and Slither Runner Feasibility Spike
- Module: M1 Pipeline & Execution, with M4 Security & Governance
- Developer: Kaveesha Nethmal
- Development tool: Codex
- Date: 2026-12-07
- Human reviewer/platform lead: Trishan0

## 2. Objective
Establish reproducible evidence for offline Hardhat 2/3 compilation, Slither
finding equivalence and read-only-root viability. This is a controlled spike;
production runner implementation and formal security acceptance are excluded.

## 3. Implemented
- Result note with actual timings, controls, failures, limitations and proposed ADR disposition.
- Separate scratch-only image, locked dependencies, trusted fixtures, harnesses and curated observations.
- Three primary repetitions per timing group; default and fixed finding comparisons retain every detector field.
- Official independent-review handoff; no independent review has been fabricated.

## 4. Changed files
- `A` `docs/predev/07-Development-Plan/Spike-Results/SP-05a.md`
- `A` `docs/reviews/94/handoff.md`
- `A` `docs/reviews/94/validation.md`

## 5. Approved references
- `docs/predev/07-Development-Plan/Spikes.md` SP-05; `05-Security/Risk-List.md` SP-05, R-01/R-06.
- `docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md` rules 1–2, 5–6; ADR-001 tooling; ADR-011 CI/images; ADR-030/031 workflow/review.
- `docs/predev/06-AI-Dev-Kit/Agent-Workflow.md`, `Definition-of-Done.md`, M1/M4 agent instructions and applicable project skills.
- Requirements: FR-M1-032/033/035–037/039/041/042/047; FR-M4-001–005.
- Developer's scoped Checkpoint 1 exceptions: [issue authorization record](https://github.com/intelli-collective/ChainOps/issues/94#issuecomment-7476722411).
- Not approved / open: formal ADR-015 rule 5.4 acceptance, production transitive-dependency clarification and acceptance of material platform/compiler limitations.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Offline compilation works; same findings | Met in measured native Linux amd64/0.8.31 scope | Scratch `evidence/summary.json`; HH2/HH3 compile records; three default and one fixed equivalence comparisons |
| ADR-015 rule 5.4 decision recorded | Partially met | Result note records evidence/proposal; formal owner decision pending |

## 7. Verification
| Command | Scope | Result (PASS / FAIL / NOT RUN) | Notes |
|---|---|---|---|
| `pnpm install --frozen-lockfile` | Refreshed main plus docs | PASS | Node 24.23.0 / pnpm 12.25.1 |
| `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` | Workspace | PASS | Exact baselines and counts in validation.md |
| `pnpm test:int` | Latest-main integration | PASS on unchanged rerun | 423 passed, 1 skipped; original two startup timeouts and focused rerun retained in validation.md |
| `node --test '.github/scripts/test/*.test.mjs'` | CI scripts | PASS | Latest-main script suite |
| `pnpm openapi:generate` and scoped `git diff --exit-code` | OpenAPI drift | PASS | No generated drift |
| `run.py`, `matrix.py`, `compare.py`, `analyze.py` | Scratch experiments | PASS for scoped hypotheses/expected controls | Actual failed qualification/default-clean/HOME-cache observations preserved |
| GitHub Actions | PR #381 | See validation.md | Final-head results must be checked independently |
- Coverage: UNAVAILABLE - coverage reporting not enabled.
- Not run: direct Windows/macOS Docker Desktop, arm64, full curated compiler set, WASM compilation, production cgroup-limit verification.
- Test limitations: trusted fixtures only; host-side deadlines/storage monitoring do not enforce container CPU/memory/PIDs.

## 8. Known limitations and unfinished items
- HOME/tmp noexec requires native compiler cache placement on the existing workspace volume; writable-root fallback was unnecessary.
- Default Slither-driven global clean deletes the trial cache; the forced-compile reference uses upstream `--skip-clean`.
- Slither imports the scoped solc-select dependency and creates empty HOME directories; no compiler-management API/executable was invoked.
- Actual image is not published; reviewer must rebuild. Debian/compiler-list metadata can change the rebuilt image ID; exact tested tool/compiler hashes and observations remain available.
- Local startup-test timing failures and all reruns are retained in validation.md. No application/test fixes are included.
- Independent Claude review and Trishan0's formal disposition are pending. Keep draft; do not merge or delete scratch.

## 9. Git
- Base branch: main
- Main baseline: `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6`
- Experiment baseline: `1f101c40ce8d77ab3da2281d7fe964b9cd205892`; fixture unchanged through result baseline.
- Implementation branch: `94-offline-runner-spike`
- Reviewed implementation commit SHA: `16ee8ee56d35e522dca8b2a381a444d6dff9c7c9`
- Experimental branch: `94-offline-runner-experiments`; exact scratch SHA: `647e34d211b97342042c031abd022ad3a4506d2c` (based on main `70c427790bf56700f9cfce4e76e80ba2ed6f457f`).
- Pushed to origin: yes; official handoff/evidence commit follows the reviewed result commit.
- Working tree at handoff: clean after publication.
- PR: [#381, draft](https://github.com/intelli-collective/ChainOps/pull/381); Trishan0 requested; lead-review applied.

## 10. Instructions for Claude's review
- Use `chainops-code-review` for #94 and commit the genuine `docs/reviews/94/review.md` through the developer's review workflow.
- Review result range: `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6...16ee8ee56d35e522dca8b2a381a444d6dff9c7c9`; subsequent changes are review evidence only.
- Independently fetch scratch: `git fetch origin refs/heads/94-offline-runner-experiments`; create a detached worktree at `647e34d211b97342042c031abd022ad3a4506d2c`.
- Follow `spike-94/README.md`: restore/analyze recorded evidence, then **execute fresh uniquely named trials**, including timeout removal, HH2 compilation, both HH3 Slither paths, fixed variant, missing-cache/build-info and noexec controls.
- Validate locked wheels/base-image/compiler provenance, actual isolation flags, native subprocess traces, unchanged artifact hashes, detector multiplicity/source identity and implicit solc-select behavior.
- Focus on the explicit `--skip-clean` reference qualification and HOME-to-workspace cache placement; do not mistake failed hypotheses for suppressed results.
- Security surfaces: F (evidence), G (sandbox), J (secrets/logging), K (timeout cleanup); production changes: none.
- Documentation consistency: yes - measured scope versus portability/full-cache claims; proposal versus formal ADR acceptance; scratch exclusion and SHA traceability.
- Re-run relevant documentation checks and focused startup tests if needed; inspect final CI rather than accepting reported statuses without links.
- Out of scope: #105, R91-02, #349, unrelated #102 work, production runner implementation, security-policy acceptance, image publication and merging.
