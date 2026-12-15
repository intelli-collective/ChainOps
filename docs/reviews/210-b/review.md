# Claude Review - #210 Build stage in the sandbox (part b: the stage)

## 1. Phase and reviewed revision
- Handoff: docs/reviews/210-b/handoff.md
- Module / developer / tool: M1 / Trishan / Claude Code (claude-sonnet-5-5)
- Review range: 3bf2bc0db8e005bd5f73004f3632895c7f4ad0d8...575b0d0eeaf685db8879212c910e1ac65c51927a (branch 210-build-stage-screen, PR https://github.com/intelli-collective/ChainOps/pull/475, draft)
- Revision check: handoff matches the code. The reviewed SHA exists; the merge base with origin/main equals the stated base; the 18 changed files match the handoff list exactly; the only change after the reviewed SHA is `docs/reviews/210-b/handoff.md`; no AI co-author trailers in the 9 commits (all Conventional). `infra/compose/compose.dev.yaml` is a working-tree change outside the range and was not reviewed.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-15
- Skills applied: code-review + security-deployment-review (surfaces F, G, J, K) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - Every acceptance criterion is Met and the claimed tests re-run green. One Medium security finding remains: the Build network can reach host ports and the LAN, which ADR-015 r7.4 says must always be blocked. It is documented under #73 but not recorded as accepted by an owner.
Blocking items: none (R210-07 needs an owner decision before hosted use).

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R210-07 | Medium | `infra/compose/Runner-Control.md` (Build network section); `infra/docker/network-spec.ts:35-44` | The Build network is a plain bridge with `Internal: false`. ADR-015 r7.4 says run containers are "always blocked" from host addresses, RFC 1918, link-local and the Compose-published ports. The handoff and `Runner-Control.md` admit the gap ("reaches ports published on the host (the local Postgres port) and the LAN"), so repository code running `npm ci` or the compile can connect to host Postgres, LAN hosts or `169.254.169.254`. The ADR puts enforcement in host firewall rules (r7.5, spike), and no such rule ships here. | Owner (Trishan0, M1 + lead) records in #73 or the PR that this is accepted for the local profile only, and that hosted use is blocked until r7.5 exists. Until then, state the limit in the PR body, not only in `Runner-Control.md`. This is a security-design matter (AGENTS.md §8.3), so the developer decides. | CONFIRMED (code and doc agree; behaviour not exercised) | Open - needs owner acceptance |
| R210-08 | Low | `docs/predev/01-Decisions/ADR/ADR-015-run-sandbox.md:69`; `apps/api/src/platform/config/config.schema.ts:108-111` | ADR-015 r6 still says Build, Test and Slither are 10 minutes. Code, `Configuration-List.md` and `.env.example` now cap them at 9 (default 9). The change is owner-approved in chat, but the ADR is the source people will read. An existing `.env` with value `10` now fails config validation at startup. | Add a one-line ADR-015 r6 amendment (like the dated one in r4.1), and a release note that `...MINUTES=10` must become 9 or less. | CONFIRMED | Open |
| R210-09 | Low | `run-docker.client.ts` `attachBuildNetwork` | If the stage is run again on a container that already has the Build network, `none` is not present, so the code goes straight to `connect`, which Docker refuses as already attached. The result is `Stage unavailable`. Runs are not retried once Running (ADR-015 r6.1), so this cannot happen on the normal path. | Treat "already on the Build network" as success, or leave as is and note it. | POSSIBLE (not run) | Open - optional |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| ChainVault builds; broken package.json gives the documented outcome | Met (see limits) | Met (unit and manual real-compiler check not re-run) | `build-stage.service.spec.ts`: install failure gives `Dependency install failed`/compile_failed and no compile step; call order `attach, npm ci, compile, kill, detach, archive, ingest`. |
| Compile error ends Compile failed | Met | Met | Handler int test `[AC-M1.4.F01]`; `build-stage.service.ts` `refusal()` maps `failed` to `compile_failed`; the `finally` block cuts the network. |
| Network disconnected after install | Met | Met | Docker int test `[#210]`: only `lo` after Build; `detachNetworks` reads the container back and throws if any network remains (`run-docker.client.ts` `detachNetworks`). |
| #197 echoed secret masked in stored logs | Met | Met | `[#197]` handler test reads the stored log file. `StageCommandService` registers every env value with `log.addSecret` before output starts. |
| Visible result on the run page | Met by existing screen | Not verified | No web code changed. Figma frames `6290:40863` and `6290:46042` not compared. A non-author must run the "How to test" steps (DoD A19). |

Not counted as requirements (proposals or open questions): ADR-015 r2.5 (isolated Python, open), the 2x artifact download cap (ASSUMPTION), `paths.artifacts` not read (ASSUMPTION), one runner image regardless of the Node setting (ASSUMPTION).

## 7. Security observations
Surfaces checked: F (sandbox/network), G (Docker control), J (artifact extraction), K (log masking).
- Order is right: attach, commands under one stage signal, `kill -KILL -1`, detach and read back, then download. A failed detach throws before any artifact is read. On any error path the `finally` block retries the detach and only logs if that fails; Cleanup then removes the container.
- The network name is validated against reserved names (`none`, `host`, `bridge`, `*_default`, `*runner-control*`) and then the network's own driver and label are checked before connecting. Request bodies are fixed in `network-spec.ts` and the container id must be 64 hex characters. No user field reaches them (R9 holds). `inspectOwned` confirms the container belongs to this run and install before each call.
- `getArchive`: the path is allow-listed by regex and `..` is refused. Redirects are refused (`redirect: "error"`). The read stops at the byte cap and cancels the body. Symlink entries are refused by the tar reader (int test).
- The socket proxy already allowed `NETWORKS`, `POST` and `CONTAINERS`; the Compose diff only passes the new variable. The worker can now create and connect networks through the proxy: acceptable for the sole control-plane holder, with the label check as the guard.
- Gap: R210-07. No secrets in the diff or fixtures (the #197 value is test-only). No contract, shared table, enum, audit action or error code changed; `PLATFORM_VALIDATION_FAILED` is an existing code.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm exec vitest run m1-pipeline` (apps/api, Docker available) | PASS (part of 1191 passed, 1 flaky `database.int.spec`) | PASS: 54 files, 400 passed, 1 skipped (pre-existing `canSymlink` skip, not in this diff) |
| `pnpm lint`, `pnpm typecheck` | PASS | not re-run |
| Manual: real runner image, `npm ci` then `hardhat compile` on ChainVault | PASS | not re-run (UNVERIFIED) |
| `m4-governance`, `platform` suites | PASS | not re-run |

- Coverage and quality: acceptance criteria each have a named test, including negatives (failed install, compile error, timeout, cache rejection, detach failure, no artifacts, oversize, unusable archive, symlink, bad path). No `.only` or new `.skip`. The Docker tests use a pass-through fixture image, so the real compiler is covered only by the manual check.
- Missing tests: the already-attached case (R210-09); the `finally` detach when a command throws; a config test that `10` is rejected (only the default 9 and the cap are asserted at `load-config.spec.ts:43-47`; confirm the rejection case exists).

## 9. Unverified items
- Figma frames `6290:40863` and `6290:46042` against the run page. Verify with Figma access.
- The manual ChainVault build (255,641 bytes of artifacts). Verify by re-running `npm ci` and `hardhat compile` in the runner image.
- The claim that the socket proxy ends a silent exec at 10 minutes (basis of the 9-minute cap, R210-03). Verify with a 10-minute silent exec through the proxy.
- Non-author run of the ticket's "How to test" steps (DoD A19), and a run from a real GitHub push.
- Size is about 1,000 changed lines against a ~600 guide. The developer disclosed this; I did not find a reason to split.
