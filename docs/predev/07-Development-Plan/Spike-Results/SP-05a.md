# SP-05a — Offline Hardhat and Slither runner feasibility

Date: 2026-12-07. Ticket: [#94 / T-SP-05a](https://github.com/intelli-collective/ChainOps/issues/94).
M1 reviewer/platform lead: Trishan0; implementation owner: Kaveesha Nethmal (M4).

## 1. Executive result and verdict

**PASS — scoped native Linux amd64 technical feasibility.** Hardhat 2 and 3
compiled clean fixture copies offline with Solidity 0.8.31. Slither consumed
Hardhat 3 build-info without recompilation and produced the same complete
finding multiset as Slither-driven compilation. The read-only root worked with
the writable compiler-cache copy on the per-run workspace volume.

Two important hypotheses **failed**: native compiler execution from HOME's
default noexec tmpfs, and default Slither-driven compilation preserving a warmed
cache. The former needs cache placement on the existing executable workspace;
the latter needs upstream `--skip-clean` for the forced-compilation comparison.
Neither required a writable root or a replacement compiler downloader.

**Owner decision recorded:** Trishan0 (M1 owner and lead), with M4 concurrence
from Kaveesha Nethmal, accepted the disposition on 2026-12-07 (see §11).
The lead's ADR amendment is committed on this PR and awaits merge; main's ADR
status changes when that amendment merges. Container CPU/memory/PID
enforcement, arm64 and direct Windows/macOS Docker Desktop behavior remain
**NOT VERIFIED**. These limitations do not invalidate the individual successful
offline, equivalence or read-only-root experiments.

## 2. Research questions and authority

Questions: can real project-local Hardhat 2/3 compile offline from image caches;
which paths and compiler implementations are required; does no-recompile
Slither preserve findings; does a read-only root work; what are the measured costs
and defensible fallbacks?

Authority: `Spikes.md` SP-05; `05-Security/Risk-List.md` SP-05 and R-01/R-06;
ADR-015 rules 1–2, 5–6; ADR-001 rules 2–5/13; ADR-011 image/CI provisions;
FR-M1-032/033/035–037/039/041/042/047 and FR-M4-001–005; M1/M4 agent instructions;
ADR-030/031, Agent-Workflow and Definition-of-Done. The experimental work changed
no production code, contract, schema or release infrastructure. The lead's later
ADR amendment is preserved and attributed in §11.

[Checkpoint 1 authorization](https://github.com/intelli-collective/ChainOps/issues/94#issuecomment-7476722411)
records the developer's scoped exceptions: pinned transitive solc-select may be
installed but must not manage compilers; this rootless Cloud environment may be
used with external bounds despite unavailable cgroup enforcement. These are
experimental exceptions, not production security-policy amendments.
Trishan0 subsequently **ratified both exceptions for the spike only** on
2026-12-07, with M4 concurrence, in [disposition D5](https://github.com/intelli-collective/ChainOps/pull/381#issuecomment-7490208017).
That ratification does not accept the cgroup-none configuration for production.
Disposition D2 supplies the production dependency clarification recorded in §11.

## 3. Repository baseline and fixture provenance

- Experiment baseline: `1f101c40ce8d77ab3da2281d7fe964b9cd205892`.
- Result branch synchronized through `70c427790bf56700f9cfce4e76e80ba2ed6f457f`,
  then `29d1bfd1138ba4a1e424895f78fba075f4f9a1a6`, after unrelated main advances.
  Fixture and ADR-015 inputs were unchanged; application validation was repeated
  after material main changes. #105 working resources were not modified.
- Dependency #83 was closed; fixture PR #328 merged at
  `16131e12cb9230f4efdcd6f0e395f8c77dba9850`, an ancestor of both baselines.
- Canonical `apps/api/test/fixtures/chainvault/` was never changed. Disposable
  copies supplied Hardhat 3.24.0, `contracts/Escrow.sol`, `Escrow.t.sol`, and the
  fixed Escrow variant. A scratch-only CommonJS Hardhat 2.30.0 project used the
  same Escrow source and Solidity version. Its generated npm lock is preserved.
- Original SHA-256: Escrow `b70b28def915f24a4a6c893c22454d03ef6a074aca6e5836359e062c8c9edd4f`;
  Solidity test `8f28cab8eb0b1b8c22526d53c75f357ecbff7809283dfa56b24194355e7626eb`;
  fixed variant `3b212c57d8c1e29fc196f67b9190ff0225e09fc525fd56b82b637ae26bd0c754`.

## 4. Environment and pinned toolchain

| Item | Observed value |
|---|---|
| Host | Debian 13, native x86_64 Linux; 3 available CPUs; 10,452,434,944 bytes RAM; no swap |
| Docker | Rootless Engine 29.9.2, VFS storage, cgroup v2 with driver `none`, builtin seccomp |
| Storage | 7.9-GiB workspace filesystem; initially about 7.5 GiB free |
| Image | `linux/amd64`, Node 24.23.0; 661,059,865 bytes |
| Official base | `node:24.23.0-bookworm-slim@sha256:8e12e31d005d7c14673383bdc64449a483168ec397230792c493fce5c28013e8` |
| Experimental image ID | `sha256:53ea00af6f4d6f7fc3f00bb9b2bde8c5ae309e8ca302c41983fd02bfe2004707` |
| Image Python | Debian Python 3.11.2, isolated `/opt/venv` |
| Analysis tools | Slither 0.11.6, crytic-compile 0.4.2, transitive solc-select 1.2.0 |
| Hardhat | Image pre-warm projects: 2.30.0 and 3.24.0; runtime project-local executables: same respective versions |
| Solidity | Native 0.8.31+commit.fd3a2265, verified execution in both Hardhat versions |
| Runtime identity/tools | UID/GID 10001; root-owned `/opt` tools; Slither executable mode 0555 |

The complete Python closure contains 47 exact pins with wheel SHA-256 hashes.
Each matched official PyPI metadata; installation used `pip --require-hashes`
and `pip check` passed. npm fixture installation used committed locks and
`npm ci`. Fixture dependency installation and cache preparation had network
access; runtime compilation and scanning did not. No fetch-capable `npx` command
was used in the experiments.

## 5. Compiler-cache preparation and verification

Actual Hardhat downloaders populated `hardhat-nodejs/compilers-v2` and
`compilers-v3`, each with `linux-amd64/` and `wasm/` lists and 0.8.31 binaries.
Hardhat 2's upstream WASM downloader was explicitly warmed as well as its native
compile; Hardhat 3 prepares both implementations. No downloader was replaced.
Hardhat 2 verifies Keccak-256; Hardhat 3 verifies SHA-256. Native binaries retain
execute permission. Both observed compile paths used native solc, not solcjs.

Sources: `https://binaries.soliditylang.org/{linux-amd64,wasm}/list.json` and their
listed files. Native SHA-256:
`aac9cd0116e9ae0cd3d8f64a8641381845dc9f12e2a52653de36fb619323e557`.
WASM SHA-256:
`3aff685785055588b03e1c0786ee92cada7f4068a65c7aed3a8a868c43253ee0`.
Full list metadata and pristine-cache checksums are preserved in scratch evidence;
both provenance trials verified every pristine cache file successfully.

Image cache: `/opt/compiler-cache`, root-owned and protected. Each trial copied
it to `/workspace/compiler-cache/hardhat-nodejs` with writable runner ownership,
using `XDG_CACHE_HOME=/workspace/compiler-cache`. Hardhat's actual resolved cache
paths and native subprocesses confirmed that location. No runtime state was
reused between trials. Cache size: **53,150,828 bytes**. Only 0.8.31 is verified;
the entire curated ADR set and WASM compilation itself are **NOT VERIFIED**.

## 6. Methodology and experimental controls

Twenty-five disposable trials include qualification failures, controls and
diagnostics. Each used a fresh container, workspace volume, HOME/tmp tmpfs and
compiler-cache copy. Projects began without generated artifacts or project
caches. Positive compile logs report actual compilation and new build-info.
Hardhat 2 used its default Paris EVM target; Hardhat 3 used Osaka. No comparison
is claimed across those different Hardhat configurations. Slither comparisons
use identical Hardhat 3 source, settings, working directory and detectors.

Offline evidence combines inspected `NetworkMode=none`, no attached egress
network, only loopback interfaces/no route, and a refused bounded public npm
request. Preparation successfully downloaded from npm and Solidity servers.
Runtime containers carried no credentials, repository Git metadata or Docker
socket. There were no bind mounts or host namespaces.

Hardening: non-root UID 10001, read-only root, capabilities dropped, effective
capabilities zero, no-new-privileges active, default seccomp active, no privileged
mode/devices. Workspace used a named volume. HOME and /tmp remained writable
**noexec**, nosuid/nodev tmpfs; /tmp was 256 MiB, HOME 512 MiB, nofile 4096.
Actual container inspection and `/proc` observations are preserved.

Neither the author's harness nor Claude's independent reproduction harness
configured CPU, memory or PID limits: no `--cpus`, `--memory` or `--pids-limit`
was requested. Recorded inspection shows `NanoCpus=0`, `Memory=0` and
`PidsLimit=null`. Enforcement was not exercised even on a host supporting cgroups;
its **NOT VERIFIED** status is not explained solely by the author's driver `none`.
SP-02 must configure explicit limits and verify their enforcement.

External bounds: 600-second exec and 1800-second trial deadlines; serial trials;
two-second host-storage/workspace sampling; removal below 1 GiB host free or above
3 GiB observed workspace. The qualified timeout control printed a start marker,
timed out at two seconds, force-removed its container, and verified it absent
from Docker inspection (2.918 seconds including removal). Every recorded trial
container was removed; no #94 volumes remained. These are **not** cgroup limits.

## 7. Experiment matrix and measured results

| Experiment | Outcome | Evidence/result |
|---|---|---|
| A — native image | PASS | amd64 image, pinned tool versions, UID 10001 and protected tools verified |
| B — Hardhat 2 offline | PASS | 3/3 clean native compilations, exit 0; artifacts/build-info produced |
| C — Hardhat 3 offline | PASS | 3/3 clean native compilations, exit 0; two source files compiled |
| C — fixture tests | PASS | 2 Solidity tests passed offline; test command exit 0 |
| D — finding equivalence | PASS | 3 default-variant comparisons and 1 fixed-variant comparison matched |
| E — read-only root | PASS with cache placement | compile and scan succeeded with workspace cache; HOME cache failed under noexec |
| F — controls | PASS | missing cache/build-info failed; root write denied; timeout removed container |
| Container CPU/memory/PID enforcement | NOT VERIFIED | Neither harness configured these limits; SP-02 must test explicit limits; external bounds are not equivalent |

Host monotonic timings include Docker exec overhead. Three comparable repetitions
per main group; diagnostic Node tracing is excluded. All projects were fresh,
with prepared dependencies/compiler caches and potentially warm host file caches.

| Operation | Seconds, individual repetitions | Median (range), seconds |
|---|---|---|
| Hardhat 2 compile | 0.405, 0.411, 0.340 | 0.405 (0.340–0.411) |
| Hardhat 3 compile | 0.580, 0.582, 0.611 | 0.582 (0.580–0.611) |
| Slither consuming build-info | 0.841, 0.883, 0.968 | 0.883 (0.841–0.968) |
| Slither-driven forced compile, `--skip-clean` | 1.688, 1.648, 1.620 | 1.648 (1.620–1.688) |

Valid image construction: 108.740 seconds (attempt 3). Cache warming alone:
3 seconds, measured with whole-second resolution; excludes dependency preparation.
Offline Solidity test execution: 0.563 seconds, n=1. Wheel preparation duration,
peak CPU and peak memory: **UNAVAILABLE**. Minimum sampled runtime host free
space, including qualification trials: 1,611,804,672 bytes; maximum sampled
workspace: 158,015,005 bytes. These are Cloud observations, not laptop benchmarks.

## 8. Slither semantic comparison and no-recompile proof

Both paths used Slither defaults, 102 detectors, crytic-compile 0.4.2 and identical
ChainVault copies at `/workspace/project`. The reference invoked
`slither . --npx-disable --skip-clean --json ...`, which actually ran
`hardhat compile --force`. The other path first ran local Hardhat, then
`slither . --npx-disable --hardhat-ignore-compile --json ...` offline.

Comparison parses JSON and compares structured finding multisets, retaining
**every detector field**: check, impact, confidence, complete elements and source
mappings, contract/function context, description, ID, Markdown and reference.
Only JSON object-key order and detector-array order are ignored. Multiplicity
is retained. Identical working directories avoided path normalization. All three
default comparisons and the fixed comparison matched without discarding fields.

| Check | Impact / confidence | Default | Fixed |
|---|---|---:|---:|
| reentrancy-eth | High / Medium | 1 | 0 |
| reentrancy-events | Low / Medium | 1 | 0 |
| incorrect-equality | Medium / High | 2 | 2 |
| low-level-calls | Informational / High | 2 | 2 |
| naming-convention | Informational / High | 2 | 2 |

Successful scans emitted JSON `success: true` and exited **255** because findings
exist; this is distinguished from compilation/scanner failures. The no-recompile
PATH audit recorded only `console --no-compile`, with no clean/build/compile
command. Before/after artifact SHA-256 manifests were identical. A diagnostic
Node subprocess trace recorded one native solc invocation for the explicit
compile and none during the subsequent scan; its findings also matched the
uninstrumented run. The audit forwards the real executables and does not replace
compiler downloading or compilation.

## 9. Failure details and negative controls

| Control/failed hypothesis | Actual result |
|---|---|
| Empty HH2 cache, network none | Compile exit 1, HH502 compiler-list download failure; no artifacts |
| Empty HH3 cache, network none | Compile exit 1, HHE905 compiler-list download failure; no artifacts |
| Missing build-info, ignore-compile | Slither exit 1; missing build-info error, no successful empty scan |
| Native cache under HOME tmpfs | Compile exit 1, native solc spawn EACCES; mount observations show noexec |
| Protected root write | `Read-only file system` writing a deliberately mode-0666 root probe |
| Workspace/tmp/HOME writes | Approved writes succeeded; tool-directory write refused |
| Default Slither-driven offline compile | Exit 1 after `clean --global` removed trial cache; HHE905, no build-info |
| External timeout | Start marker observed, exit 124, container forcibly removed and absence verified |

`--skip-clean` is an upstream crytic-compile option, verified in its parser and
compilation dispatch. Its use changes the reference's cleaning policy explicitly;
it still forces real compilation from empty project artifacts. The failed default
behavior remains recorded. No experiment relaxed root, network or capability
protections to obtain success.

Initial image construction exhausted VFS storage through repeated filesystem
layers (exit 102, 91.500 seconds). Only identified #94 cache records were
reclaimed. One installation layer bounded storage. Attempt 2 built in 106.991
seconds but fixture directory permissions blocked the runner. Read access was
corrected while preserving root ownership/non-writability for attempt 3. An
initial storage-parser race on container removal and a profiler shutdown
diagnostic were corrected; original observations remain. These qualification
failures are excluded from successful timing groups.

## 10. Security assessment and solc-select exception

Authoritative PyPI metadata confirms Slither 0.11.6 requires crytic-compile
`>=0.4.2,<0.5.0`, and crytic-compile 0.4.2 requires `solc-select>=1.0.4`.
The full closure was installed normally, pinned/hash-verified; no dependency
metadata was patched or resolution bypassed. `solc-select==1.2.0` was the scoped
experimental exception to ADR-015 rule 2.3, subsequently ratified for this spike
by the lead (D5). The authorized production clarification is recorded in §11.

Python profiling observed solc-select module imports only, no compiler-management
API calls. Neither the `solc` nor `solc-select` executable wrapper was invoked.
Imports created empty HOME `.solc-select/artifacts` directories; no Solidity
compiler was installed, selected or downloaded through solc-select. Writable HOME
is therefore relevant even when Hardhat caches are on the workspace.

Trusted fixture feasibility is not a hostile-repository isolation assessment.
This spike verifies neither VPS network policy nor production cgroup enforcement.
No-recompile mode still loads the repository's Hardhat configuration through
`console --no-compile`; it does not remove the need for the run sandbox.
Tools and pristine caches remained protected, copies were per-run, and no image
was published. No production sandbox implementation changed; the subsequent
formal owner decision is recorded separately in §11.

The preceding experiments did not implement the subsequently accepted production
requirements. The spike's audit wrappers and virtualenv executables were on PATH
for observation; their non-invocation does not demonstrate executable exclusion.
The lead's documentation amendment now records the formal decision, while
production implementation remains #96. Existing experimental data is unchanged.

## 11. DECIDED — owner disposition and pending ADR amendment merge

**DECIDED on 2026-12-07 by Trishan0 (M1 owner and platform lead), with M4
concurrence from Kaveesha Nethmal**, in the [formal disposition D1–D5](https://github.com/intelli-collective/ChainOps/pull/381#issuecomment-7490208017).
The decision is accepted and recorded; it is not awaiting a further owner decision.
Trishan's amendment, commit `8647dc0cf4a50937f13a19cd35c131b906ad89b8`, updates
ADR-015 r2.3/r5.4 and adds r2.5 on this PR. **Its merge is still pending**:
main's rule 5.4 stops being OPEN when the amendment merges. Neither the decision
nor this correction authorizes merging PR #381.

- **D1 / r5.4:** retain `ReadonlyRootfs=true`; keep `/tmp` and HOME tmpfs
  `noexec,nosuid,nodev`; put the writable cache copy on the per-run `/workspace`
  volume with fixed `XDG_CACHE_HOME`. No writable-root or amd64 solcjs fallback;
  Slither retains `--hardhat-ignore-compile`. D4's integrity requirement applies.
- **D2 / r2.3:** allow the hash-pinned solc-select Python package only as the
  transitive Slither/crytic-compile dependency. Compiler download, installation
  or selection through it remains forbidden. Its executable must be excluded
  from runner PATH in **every stage**. HOME must remain writable tmpfs for import
  initialization; #96 must demonstrate `~/.solc-select/artifacts` remains empty
  after a scan. These are binding production requirements, not claims about the
  original experimental PATH.
- **D3 / accepted scope:** #94 may close on native cloud-Linux amd64 evidence.
  Direct amd64 laptop Docker Desktop verification is tracked by existing
  [#387](https://github.com/intelli-collective/ChainOps/issues/387), does not block
  #96, and is not assigned to #123; #123 remains native arm64 only.
- **D4 / r2.5:** #96 must ship a root-owned pristine cache, not writable by runner,
  with an image-built SHA-256 manifest. Each stage gets a **fresh** workspace
  copy with fixed `XDG_CACHE_HOME`, or the disposition's read-only-bind alternative
  with only lock/list files writable. Verify the stage copy against the manifest
  with `sha256sum -c` **before that stage**; mismatch ends the run as Execution
  error. A tampered-copy test is mandatory in the [binding #96 requirements](https://github.com/intelli-collective/ChainOps/issues/96#issuecomment-7490209072).
  Hostile-repository/Hardhat-config finding integrity remains SP-09. The original
  spike refreshed caches per trial and verified the pristine cache in provenance
  trials; it did not verify this new per-stage/tamper requirement.
- **D5 / ratification:** the solc-select install exception and cgroup-none host
  exception are ratified **for the spike only**, not as production exceptions.
  D2 replaces the dependency exception for production. CPU/memory/PID enforcement
  remains NOT VERIFIED and belongs to SP-02.

**Mount boundary for lead clarification:** ADR-015 r5.2 still prohibits host bind
mounts. The newly recorded read-only-bind alternative grants no permission to
violate that prohibition. The fresh-copy-on-workspace route is available without
host binds. Any proposed interpretation requiring a host bind must be resolved
by the lead before #96 adopts it; this correction neither changes Trishan's ADR
text nor specifies such an implementation.

## 12. Follow-ups and limitations

- #96 production runner: implement the binding D2/D4 and amended r2.3/r2.5/r5.4
  requirements above, including executable exclusion, empty artifacts directory,
  fresh per-stage integrity checks and tampered-copy failure test; then complete
  cache placement/initialization,
  immutable toolchain, full curated compiler-set validation and reproducible
  dependency/image update policy. Preserve real Hardhat downloader behavior.
- #183 M4 stage: consume build-info, distinguish successful findings from scanner
  failure/empty scans, record tool versions and preserve output limits.
- SP-05b/#123: native arm64; SP-02: explicit production sandbox-limit configuration
  and enforcement. Direct amd64 laptop Docker Desktop for Linux was measured
  in #443 (section 15). Windows and macOS Docker Desktop remain NOT VERIFIED; no OS-portability claim here.
- Only trusted 0.8.31 fixtures were tested. HH2 warns this compiler is not fully
  supported for some features such as stack traces. WASM files were warmed and
  verified, but WASM compilation/performance and arbitrary repositories are untested.
- Image rebuild digests may vary with Debian repositories and compiler-list
  metadata. Exact tested image ID, locks, compiler hashes and lists are preserved.
  Peak resource use and wheel preparation timing were not measured.

## 13. Reproduction and scratch revision

Scratch branch: `94-offline-runner-experiments`; exact evidence revision:
`647e34d211b97342042c031abd022ad3a4506d2c`.
Retrieve it independently; never merge/cherry-pick it into the result branch:

```sh
git fetch origin refs/heads/94-offline-runner-experiments
git worktree add --detach ../chainops-94-reproduce 647e34d211b97342042c031abd022ad3a4506d2c
cd ../chainops-94-reproduce
python3 spike-94/prepare.py
```

Then follow `spike-94/README.md`: build the digest-pinned image, run uniquely
named timeout/compile/scan/control trials, and compare JSON. The scratch branch
contains harnesses, exact locks, measurements, container inspections, small raw
JSON/text observations and cache provenance, but no binaries/images/caches.
`restore-evidence.py` plus `analyze.py` checks recorded evidence; it is explicitly
separate from fresh execution. Main-baseline changes and validation are detailed
in `docs/reviews/94/validation.md`; independent-review instructions are in
`docs/reviews/94/handoff.md`.

## 14. Acceptance-criteria assessment

| Issue acceptance criterion | Assessment |
|---|---|
| Offline compilation works; same findings | **Met in the owner-accepted native cloud-Linux amd64/0.8.31 scope (D3)**; HH2/HH3 compile and default/fixed Slither comparisons passed; laptop verification is #387 |
| ADR-015 rule 5.4 decision recorded | **Met**: Trishan0's 2026-12-07 decision with M4 concurrence is recorded in §11 and the linked disposition; the lead's ADR amendment awaits merge |

Both issue acceptance criteria are met in the owner-accepted native Linux amd64
scope. The original Claude **FAIL** review remains unchanged. These corrections
await genuine independent Claude **delta review** and normal human PR approval;
the accepted owner disposition is not production rollout or merge authorization.

## 15. Laptop result: Docker Desktop for Linux (#443, 15 December 2026)

Ticket #443 (runner check from #387). **Same commands as section 13, one run each; not a timing benchmark. Docker Desktop for Linux only. Windows and macOS: NOT VERIFIED.**

**Setup.** Docker Desktop 4.90.0 for Linux (context `desktop-linux`, Engine 29.7.2, containerd snapshotter), Ubuntu host, native x86_64, 12 CPUs, 14 GiB RAM. Scratch branch `94-offline-runner-experiments` at `647e34d2`. The image was rebuilt on the laptop from the committed locks: ID `18d951d83f6c`, 988 MB. Image build time was not recorded. Trials used the prefix `dd-`; the raw records are not committed (the scratch branch is never merged). The harness set no CPU, memory or PID limits (`Memory 0`, `PidsLimit null`), as before, so those stay NOT VERIFIED.

| Experiment | Docker Desktop for Linux | Same as the Linux record? |
|---|---|---|
| Timeout control | Exit 124 after 2.2 s, container removed | Yes |
| Hardhat 2 offline compile | PASS, exit 0 | Yes |
| Hardhat 3 offline compile | PASS, exit 0 | Yes |
| Slither on build-info vs Slither-driven (`--skip-clean`), default variant | Equivalent, 8 findings each | Yes |
| Same comparison, fixed variant | Equivalent, 6 findings each | Yes |
| Compiler cache in HOME (noexec tmpfs) | Fails: compiler cannot start from HOME (noexec), compile exit 1 | Yes (expected failure) |
| Empty compiler cache, network none | Fails, compile exit 1 | Yes (expected failure) |
| Missing build-info | Slither fails: `artifacts/build-info is not a directory`, exit 1 | Yes (expected failure) |
| Compiler trace (`--trace-compiler`) | Compile and scan exit 0 | Yes |
| Provenance | exit 0 | Yes |
| Isolation check | UID 10001, `CapEff` 0, `NoNewPrivs` 1, seccomp 2, root `ro`, `/tmp` and HOME `noexec` tmpfs, only `lo` network | Yes |

Slither exits 255 when it finds issues; the comparison, not the exit code, is the result.

Timings, one run each (Linux median of three in section 7, in brackets): Hardhat 2 compile 0.474 s (0.405), Hardhat 3 compile 0.735 s (0.582), Slither on build-info 1.502 s (0.883), Slither-driven forced compile 2.107 s (1.648). Each is slower, by roughly 15 to 70 percent. With one sample and no repeat, this is not a finding; treat it as an upper estimate for a laptop.

**Differences found.** None in pass or fail. The root filesystem is a containerd overlay path instead of VFS; `/workspace` is ext4. No differences in the controls.

**ASSUMPTION:** the result carries to Docker Desktop for Windows and macOS. If a Windows or macOS laptop behaves differently (for example in how `noexec` or the volume is mounted), SET-03a and the sandbox settings need review.
