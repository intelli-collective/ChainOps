# Spikes — results and remaining checks

**Purpose:** index SP-01–SP-11 evidence and the tickets that now own outstanding checks. Updated 13 December 2026.

**DECIDED:** the lead's [working plan](redesign-2026-12/ChainOps-Working-Plan.md) (11–12 December 2026), [demo tickets](redesign-2026-12/ChainOps-Demo-Tickets.md) and [post-demo tickets](redesign-2026-12/ChainOps-Post-Demo-Tickets.md) define current ownership, dependencies and delivery order. They replace the old week-1/sprint schedule and proposed time-boxes.

The [Risk List](../05-Security/Risk-List.md) retains the spike questions and acceptance criteria. This register links existing evidence; it reports no new experiments. A closed historical ticket alone does not establish a passing result.

## Recorded evidence

| Spike | Recorded result and limits | Evidence / follow-up |
|---|---|---|
| SP-03 — raw-body webhook verification | Local checks and a real GitHub delivery passed. A confirmed cold Neon start remains **OPEN**. | [Result](Spike-Results/SP-03.md), historical #93. |
| SP-04a — pg-boss on Compose PostgreSQL 18 | PASS with the recorded cron startup/grant caveat; app/migrator roles and graceful shutdown exercised. | [Result](Spike-Results/SP-04a.md), historical #75. |
| SP-05a — offline Hardhat/Slither runner | PASS within the owner-accepted native Linux amd64 scope; Desktop, arm64 and resource limits not established by that result. | [Result](Spike-Results/SP-05a.md); laptop #443, arm64 P-62 (#106), hosted limits P-60 (#74). |
| SP-06 — parallel Drizzle migrations | Original result: **FAIL** because the planned checks accepted a stale migration. CI now contains a dedicated journal-order check; the historical verdict remains FAIL. | [Result](Spike-Results/SP-06.md), [journal check](../../../.github/scripts/migration-journal.mjs), [CI wiring](../../../.github/workflows/ci.yml). |
| SP-07 — transactional pg-boss send | PASS: domain row, audit row and job committed or rolled back together, including the locking probe. | [Result](Spike-Results/SP-07.md), historical #77. |
| SP-08 — laptop reachability | Linux Docker Engine measured; Docker Desktop **OPEN / NOT VERIFIED** (lead, 12 December). | [Result](Spike-Results/SP-08.md); follow-up #443. |
| SP-10 — per-wallet serialization | PASS for per-key FIFO, parallel distinct keys and completed refusals. Failed jobs with retries disabled block the key until cleared. | [Result](Spike-Results/SP-10.md); retain that behavior in F-09 (#213). |

## Outstanding checks

**OPEN:** follow the linked ticket and the corresponding Risk List criteria. Absorbed historical tickets are not additional work items.

| Spike / check | Current ticket and owner | Remaining evidence |
|---|---|---|
| SP-01 — hosted network isolation | [P-61 / #73](https://github.com/intelli-collective/ChainOps/issues/73) · M1 | Build registry access and DNS, no access after disconnect, platform/host/metadata isolation over IPv4/IPv6, and rules surviving reboot. |
| SP-02 — rootless Docker and socket proxy | [P-60 / #74](https://github.com/intelli-collective/ChainOps/issues/74) · M1 | cgroup v2 limits, denied proxy sections, secret isolation, measured disk cap and ChainVault within hosted limits; record host architecture/kernel/shape. |
| SP-04b — Neon idle compute | [P-64 / #137](https://github.com/intelli-collective/ChainOps/issues/137) · M2 | 24-hour idle/suspend measurement, cold-start recovery and standard-profile refusal of a Neon URL. Historical #122 was absorbed here. |
| SP-05b — arm64 runner | [P-62 / #106](https://github.com/intelli-collective/ChainOps/issues/106) · M2, with M1/M4 runner ownership | Native arm64 build, offline Hardhat 2/3, Slither equivalence, read-only-root/cache behavior and timings. Historical #123 was absorbed here. |
| SP-05a / SP-08 — Docker Desktop follow-up | [#443](https://github.com/intelli-collective/ChainOps/issues/443) · M1 | Desktop reachability table, amd64 laptop runner trials and matching SET-03a wording. The lead moved #387's runner check and #108's Desktop check here; #108 does not wait for them. |
| SP-09 — hostile repository containment | [P-10 / #258](https://github.com/intelli-collective/ChainOps/issues/258) · M1 | All socket/network, resource-abuse, process, secret/log and artifact probes in the Risk List. Hosted checks also belong to P-63 (#121). |
| SP-11 — hosted argon2id cost | [P-65 / #152](https://github.com/intelli-collective/ChainOps/issues/152) · M5 | Hosted prebuild, hash timing at 1 CPU and ten sign-ins during a build. Historical #78 was absorbed here. |

Hosted checks require the actual host facts and access named in their tickets. Linux/local results do not establish Desktop or hosted behavior. Neon evidence requires its authorized environment and does not block the Compose demo.

## Recording the next result

- Append environment, commands, measured pass/fail, limitations and evidence to the matching `Spike-Results/SP-xx.md` note, or create the missing note through its current ticket. Unmeasured criteria stay **OPEN / NOT VERIFIED**.
- Keep scratch experiments outside production application/package code. Deliver implementation changes through the owning ticket and module review.
- Security and architecture changes need the owning lead's decision. Hosted isolation failures keep hosted runs disabled. Preserve the existing argon2id parameters (19 MiB, t=2, p=1); parameter, queue or sandbox design changes require the applicable ADR amendment (ADR-015, ADR-017, ADR-019).

The former unnumbered checks belong to implementation: PR-review status handling belongs to CI, and queue provisioning evidence is in [SP-04a](Spike-Results/SP-04a.md). Duplicate spike tickets are unnecessary.
