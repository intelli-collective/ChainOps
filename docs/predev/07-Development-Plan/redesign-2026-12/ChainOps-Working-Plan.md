# ChainOps — working plan: 21 Dec demo, full product 31 Dec

Status: **PROPOSED**, 11 Dec 2026. Builds on the 10 Dec redesign plan. Current repo rules stay in force until the team amends them.

Tickets and test steps: `ChainOps-Tickets.md` (all modules). The same tickets as data: `chainops-tickets.json`.

## 1. How we work

The mentor's request: build testable modules (screen and API together), test one, then move to the next.

1. A **module** here is a user feature (TM0 to TM19), not a code module (M1 to M5).
2. **Build in parallel.** Owners start later tickets early on seed data.
3. **Sign off in order.** TM3 is not signed off before TM2. A broken earlier module comes first. TM14 (hosting and release) is signed off last.
4. A **ticket** is done when its screen calls the real API, tests pass in CI, and a non-author has run its test steps.
5. A **module** is signed off when its gate checklist passes on `main` without seeded shortcuts for anything an earlier module provides. Seeded data is not proof.
6. Review: one ticket, one branch, one PR. Required approvals stay as they are today until ADR-030 is amended.

## 2. Module order and targets

| Module | Sign-off (Dec) | Tickets | Who builds |
|---|---|---|---|
| TM0 Setup | Sat 12 | S-01, S-02, S-03, S-04, S-05, W-01 | Fazreen, Dulmina, Trishan |
| TM1 Account (sign up, sign in, sign out) | Sat 12 | C-02 | Fazreen |
| TM2 Organization and notifications | Sun 13 | C-01 | Fazreen |
| TM3 GitHub connection and project | Mon 14 | C-03, C-04 | Trishan |
| TM4 Pipeline run (checkout, build, test, artifacts) | Wed 16 | C-05, F-01a, F-01b, F-02, F-03a, F-03b | Achintha, Trishan |
| TM5 Security scan and policy | Thu 17 | F-04b, F-04a, F-05 | Kaveesha |
| TM6 Approval | Thu 17 | F-06, F-07, G-01 | Kaveesha, Fazreen |
| TM7 Environments, deployment and registry | Fri 18 | C-06, C-07, F-08, F-09, F-10a, F-10b, F-11, F-18 | Fazreen, Dulmina |
| TM8 Monitoring and alerts | Sat 19 | F-12, F-13, F-14, F-15 | Achintha |
| TM9 Audit and release | Sun 20 | F-16, F-17 | Fazreen, Trishan |
| TM10 Members and account | Wed 23 | P-01, P-02, P-03, P-04, P-05 | Fazreen, Kaveesha |
| TM11 Reliability and recovery | Thu 24 | P-06, P-07, P-08 | Trishan, Dulmina |
| TM12 Pipeline controls and settings | Fri 25 | P-09, P-10 | Achintha |
| TM13 Archive and delete | Sat 26 | P-11, P-12 | Fazreen, Dulmina |
| TM15 Dashboard and release report | Sun 27 | P-17, P-18 | Fazreen, Dulmina |
| TM16 Security and policy extras | Mon 28 | P-19, P-20, P-21 | Kaveesha |
| TM17 Monitoring extras | Tue 29 | P-22, P-23, P-24, P-25, P-26 | Achintha |
| TM18 Deployment extras | Wed 30 | P-27, P-28, P-29 | Dulmina |
| TM19 Settings, search and polish | Wed 30 | P-30, P-31, P-32, P-33, P-34 | Trishan, Kaveesha, Fazreen |
| TM14 Hosting and release | Thu 31 | P-13, P-14, P-15, P-16 | Trishan, Dulmina, Fazreen |

These dates are targets, not a forecast. Day 0 had not started when this was written.

## 3. First work per person

