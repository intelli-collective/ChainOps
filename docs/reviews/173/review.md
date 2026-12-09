# Codex Review - #173 Docker client via socket proxy with hardened containers

## 1. Phase and reviewed revision
- Handoff: `docs/reviews/173/handoff.md`.
- Module / developer / tool: M1 / ACHINTHA JAYAWICKARAMA / Codex.
- Review range: `357e2f187f0b086525ccd9eaed76744567dd9473...2bf15cc2248ea2a3531e4df639705c37dfd39639`.
- Branch: `173-hardened-docker-socket-client`; PR: https://github.com/intelli-collective/ChainOps/pull/398.
- Revision check: commits exist; merge-base with `origin/main` equals the stated base; all ten changed paths match the handoff; no subsequent implementation changes at review time. Reviewed the complete 797-line implementation diff and directly relevant callers/configuration.
- Reviewer: independent Codex agent, 2026-12-09. This was not a Claude run or human approval.
- Skills applied: chainops-code-review, chainops-security-deployment-review, chainops-documentation-consistency; testing evidence rules from chainops-testing.

## 2. Overall decision
**PASS** - Both ticket acceptance criteria are verified by same-revision real Docker CI; no confirmed correctness, security or documentation findings in the reviewed scope.

Blocking items: none. Module owner/lead approval remains required.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
None.

## 6. Requirements compliance
| AC / rule | Handoff status at review entry | Review result | Evidence |
|---|---|---|---|
| Docker integration: container gets flags and labels | Not verified; CI pending | Met | `run-docker.client.int.spec.ts`, engine test: real create/start, inspected identity/limits/labels, writable workspace/tmp/home, denied root write, repeated cleanup; same-head integration CI passes all three new tests. |
| Proxy denies image build calls | Not verified; CI pending | Met | Integration test sends real POST requests to build, image-create, system-prune and secret-create endpoints and requires HTTP 403. |
| ADR-015 r3.2, r3.7, r5; ADR-026 r5 configured limits | Implemented | Met for ticket scope | Strict metadata-only `containerSpec`, fixed hardening/create snapshot, config-backed CPU/memory/PID limits, pinned proxy ACLs, no published proxy port and dedicated internal worker network. |
| BE-2/BE-7 worker boundary | Implemented | Met | Provider is private to `PipelineJobsModule`; no facade, contract, HTTP route, job payload or shared schema changes. |
| ADR-026 r8.2 repeatable cleanup | Implemented | Met for adapter scope | Ownership checked before container/volume mutations; exact container IDs validated; missing resources tolerated; repeated removal verified against Engine. |

Not counted as this ticket's requirements: production runner image/tool compatibility (#96), actual stage execution and RunSandbox integration, stage network changes, compiler-cache integrity, sweeper reconciliation, workspace quota and hosted rootless/cgroup enforcement. These are explicitly identified as later work or OPEN spike outcomes in the approved references and handoff.

## 7. Security observations
- Surfaces reviewed: G (sandbox), I (local/hosted separation), J (diagnostics/secrets), K (timeouts/cleanup).
- Traced strict run/settings validation through volume creation, the sole container builder, proxy HTTP transport and ownership checks before start/remove. No repository-supplied command, environment map, bind mount, privileged flag or generic Docker request API is exposed.
- Create fixes non-root identity, read-only root, dropped capabilities, no-new-privileges, private IPC, network none, no restart, bounded resources and named workspace/tmpfs mounts. Snapshot and Engine tests exercise these boundaries.
- Compose isolates the raw socket holder on the internal runner-control network; only the worker joins it. The read-only socket bind is correctly documented as insufficient to restrict Docker API writes; endpoint ACLs and trusted request construction supply that boundary.
- Transport rejects raw sockets and URL credentials/paths, disallows redirects, applies a timeout and response-size bound, and replaces Docker/transport diagnostics with a fixed unavailable error. No secrets or environment files were read during review.
- Exact-ID and managed/install/run label checks prevent accidental foreign-resource mutation. Ambiguous creates are not blindly retried or cleaned up. Later reconciliation remains necessary as documented.

## 8. Testing assessment
All linked CI evidence below is for implementation SHA `2bf15cc2248ea2a3531e4df639705c37dfd39639`, verified independently with `gh run view` and filtered job logs. The reviewer did not run local tests or mutate Git state; Docker is absent locally.

