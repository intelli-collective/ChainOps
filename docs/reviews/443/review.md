# Claude Review - #443 measure docker desktop reachability and runner result

## 1. Phase and reviewed revision
- Handoff: none (docs spike, no handoff written). Acceptance taken from the ticket body of #443.
- Module / developer / tool: M1 (spike) / Dulmina03 / Claude Code (same session wrote the change and this review; not an independent author)
- Review range: e2020145...5f6affdf (branch `443-docker-desktop-sp08-result`, PR none, not pushed)
- Revision check: base matches `git merge-base main 5f6affdf`; two docs files changed; no AI trailers.
- Reviewer: Claude (Sonnet 5.5), 2026-12-15
- Skills applied: code-review, documentation-consistency (SP-08, SET-03a, ADR-015 rule 7)

## 2. Overall decision
**FAIL** - the ticket's SP-05a acceptance line is not met (runner check not run) and the SP-08 result covers Docker Desktop for Linux, not the Windows or macOS product the ticket and SET-03a describe.
Blocking items: R443-01, R443-02

## 3. Critical findings
None.

## 4. High findings
### R443-01 SP-05a laptop section missing
- File: `docs/predev/07-Development-Plan/Spike-Results/SP-05a.md` (unchanged)
- Evidence: the ticket requires "`SP-05a.md` has a laptop section with pass/fail, timings and differences". The file has none. The trials were not run: the host has 1.1 GiB free on `/` (100% used), the image build needs about 5 GiB (spike-94 README), and `run.py` stops below 1 GiB free.
- Impact: one of three acceptance lines is open; the ticket cannot close.
- Recommended fix: free about 6 GiB, then run `spike-94/run.py` trials from branch `94-offline-runner-experiments` on a worktree and add the laptop section. Until then use `Refs #443`, not `Closes`, and get the lead's OK for partial delivery (ADR-030 r4.1).
- Status: CONFIRMED - Open

### R443-02 Measured platform is not the one the ticket and SET-03a name
- File: `docs/predev/07-Development-Plan/Spike-Results/SP-08.md:15-19`
- Evidence: `docker version` shows Docker Desktop 4.90.0 on Linux (`desktop-linux`). The ticket and SET-03a speak of Docker Desktop on Windows and macOS. The doc labels the column "for Linux" and keeps Windows and macOS NOT VERIFIED.
- Impact: the "Docker Desktop column is filled in" criterion is only met for one variant. Results may not carry to the VM layers on Windows or macOS (the container-address result in particular).
- Recommended fix: the lead (Trishan0) accepts Linux Docker Desktop as the #443 measurement, or a teammate repeats the probe on Windows or macOS.
- Status: CONFIRMED - Open (needs the lead's decision)

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R443-03 | Medium | `SP-08.md` (What this means) | A Build container reached Compose Postgres by container address (`172.22.0.2:5432`); Linux Engine timed out. Cause unknown. It may be Docker Desktop skipping bridge-to-bridge isolation, or Postgres being on a second network (`chainops_demo-seed`). The api (`:3001`) answered with a refusal, so the route exists. Hardhat, worker and proxy timed out. | Lead decides (security design). Run a follow-up probe: same target from a bridge with Postgres removed from `demo-seed`, and a TCP check against a plain test container. | POSSIBLE for cause, CONFIRMED for the observation | Open |
| R443-04 | Low | `SP-08.md` (What this means) | Cites "ADR-015 rule 7 (Build has no route to platform services)". The rule is 7.4 (always blocked: api, web, worker, postgres, hardhat-node), and 7.5 says it is enforced only on the VPS. "is not met" is stronger than the evidence for a laptop. | Reword to "rule 7.4 is not enforced on a laptop (7.5, SET-03a accepted by the owner), and this is a new reachable target". | CONFIRMED | Fixed in the next commit, to re-verify |
| R443-05 | Low | #443 | The ticket step "paste the output here" is not done. Output is in `/tmp/claude-1000/s/018578721356/scratchpad/sp08-output.txt` (LAN address already replaced). | Post it as a comment on #443 after the developer agrees. | CONFIRMED | Open |

## 6. Requirements compliance
| AC | Handoff status | Review result | Evidence |
|---|---|---|---|
| Docker Desktop column of SP-08 filled in | none | Met for Docker Desktop for Linux; Not verified for Windows/macOS | Every row checked line by line against the probe output: gateway/LAN refusals, `host.docker.internal` reachable for 5432, 3001, 3000 and the control port, 8545 and 2375 refused, no DNS for Compose names, post-disconnect all blocked, metadata timeout. All match. |
| SP-05a laptop section | none | Not met | R443-01 |
| SET-03a matches what was measured | none | Met | `host.docker.internal` claim confirmed; container-address result added; Windows/macOS marked not measured. |
| Lead decides on dev ports if more is reachable | none | Pending | R443-03 |

Not counted as requirements: the cause of the Postgres container-address result (open question).

## 7. Security observations
No security code touched. The probe was read before running: one temporary network and container through the run socket proxy, TCP connects only, no data sent, both removed afterwards (checked: no `sp08` containers or networks left). R443-03 is a security-relevant finding about Build isolation on laptops; it changes no decision and is routed to the lead (AGENTS.md section 8.3).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `node ../chainops-sp08/spike-108/run.mjs` | none | Run once by the author; reviewer compared the doc with the saved output, did not re-run |
| pre-commit prettier + `turbo typecheck` | none | PASS (hook output) |
- Coverage and quality: a one-run measurement, no repeat. Results such as the Postgres timeout-versus-reachable difference should be repeated once.
- Missing tests: none for a docs change. `api container ip` refusal was not distinguished from "api not listening" (the api was unhealthy).

## 9. Unverified items
- Docker Desktop for Windows and macOS (needs a laptop with either).
- Cause of the Postgres container-address result (needs the follow-up probe in R443-03).
- Whether the api refusal means a route exists (needs a healthy api or a plain test container).
- SP-05a trials on Docker Desktop (needs disk space).
- DoD A19: a non-author has not run the steps.

---

## Review round 2 - 2026-12-15
- Previous reviewed SHA: 5f6affdf; delta: `5f6affdf..HEAD` of this branch (adds the SP-05a laptop section, the SP-08 wording fix and this note). Not an independent review: the same session wrote the change and this round.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R443-01 | Open | Fixed, not independently verified | SP-05a section 15 added from 11 trials run on 15 Dec (image rebuilt, `dd-` prefix). Reviewer read each trial record: pass/fail matches section 7 of the Linux record; both Slither comparisons reported `equivalent: true` (8 and 6 findings). Timings are one run each. |
| R443-02 | Open | Not fixed | Still Docker Desktop for Linux. Needs the lead's decision or a Windows or macOS run. |
| R443-03 | Open | Not fixed | Needs the follow-up probe and the lead. |
| R443-04 | Open | Fixed and verified | `SP-08.md` now cites rule 7.4 and 7.5. |
| R443-05 | Open | Fixed and verified | Output posted on #443. |
- New findings: none. Note: the harness sets no CPU, memory or PID limits, so those stay NOT VERIFIED (unchanged from the Linux record).
- Decision: **PASS WITH WARNINGS if the lead accepts Docker Desktop for Linux as the #443 scope (R443-02); otherwise FAIL.** Every ticket criterion now has a result. R443-03 stays open for the lead. Needs a non-author run of the steps (DoD A19).