| Person | Now | Next |
|---|---|---|
| Trishan (M1) | S-04, S-05, W-01 | C-03, C-04, F-01a |
| Dulmina (M2) | S-03; C-07 once S-01 and S-02 land | F-08, F-09 |
| Achintha (M3) | C-05 (once S-01 lands) | F-12, F-13 |
| Kaveesha (M4) | F-06 and F-07, or F-04b, on seed data | F-04a once the sandbox is ready; check the /setup design |
| Fazreen (M5) | S-01, then S-02 | C-02, C-01, C-06 |

## 4. Load

| Person | Estimated member-days |
|---|---|
| Trishan | 8.2 |
| Dulmina | 6.1 |
| Achintha | 5.6 |
| Kaveesha | 4.5 |
| Fazreen | 2.8 |

Total 27 member-days of ticket work against 50 nominal (5 people, 10 days). Based on the old ticket sizes where they exist. It leaves out review, testing and gate time (the 10 Dec plan adds about 15% for human testing). Tickets that absorb several issues (F-04a, F-07, F-11, F-12, F-17) will likely need more than one PR: use `Refs` until all acceptance is met.

## 5. Risks

- **Nobody may be able to approve in a real run.** Adding members is after the demo, so the creator is the only project member. If their GitHub push email matches their account, self-approval (off by default) refuses them. G-01 fixes this. Confirm the behaviour in a test early.
- **M1 is the critical path.** TM3, TM4 and the sandbox for TM5 all wait on Trishan, who also reviews. Move S-04 or W-01 to someone else if C-03 is not started by Sunday 13.
- **M4 depends on M1 and M3.** F-04a needs the real sandbox and the run detail screen (C-05).
- **TM4 to TM8 fall in five days.** Re-plan at the Tuesday 15 checkpoint.

## 6. Cut order if late

1. F-18 Sepolia  2. F-16 audit screen  3. F-03b artifacts screen  4. F-14 rule form (seed the rule)  5. the events screen in F-13 (keep indexing)  6. C-02 (blocks the TM1 sign-out check, so cut only if the team agrees)  7. policy as its own screen in F-05.

Never cut: permission and tenancy checks, artifact fingerprint, policy and approval gate, audit writes, idempotency, security review, required CI. Anything cut is named in the demo.

## 7. Decisions needed from the lead

- [ ] Adopt this plan and freeze new old-style tickets.
- [ ] Add G-01 to the demo.
- [ ] Defer the manual run (#176).
- [ ] Name the backup migration reviewer.
- [ ] `/setup` design.
- [ ] After approval: update GitHub issues from the register. The current script only creates issues, so do not run it on these tickets.

## 8. The demo is the first version of the product

- Demo work merges to `main` through normal PRs with CI. No demo branch and no throwaway screens.
- Seed data is for development only. No hard-coded demo values; F-17 removes every temporary stand-in.
- Database changes are new migrations; merged migrations are not rewritten.
- Screens are built to the final Figma page.
- Anything cut for the demo stays open and is finished under P-16 or its own ticket.
- Tag `v0.1.0` on 21 Dec and `v0.2.0` on 31 Dec.

## 9. After the demo

- **22 to 31 Dec (TM10 to TM19):** about 40 member-days of ticket work against 50 nominal. With about 15% for testing that is 46, so there is almost no slack.
- **31 Dec is a target with high risk.** The earlier estimate for everything was about 8 January.
- **Checkpoint Thu 24 Dec:** TM10 and TM11 should be signed off. If not, cut in this order: light theme (P-34), public pages (P-32), monitoring extras (TM17), deployment extras (TM18), dashboard and report (TM15), hosting (P-13 to P-15).
- 28 Dec is an internal checkpoint, no longer a release.
- Anything cut is named in the release notes and stays an open issue.

| Person | Member-days, 22 to 31 Dec |
|---|---|
| Trishan | 6.8 |
| Dulmina | 8.5 |
| Achintha | 8.9 |
| Kaveesha | 6.1 |
| Fazreen | 9.6 |