| Command / check | Handoff result | Reviewer verification |
|---|---|---|
| `pnpm lint` | PASS locally | Same-head [CI lint PASS](https://github.com/intelli-collective/ChainOps/actions/runs/48290761769/job/148257619640). |
| `pnpm typecheck` | PASS locally | Same-head [CI typecheck PASS](https://github.com/intelli-collective/ChainOps/actions/runs/48290761769/job/148257619711). |
| Focused Docker unit tests | 19 PASS locally | Same-head [unit job](https://github.com/intelli-collective/ChainOps/actions/runs/48290761769/job/148257619834): client 11/11 and spec 8/8 PASS; API CI total 60 files / 442 tests PASS. Local 59/429 is recorded separately in the handoff. |
| `pnpm test:int` | NOT RUN locally; pending at handoff entry | [Integration job PASS](https://github.com/intelli-collective/ChainOps/actions/runs/48290761769/job/148257619769): new Docker file 3/3 PASS; suite 69 files, 547 passed / 1 skipped. No new Docker test is skipped. |
| Compose/E2E | NOT RUN locally | Same-head [E2E run PASS](https://github.com/intelli-collective/ChainOps/actions/runs/48290761843/job/148257313460). |

- Full [CI run](https://github.com/intelli-collective/ChainOps/actions/runs/48290761769) is successful on the reviewed SHA, including build, commit checks and migration checks.
- Tests cover the complete create-body snapshot, injected Docker fields, malformed identities/configuration, foreign-resource ownership, sanitization, real Engine flags and proxy denials.
- Image-only fixture substitution is suitable evidence for both ticket ACs: all production hardening fields and adapter/proxy operations are retained. It does not establish future production-image compatibility.
- Coverage: UNAVAILABLE - no coverage report was produced or reviewed. No missing test blocks either ticket AC.

## 9. Unverified items
- Production #96 image is assumed to provide `runner` UID/GID 10001, `/usr/bin/tini` and runner-owned `/workspace`; validate with that image when available.
- Hosted rootless/cgroup enforcement, platform reachability during Build, quotas and hostile-repository execution are not established by these local control-plane tests. Follow the explicitly deferred spikes and stage tickets before claiming those guarantees.
- Bounded-response and timeout code was inspected; dedicated malformed/oversized/stream-timeout fault tests were not present. This does not leave either ticket AC unverified.
- Decisions needed: M1/lead should confirm the #96 image contract during integration; retain SP-02 decisions on hosted limits/quota and SP-08 laptop reachability. No new design decision is required for this ticket's reviewed scope.

## Review round 2 - 2026-12-09

- Previous base/head: `357e2f187f0b086525ccd9eaed76744567dd9473` / `2bf15cc2248ea2a3531e4df639705c37dfd39639`.
- New base/head: `b52e5d3878242d73ab9ac88d67a559268b66178a` / `36b17771f99fa46a8455e1de092a7d697b5a0b70`.
- Delta reviewed: `git range-diff` of the previous and new base/head ranges reports `=` for the implementation commit. Independent diff of all ten ticket paths between old/new heads is empty; merge-base with `origin/main` equals the new base. The concurrent #163 M5 wizard merge introduces no #173 path overlap. No new implementation review was necessary beyond these checks.
- Historical evidence clarification: original PR CI exercised GitHub's merge with concurrent #163, explaining API CI 442 tests versus the earlier local 429. The workflow head SHA associations in round 1 identify the PR revision; CI uses the normal PR merge checkout. The new base now includes that merge explicitly.

| Item | Previous status | Outcome | Evidence |
|---|---|---|---|
| Implementation/source identity | PASS, no findings | Verified unchanged after rebase | Equal range-diff and empty ten-path source diff; no open finding IDs. |
| Engine hardening/labels AC | Met | Met on new revision | [New integration job](https://github.com/intelli-collective/ChainOps/actions/runs/48291664743/job/148260645635): Docker file 3/3 PASS; 69 files / 547 passed / 1 existing skip overall. |
| Proxy denies build AC | Met | Met on new revision | Same real Docker integration job executes the unchanged denial test successfully. |
| Unit boundary tests | 19/19 PASS | Verified on new revision | [New unit job](https://github.com/intelli-collective/ChainOps/actions/runs/48291664743/job/148260645798): client 11/11 and spec 8/8 PASS. |
| Full CI / E2E | Successful on previous revision | Successful on new revision | Independently queried [CI run](https://github.com/intelli-collective/ChainOps/actions/runs/48291664743) and [E2E run](https://github.com/intelli-collective/ChainOps/actions/runs/48291664664/job/148260433650): both completed successfully with head SHA `36b17771f99fa46a8455e1de092a7d697b5a0b70`. |

- New findings: none. Existing scope limitations and owner decisions from round 1 remain applicable.
- Decision: **PASS** - Identical implementation on updated main, with both acceptance criteria independently verified again by new same-revision CI. Human module owner/lead approval remains required.
