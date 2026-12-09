# Review Handoff - #94 SP-05a offline Hardhat and Slither runner result

Sections 1–10 retain the original Checkpoint 2 snapshot. See **Fix round 1** for
the current owner disposition, correction revision and delta-review request.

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

## Fix round 1 — R94-01 through R94-06

- Original review: `cbcdf85`, verdict **FAIL**; `review.md` is preserved unchanged.
- Previous base/result: `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6...16ee8ee56d35e522dca8b2a381a444d6dff9c7c9`; original handoff HEAD `c1bd1ae…`.
- New base/result: `ecbbc5d77ede486395055c6a57fd305fa38c22e0...8cd8e1b2aa48c42c94b64677b08cccdc2564623d`.
- Narrow author-correction delta: `17acdcb77c23f0f6d8a352d843516b3019025789...8cd8e1b2aa48c42c94b64677b08cccdc2564623d` (result note only); subsequent changes are review evidence.
- Trishan's exact `8647dc0cf4a50937f13a19cd35c131b906ad89b8` and its ADR contents remain intact. The verified GitHub Update branch merge `17acdcb…` preserves that history; no earlier commit was rewritten or reattributed.
- Scratch remains frozen at `647e34d211b97342042c031abd022ad3a4506d2c`; no experiments were repeated or modified for these corrections.

| Finding | Author correction / evidence | Disposition |
|---|---|---|
| R94-01 | SP-05a §11/§14 records Trishan0's 2026-12-07 decision with M4 concurrence, D1; amendment merge remains pending | Addressed; delta confirmation pending |
| R94-02 | §10/§11 D2 records hash-pinned transitive package, executable exclusion from every stage's PATH, writable HOME and empty artifacts-directory requirement; experimental PATH observations retained | Addressed; production implementation is #96 |
| R94-03 | §1/§11/§12/§14 records accepted cloud-Linux amd64 scope, existing #387; #123 remains arm64 | Addressed; laptop verification remains outstanding |
| R94-04 | §6/§7 explicitly states neither harness configured CPU/memory/PID limits; enforcement NOT VERIFIED, SP-02 | Addressed; no enforcement claim added |
| R94-05 | §11 D4 records amended r2.5 and binding #96 per-stage integrity/tamper requirements; hostile config remains SP-09; r5.2 host-bind prohibition retained | Addressed; bind alternative boundary flagged for lead |
| R94-06 | §2/§10/§11 records lead/M4 ratification D5 for the spike only, distinct from production D2 | Addressed; no production cgroup exception |

- Authorization: [owner D1–D5](https://github.com/intelli-collective/ChainOps/pull/381#issuecomment-7490208017), [binding #96 requirements](https://github.com/intelli-collective/ChainOps/issues/96#issuecomment-7490209072), [Docker Desktop #387](https://github.com/intelli-collective/ChainOps/issues/387).
- ACs: **Met / Met** in the owner-accepted scope. ADR amendment merge, genuine delta review and normal PR approval remain pending; the original FAIL is not changed by this author assessment.
- Re-run: frozen install, lint, typecheck, unit, build, integration (**444 passed, 1 skipped**), 52 CI-script tests and OpenAPI drift all PASS. Exact baseline/results and preservation checks are appended to validation.md; final-head CI follows publication.
- Use `chainops-code-review` for #94 on this delta. Independently check decision attribution versus pending merge, all six findings, unchanged evidence/review, and the host-bind boundary. Re-run experiments only if a new delta concern warrants it.
- Lead clarification before #96 uses the alternative: r2.5's read-only-bind wording does not authorize a host bind under r5.2. The fresh-copy route is available; the author's correction does not alter the lead's ADR.
- Keep PR #381 draft. No production changes, #161 changes, approval or merge are authorized here.
- Post-publication sync: main `7aa3ec0c41a35518006a1adb0396e045e90e61eb` was incorporated by verified GitHub Update branch merge `988a90c55c7563ec70c7b37b60e4a71007d0edb8`, after handoff HEAD `1013167…`. Its #107 helpers/CI instructions do not change the application tree or this correction. The reviewed result remains `8cd8e1b…`; subsequent history contains review evidence and these explicit main synchronizations.
- New helper lint, all **64** CI-script tests, `ticket.mjs show T-SP-05a` and the committed Rule-0 advisory scan (**0 warnings**) passed. Validation.md records the previous exact-head green CI and the final synchronized check source.
