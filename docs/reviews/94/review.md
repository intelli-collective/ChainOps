# Claude Review - #94 T-SP-05a Offline Hardhat and Slither runner feasibility spike

## 1. Phase and reviewed revision
- Handoff: docs/reviews/94/handoff.md (at `c1bd1ae354473b819a2691e69bb4286fccf38d53`)
- Module / developer / tool: M1 (+ M4) / Kaveesha Nethmal / Codex
- Review range: `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6...16ee8ee56d35e522dca8b2a381a444d6dff9c7c9` (branch `94-offline-runner-spike`, PR https://github.com/intelli-collective/ChainOps/pull/381, draft)
- Experiment revision reproduced: `647e34d211b97342042c031abd022ad3a4506d2c` (`94-offline-runner-experiments`, 2 commits on `70c4277`, scratch only, not reviewed for merge)
- Revision check: handoff matches the code. `merge-base(origin/main, 16ee8ee)` = `29d1bfd`; the range adds only `docs/predev/07-Development-Plan/Spike-Results/SP-05a.md`. `16ee8ee..c1bd1ae` adds only `docs/reviews/94/{handoff,validation}.md` (handoff §4 lists them; §9-10 say they follow the reviewed commit). No code after the reviewed SHA.
- Reviewer: Claude, 2026-12-07
- Skills applied: code-review + security-deployment-review (surfaces F, G, J, K) + documentation-consistency

## 2. Overall decision
**FAIL** - the experimental evidence holds up: I re-ran it from scratch on a different native amd64 host and got the same results. The phase still cannot pass, because acceptance criterion 2 (an ADR-015 rule 5.4 decision is recorded) is Not met. The PR records only a proposal, and only the owner can record the decision.
Blocking items: R94-01 (needs Trishan0's disposition, not a code change).

Once the owner's decision is recorded, the phase can move to PASS WITH WARNINGS (R94-02…R94-06) in a later round, assuming nothing else changes. This review does not accept any security-policy change and does not approve or merge PR #381.

## 3. Critical findings
None.

## 4. High findings
### R94-01 Acceptance criterion "ADR-015 rule 5.4 decision recorded" is not met
- File: docs/predev/07-Development-Plan/Spike-Results/SP-05a.md:250-263 (§11), :303-308 (§14)
- Evidence: §11 is headed "**PROPOSED for Trishan0/M1 and M4 review**" and says "The formal rule 5.4 decision ... remain[s] **OPEN**". The handoff §6 marks the AC "Partially met". ADR-015 line 3/59 still has rule 5.4 "OPEN until the spike".
- Impact: rule 5.4 gates the runner image (#96) and the M4 scan stage (#183). Until an owner records the disposition, the read-only-root/cache-placement design is not settled.
- Recommended fix: Trishan0 (M1, with M4 for the Slither half) records accept / modify / reject of the §11 proposal, with name and date. Record it in SP-05a.md §11 or as an ADR-015 amendment (a lead path). Then request review round 2. Do not edit ADR text without that decision.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R94-02 | Medium | SP-05a.md:250-263; ADR-015 line 38 (rule 2.3) | ADR-015 rule 2.3 says "`solc-select` is **not** installed". A standard Slither 0.11.6 install cannot meet that: `crytic_compile/crytic_compile.py:18` and `compiler/compiler.py:5` import `solc_select` at module level, and the import creates `$HOME/.solc-select/artifacts` (seen in my runs as well). This is an ADR conflict, which is a security-design stop-and-ask item (AGENTS.md §8.3/8.5). The spike reports it correctly but cannot settle it. | Trishan0 + M4 decide whether the hash-pinned transitive package is allowed, while compiler management through it stays forbidden. Then amend rule 2.3, and record that `$HOME` must stay writable. Track this decision with R94-01. | CONFIRMED | Open |
| R94-03 | Medium | SP-05a.md:6-25 vs issue #94 Goal | The ticket goal is "on amd64 **laptops**" (Spikes.md T-SP-05a "amd64 (laptop)"). Both the author's runs and my re-runs used cloud Linux hosts. Docker Desktop on Windows/macOS laptops is not verified. The note states this honestly (§1, §12). AC-1's wording does not require a laptop, so this is a warning, not a blocker. | Before closing #94, either run the `run.py` trials on one developer laptop with Docker Desktop on amd64, or have Trishan0 record that T-SP-08/#123 cover it. | CONFIRMED | Open |
| R94-04 | Low | SP-05a.md:20-23, :149; scratch `spike-94/run.py` `docker create` args | The note says CPU/memory/PID enforcement is NOT VERIFIED because of "cgroup driver none". The harness also never asks for limits: no `--memory`, `--cpus` or `--pids-limit`, and the inspection shows `Memory 0, NanoCpus 0, PidsLimit null` on my cgroup v1 host too. So even a host with working cgroups would not have tested enforcement. | In the note, say that the harness sets no limits. SP-02 remains the place to verify enforcement. | CONFIRMED | Open |
| R94-05 | Low | SP-05a.md:250-257 (§11 proposal) | The proposed design copies the compiler cache to a runner-writable workspace (`chmod -R u+w`). ADR-015 rule 1.5's intent is that runner tools are not writable. Repository code running in an earlier stage of the same run could change that copy. Slither's no-recompile path also still runs the repository's Hardhat config (`console --no-compile`, §10). Finding integrity against a hostile repository is therefore not shown. | When recording the disposition, require a fresh copy plus a `sha256sum -c` check per stage (or a read-only bind of the pristine cache with only the lock and list files writable), and leave the hostile-repository case to SP-09. | CONFIRMED (fact) / POSSIBLE (exploitability) | Open |
| R94-06 | Low | issue #94 comment 7476722411; SP-05a.md:38-43 | The Checkpoint 1 experimental exceptions (installing solc-select despite rule 2.3; a host with cgroup driver none) were recorded by the developer, not by the M1 owner or the lead. The note correctly calls them "the developer's scoped exceptions" and says they are not production amendments. | Trishan0 ratifies or rejects them when recording R94-01. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| AC-1 Offline compile works; same findings | Met (native Linux amd64 / 0.8.31 scope) | **Met** (same scope; reproduced independently; laptop not verified, R94-03) | Fresh trials `rv-*`: HH2 3/3 and HH3 3/3 compiled with `--network none`, exit 0. Three default comparisons gave equal 8/8 findings and the fixed comparison gave equal 6/6. The comparison keeps every detector field and their multiplicity (`compare.py`). |
| AC-2 ADR-015 rule 5.4 decision recorded | Partially met | **Not met** | R94-01 |
| SP-05 step 4: read-only root with writable cache copy | PASS with cache placement | Met | `ReadonlyRootfs` true; writing the mode-0666 root probe gave "Read-only file system"; compile and scan worked with `XDG_CACHE_HOME=/workspace/compiler-cache` |
| SP-05 step 5: timings recorded | Met | Met (indicative, n=3) | See §8 |
| SP-05 "If it fails" fallbacks (writable root, solcjs, Slither recompiles) | Not needed | Agreed for these fixtures | No fallback was needed in my runs either |

Not counted as requirements (proposals or open questions): §11 proposed disposition; rule 2.3 clarification (R94-02); production cache initialisation; full curated compiler set; arm64 (SP-05b); cgroup limits (SP-02); network policy (SP-01).

## 7. Security observations
Production code changed: none (docs only). The scratch branch was reviewed as experimental evidence only.
- **G (sandbox), checked on fresh trials:** UID/GID 10001; `CapEff 0`, `NoNewPrivs 1`, `Seccomp 2`; `CapDrop [ALL]`, `no-new-privileges:true`, not privileged, no devices, no host PID/IPC namespace, no bind mounts (named volume only). `/tmp` and `/home/runner` are tmpfs `noexec,nosuid,nodev`, using Docker's default noexec, which I confirmed in `/proc/mounts`. Writing to `/opt/venv` was refused. The pristine `/opt/compiler-cache` is root-owned, mode 0555.
- **Offline isolation:** `NetworkMode=none`, only `lo` in the interfaces, an empty `/proc/net/route`, and the npm probe did not connect. Both empty-cache controls failed for lack of network (HH2 `HH502 ... EAI_AGAIN`, HH3 `HHE905`). The probe has no positive control and `analyze.py` does not assert its exit code. The interface and route evidence is decisive anyway (all recorded and fresh isolation/offline exits are 0).
- **Native compiler path:** a Node child-process trace shows exactly one native `solc-linux-amd64-v0.8.31` call per trial, from `/workspace/compiler-cache/...` (HH2 `execFile`, HH3 `spawn`). The scan made no compiler call. The `audit/solc*` wrappers were never called.
- **solc-select:** only `<module>` import frames were observed; no API call, no executable call. Empty `~/.solc-select/artifacts` directories were created (R94-02).
- **No-recompile proof:** in all 5 precompiled trials the Hardhat invocation log was exactly `console --no-compile`, and the artifact SHA-256 manifests before and after the scan were identical.
- **`--skip-clean` reference:** I checked the upstream code in the image. `crytic_compile.py:723` only skips `platform.clean()`, and the driven path still ran `compile --force` (invocation log `console --no-compile | compile --force`). The default run (`rv-driven-default`) ran `clean | clean --global` and then failed with HHE905 and no build-info, as the note reports. This was a failed hypothesis, not a hidden result.
- **J (secrets/logging):** the proxy CA is used only as a BuildKit secret. The image has no `/run/secrets` and no proxy or CA env. No credentials, Git metadata or Docker socket in run containers. No secrets in the result docs.
- **K (timeout cleanup):** `rv-timeout-control` ended with exit 124 at 2.07 s and the container could no longer be inspected. After all 22 of my trials, 0 containers and 0 volumes carrying the spike label were left.
- **Supply chain:** 47 wheels re-downloaded from `files.pythonhosted.org` and hash-checked (`prepare.py`). `pip --require-hashes` and `pip check` passed during the build. The base image is pinned by digest. The Debian apt packages (python3, tini) are not pinned, as the note discloses.
- Not shown (unverified production guarantees): rootless daemon behaviour (my host was rootful), cgroup limits, the VPS firewall and network policy, hostile repositories, finding integrity against a malicious Hardhat config (R94-05).

## 8. Testing assessment
Reviewer host: native Linux x86_64, 4 CPU, 16 GiB, Docker Engine 29.9.3 **rootful**, overlayfs (containerd snapshotter), cgroup v1/cgroupfs. This differs from the author's rootless VFS / cgroup-none host, so this was a cross-host replication.

| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `python3 spike-94/prepare.py` (47 wheels, hash-verified) | PASS | PASS |
| `docker build --platform linux/amd64 ... spike-94` | PASS (108.7 s) | PASS (52.9 s). Image ID `sha256:5a2303644bf7...` differs, as the note predicts. Compiler-cache SHA-256 manifest is **identical** to the recorded `provenance-hh3`; size is 53,150,828 bytes, the same. Native `aac9cd01...`, WASM `3aff6857...` |
| `python3 spike-94/matrix.py --prefix rv-` (19 trials) | PASS | PASS: every positive trial exit 0 (Slither 255 with `success: true`); every negative control exit 1 |
| `run.py rv-driven-default --mode driven-default` | Exit 1 (failed hypothesis) | Exit 1, HHE905, no build-info (reproduced) |
| `run.py rv-provenance[-hh2] --mode provenance` | PASS | PASS: `sha256sum -c` all OK; build-info 0.8.31+commit.fd3a2265, HH3 `osaka` |
| `compare.py` on fresh default 1-3 and fixed | Equivalent | Equivalent 8/8 ×3 and 6/6 |
| Comparator negative control, default vs fixed (reviewer-added) | Not run | Not equivalent, as expected (only-first: reentrancy-eth, reentrancy-events and 2 low-level-calls whose source mappings changed). Shows the comparator is sensitive |
| Cross-host: fresh vs recorded `hh3-workspace-1` and `hh3-fixed-precompiled` (reviewer-added) | Not run | Equivalent: identical findings on both hosts |
| `restore-evidence.py` + `analyze.py` on recorded evidence | PASS | Reproduces the committed `summary.json` exactly, apart from the trial count and max workspace bytes, which also included my `rv-*` records. The worktree file was restored afterwards |
| `pnpm lint/typecheck/test/build/test:int`, CI scripts, OpenAPI drift | PASS (validation.md) | Not re-run (docs-only diff). CI at head `c1bd1ae` all green: [run 47802485892](https://github.com/intelli-collective/ChainOps/actions/runs/47802485892) (install, lint, typecheck, test-unit, test-integration, build, migrations-check, openapi-drift, commitlint, commit-hygiene, pr-title, pr-body) and [e2e 47802242718](https://github.com/intelli-collective/ChainOps/actions/runs/47802242718) |

Fresh timings (seconds, host monotonic, including `docker exec` overhead; all indicative):

| Operation | Reviewer repetitions | Median | Author median |
|---|---|---|---|
| HH2 compile | 0.280, 0.236, 0.313 | 0.280 | 0.405 |
| HH3 compile | 0.509, 0.567, 0.456 | 0.509 | 0.582 |
| Slither on build-info | 0.765, 0.844, 0.917 | 0.844 | 0.883 |
| Slither-driven `--skip-clean` | 1.367, 1.105, 1.046 | 1.105 | 1.648 |

- Quality of the method: good. Every trial used a fresh container, volume and cache copy; both paths ran in the same working directory; the comparison is a strict full-field multiset; failed hypotheses and qualification failures are kept; reproduction is clearly separated from re-analysis.
- Limits: one fixture (ChainVault Escrow), 8 findings over 5 detectors, one solc version, n=3 sub-second timings. Equivalence is shown for this fixture, not in general.
- Missing tests (scratch, optional): a positive control for the offline probe; assertions on isolation and offline-request exits in `analyze.py`; the comparator negative control as a recorded artifact (R94-04 area).
- Hygiene: both result commits are Conventional, `Refs #94`, author and committer `kaveesha-neth` noreply; no `Co-authored-by` trailers; the scratch branch is not merged or cherry-picked; the canonical fixture is unchanged.

## 9. Unverified items
- Rootless Docker behaviour of this design. My host was rootful; the author's rootless run is recorded evidence only. To verify: SP-02.
- Container CPU, memory and PID enforcement. Not exercised by either run (R94-04). To verify: SP-02 with explicit limits.
- Windows/macOS Docker Desktop on amd64 laptops (R94-03), and arm64 (SP-05b/#123).
- The full curated solc set, WASM/solcjs compilation, and Hardhat 2 support for 0.8.31 beyond compilation.
- Hostile repositories: sandbox escape, network policy, and integrity of build-info and the compiler copy (SP-01, SP-09; R94-05).
- The author's recorded host facts (Docker 29.9.2 rootless/VFS, 661,059,865-byte image, 108.740 s build, storage minimums). Taken from the evidence files, not reproduced.
- Local `pnpm` gate results in validation.md. Not re-run; covered by the green CI at head.

---

## Review round 2 - 2026-12-07
- Handoff: docs/reviews/94/handoff.md "Fix round 1" (at `559634c449fd8027e12ff507b0303e46284514b2`)
- Previous reviewed SHA: `16ee8ee56d35e522dca8b2a381a444d6dff9c7c9` (base `29d1bfd`). New reviewed SHA: `8cd8e1b2aa48c42c94b64677b08cccdc2564623d` (base `ecbbc5d77ede486395055c6a57fd305fa38c22e0` = `merge-base(origin/main, 8cd8e1b)`).
- Delta reviewed: `cbcdf85..8cd8e1b` without main's content. That is the lead amendment `8647dc0` (ADR-015 only) plus the author correction `17acdcb..8cd8e1b` (SP-05a.md only). Merges `17acdcb` and `988a90c` are GitHub "Update branch" merges: author `kaveesha-neth`, committer `web-flow`, parents `ecbbc5d` and `7aa3ec0` from main. `commit-hygiene.mjs:64-73` explicitly allows this pattern, and it passed.
- Revision check: handoff matches the code. `git diff --name-status 7aa3ec0...559634c` = ADR-015 (M), SP-05a.md, reviews/94/{handoff,review,validation}.md. After `8cd8e1b`, only `docs/reviews/94/{handoff,validation}.md` and main's #107 tooling (`ecbbc5d..7aa3ec0`: `.github`, `scripts/`, Agent-Workflow, reviews/107) changed. ADR-015 and SP-05a.md are unchanged after `8cd8e1b`. The ADR text at `8cd8e1b` is byte-identical to `8647dc0`. The round-1 review is unchanged (`git diff cbcdf85 559634c -- docs/reviews/94/review.md` is empty). The scratch branch is still at `647e34d`.
- Decision provenance (checked on GitHub, not taken from the handoff):
  - [PR comment 7490208017](https://github.com/intelli-collective/ChainOps/pull/381#issuecomment-7490208017) (D1–D5) and [#96 comment 7490209072](https://github.com/intelli-collective/ChainOps/issues/96#issuecomment-7490209072) are both authored by `Trishan0`, 2026-12-07T17:21Z, not edited afterwards.
  - Commit `8647dc0`: GitHub author and committer login `Trishan0`; unsigned.
  - [#387](https://github.com/intelli-collective/ChainOps/issues/387) is open and was created by `Trishan0`.
- Experiments not re-run: the delta changes no experimental code or evidence, and no delta claim depends on new measurements. The SP-05a additions in §6/§7 (no CPU, memory or PID limits configured; `Memory 0 / NanoCpus 0 / PidsLimit null`) match `run.py` and my round-1 inspection.
- CI at head `559634c`: all green in [run 47884169914](https://github.com/intelli-collective/ChainOps/actions/runs/47884169914) (install, lint, typecheck, test-unit, test-integration, build, migrations-check, openapi-drift, contract-names, commitlint, commit-hygiene, pr-title, pr-body) and [e2e 47884016132](https://github.com/intelli-collective/ChainOps/actions/runs/47884016132). Local pnpm gates in validation.md were not re-run (docs-only delta).

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R94-01 | High, Open | **Fixed and verified** | D1 (Trishan0, lead and M1 owner) accepts the §11 proposal. ADR-015 r5.4 is rewritten as "**Decided 2026-12-07**" (ADR line 60), and the Status line names the amendment. SP-05a §11/§14 record the decision with links. On `main`, rule 5.4 stays OPEN until this PR merges, as D1 and SP-05a §1/§11 state. AC-2 is now **Met**. |
| R94-02 | Medium, Open | **Fixed and verified** (decision and docs). The production proof is a #96 acceptance criterion | ADR r2.3 (line 38) allows solc-select only as the hash-pinned transitive dependency: no compiler management, executable not on `PATH` in any stage, `$HOME` writable, `~/.solc-select/artifacts` empty after a scan. It matches D2 and #96's binding list. SP-05a §10 says honestly that the spike's PATH did contain the executables. A stale copy remains in Security-Decisions.md (R94-07). |
| R94-03 | Medium, Open | **Accepted by Trishan0, 2026-12-07** (D3) | #94 may close on native cloud-Linux amd64 evidence. Laptop Docker Desktop is tracked in #387 (open) and does not block #96. #123 stays arm64 only. SP-05a §1/§12/§14 changed to match. Not verified on a laptop. |
| R94-04 | Low, Open | **Fixed and verified** | SP-05a §6 (new paragraph) and the §7 matrix row now say neither harness set `--cpus`, `--memory` or `--pids-limit`, and that SP-02 must configure and verify them. |
| R94-05 | Low, Open | **Fixed and verified** (requirement recorded). Implementation is in #96 | New ADR r2.5 (line 40): root-owned pristine cache plus image-built SHA-256 manifest; a fresh per-stage copy on `/workspace`, checked with `sha256sum -c` before each stage; a mismatch ends the run as an Execution error; hostile config left to SP-09. #96 has a binding criterion that includes a tampered-copy test. Residual wording issue: R94-08. |
| R94-06 | Low, Open | **Fixed and verified** | D5: Trishan0 ratifies both Checkpoint 1 exceptions for the spike only, not for production. SP-05a §2/§10 cite it. |

New findings:

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R94-07 | Medium | docs/predev/05-Security/Security-Decisions.md:42, :62, :69 | The security summary of ADR-015 still says "no `solc-select` (rules 2.1–2.4)" and "OPEN: read-only root filesystem (rule 5.4) ... depend on spikes". It also describes the 5.4 writable-layer fallback and does not mention the new r2.5. After this PR merges, it contradicts the amended ADR-015 r2.3/r5.4. Definition-of-Done item 12 asks for the matching `docs/predev/` files to be updated in the same PR. (`discovery/P1-Security.md:69` is a dated discovery note, so it is not counted.) | The lead updates Security-Decisions.md lines 42/62/69 to match r2.3, r2.5 and r5.4 (lead path), on this PR before merge or in a tracked follow-up the lead names. | CONFIRMED | Open, owner Trishan0 |
| R94-08 | Low | docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md:40 (r2.5) vs :58 (r5.2) | The alternative in r2.5, "a read-only bind of the pristine cache with only the lock and list files writable", is not defined against r5.2 "**No host bind mounts**". A read-only mount also cannot have writable files inside it without another layer. The handoff and SP-05a §11 already flag this. The fresh-copy route complies with both rules. | The lead either removes the bind alternative or defines it as a non-host mount (for example a named volume) and explains how lock and list files are written. Until then, #96 uses the fresh-copy route. | CONFIRMED (wording) | Open, owner Trishan0 |

Observations (not findings):
- M4 concurrence on D1–D5 comes from the PR author, who is the M4 owner. The deciding authority is Trishan0 as lead and M1 owner, and PR approval stays with the lead under CODEOWNERS.
- For #96: the spike's `/opt/compiler-cache.sha256` lists absolute `/opt/compiler-cache/...` paths. Checking a `/workspace` copy under r2.5 needs a manifest with relative paths (or `cd` plus rewritten paths).
- ADR r5.4's "same findings as a Slither-driven compile" refers to the `--skip-clean` reference. A default Slither-driven compile fails offline, as recorded in SP-05a §9.
- This PR contains GitHub Update-branch merges. AGENTS.md §6.10 (ADR-030) says to use "Rebase and merge". Whether GitHub keeps that option for this branch at merge time is not verified here.

- Decision: **PASS WITH WARNINGS**. R94-01 is fixed and verified, and both acceptance criteria are Met in the scope the owner accepted. There are no open Critical or High findings. Warnings to track until fixed or accepted: R94-07 (Medium) and R94-08 (Low), both owned by Trishan0. R94-03 is accepted by Trishan0 (2026-12-07; #387). The production requirements in D2/D4 are not verified here and belong to #96, SP-02 and SP-09. This review does not approve or merge PR #381, and does not accept any security policy beyond the owner's recorded decisions.
