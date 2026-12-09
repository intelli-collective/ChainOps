# Independent Codex Review - #96 Node 24 runner and offline compilers

## 1. Phase and reviewed revision
- Handoff: `docs/reviews/96/handoff.md`.
- Module / developer / tool: M1 / ACHINTHA JAYAWICKARAMA / Codex.
- Range: `e4fcc2288521e0107efcbe2334623c97ca597fd3...bb2f88cdc2ef6dd0e466007516ac752e33769d28`; branch `96-node24-offline-runner`; [PR #399](https://github.com/intelli-collective/ChainOps/pull/399).
- Revision check: both commits exist, merge-base with origin/main equals the stated base, all 19 changed implementation files match the handoff, and HEAD equals the reviewed implementation. Only review documents were untracked.
- Reviewer: independent Codex agent, 2026-12-09. This is not Claude review or human owner approval.
- Skills: chainops-code-review, chainops-security-deployment-review, chainops-documentation-consistency; testing rules applied.
- Reviewed source by component: image/workflow, wrappers/cache boundary, compiler metadata/downloader, and unit/image smoke tests. Generated npm locks reviewed mechanically against their stated source revisions; Python pins and compiler metadata also compared mechanically. No implementation component skipped.

## 2. Overall decision
**PASS** - all ticket acceptance criteria, including binding D2/D4 image requirements, are verified for the reviewed amd64 revision; no confirmed findings.

Blocking items: none. Human M1/lead approval remains required for these owned paths.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
None.

## 6. Requirements compliance
| AC / requirement | Handoff status | Review result | Evidence |
|---|---|---|---|
| T-M1-013: ChainVault compiles offline | Not verified | Met | Same-head real image CI executes fresh HH2 and HH3 compilations with Docker network none. |
| T-M1-013: non-root and read-only root | Not verified | Met | Dockerfile USER runner; smoke verifies UID/GID 10001, denies root writes and checks immutable tools while using read-only root. |
| D4 / ADR-015 r2.5: pristine root-owned manifest/cache, fresh verified workspace copy, tamper refusal | Partially met | Met | Root-built immutable cache/manifest; stage wrapper refreshes fixed workspace path and checks inventory/symlinks plus actual sha256sum; CI verifies byte tamper and symlink refusal with exit 70 and suppressed command execution, followed by successful fresh recovery. Local tests cover extra/missing files and invalid manifest paths. |
| D2 / ADR-015 r2.3: transitive-only solc-select, no executable on PATH, writable HOME, empty artifacts after scan | Not verified | Met | Accepted hash-pinned dependency closure, venv excluded from image PATH, direct Slither wrapper, writable noexec HOME; real scan checks known findings, unchanged artifacts and empty/nonexistent solc-select artifacts. |
| ADR-015 r1-2 / accepted SP-05a follow-up: pins and curated compilers | Implemented | Met in ticket scope | Digest-pinned Node image; exact npm/Python dependency provenance; 42 compiler metadata entries match official Solidity mirror; real CI compiles all 21 native versions and one WASM case with normal Hardhat downloaders. |

DECIDED: ticket #96 explicitly scopes amd64 image/CI; native arm64 is after SP-05b. The binding 2026-12-07 ticket comment and amended ADR-015 require the fresh-copy route used here. No host bind alternative is assumed.

ASSUMPTION / downstream obligation: #226 and later stage implementations must invoke chainops-stage on every controlled exec and map exit 70 to execution_error. The current executor remains a stub. The README explicitly records this, and this image-only PR does not claim completed application orchestration. Hosted cgroup/network/quota enforcement, hostile Hardhat configuration integrity, other Node majors and image publishing are outside this ticket, not waived requirements for deployment.

## 7. Security observations
Checked surfaces G (sandbox), I (runtime/environment separation), J (inputs/secrets/logs) and K (fail-closed execution errors), within this image's reach. Tools and pristine compiler files remain root-owned/read-only; runtime is unprivileged, with no socket or host bind in the smoke harness. The cache verifier rejects links, special entries and extra/missing files before command execution; the immutable manifest is outside the workspace. Writable cache permissions preserve real downloader operation. No secret inputs or signing/deployment actions were needed.

The image fixes PATH; the reviewed checker still resolves sha256sum through that PATH. An absolute checker path is a reasonable additional hardening measure for future executor environment handling; no current implementation path establishing an override/bypass was found, so this is not reported as a confirmed defect. This review does not establish resistance to arbitrary repository configuration, which is explicitly SP-09.

## 8. Testing assessment
| Verification | Handoff result | Reviewer result |
|---|---|---|
| Cache unit suite, real Git sha256sum on Windows PATH | PASS 3/3 | PASS 3/3 at reviewed HEAD; no source modifications |
| node --check warm-compilers.cjs | PASS | PASS |
| Real amd64 image build and offline smoke | Pending | PASS: [runner-image run 48301663331](https://github.com/intelli-collective/ChainOps/actions/runs/48301663331), head bb2f88cdc2ef6dd0e466007516ac752e33769d28 |
| Repository lint/typecheck, unit/integration/build and policy checks | PASS local / CI pending | PASS in same-head [repository CI](https://github.com/intelli-collective/ChainOps/actions/runs/48301663176); all 15 PR checks pass including runner-image and [e2e](https://github.com/intelli-collective/ChainOps/actions/runs/48301663181) |
| Pin provenance | Source references supplied | PASS: Python lock exactly equals accepted spike revision 647e34d; HH2 and HH3 npm locks exactly match cited source locks after removing package-name metadata; all 42 compiler build records/releases match ethereum/solc-bin official mirror |
| Commit hygiene | Required | PASS: Conventional implementation commit with Refs #96; no AI co-author trailer |

CI logs directly show HH2/HH3 ChainVault compilation, all 21 curated native compiler versions, 0.8.31 WASM, successful Slither findings/no-recompile checks, and two expected integrity errors followed by fresh-copy recovery. Tested image config ID: `sha256:db2e22e09d62184b148022767f6eb9c94ee06409eefc3b639e43908408ae8d6f`.

Coverage: UNAVAILABLE - no coverage report produced. Docker tests were not rerun on this Windows laptop because Docker is absent; actual same-head CI execution was inspected instead. Existing tracked fixture is used without secrets. Unit and smoke negative tests exercise the cache boundary rather than merely duplicating implementation.

## 9. Unverified items
- Full RunSandbox/stage orchestration and outcome mapping: verify when #226 and stage tickets implement the documented caller obligation; not claimed complete here.
- Native arm64, Docker Desktop portability, hosted rootless/cgroup/network/quota enforcement and hostile-repository configuration: tracked separate work; this review claims only trusted-fixture linux/amd64 image feasibility and the tested cache gates.
- Individual generated dependency source bodies were not audited; lock equality, hash-enforced installs, pip check and real image runtime were verified.

Decisions needed: none for this ticket's image scope. M1 lead must retain the downstream integration requirement and provide normal human PR approval; no policy or residual-risk acceptance is implied by this review.
