# ChainOps — working plan: module sign-off to the 21 Dec demo

Status: **DECIDED** (lead, 11 Dec 2026). Builds on the 10 Dec redesign plan. The repo rules were amended to match on 12 Dec (W-01, #413).

Tickets and test steps: `ChainOps-Demo-Tickets.md`.

## 1. How we work

The mentor's request: build testable modules (screen and API together), test one, then move to the next.

1. A **module** here is a user feature (TM0 to TM9), not a code module (M1 to M5).
2. **Build in parallel.** Owners start later tickets early on seed data.
3. **Sign off in order.** TM3 is not signed off before TM2. A broken earlier module comes first.
4. A **ticket** is done when its screen calls the real API, tests pass in CI, and a non-author has run its test steps.
5. A **module** is signed off when its gate checklist passes on `main` without seeded shortcuts for anything an earlier module provides. Seeded data is not proof.
6. Review: one ticket, one branch, one PR. Approvals follow ADR-030 rule 5; rule 5.6 adds the non-author test run (W-01, merged 12 Dec).
7. **Seed data:** S-02 gives the base (org, role users, a project without GitHub). Each later ticket adds the seed data its own test steps need.
8. **Design source:** only Figma page `6290:39578` ("Complete UI Refine – Part II – 11-25 Finalized"). Write frame IDs in full.

## 2. Module order and targets

| Module | Sign-off (Dec) | Tickets | Who builds |
|---|---|---|---|
| TM0 Setup | Sat 12 | S-01, S-02, S-03, S-04, S-05, W-01 | Fazreen, Dulmina, Trishan |
| TM1 Account (sign up, sign in, sign out) | Sat 12 | C-02 | Fazreen |
| TM2 Organization and notifications | Sun 13 | C-01 | Fazreen |
| TM3 GitHub connection and project | Mon 14 | C-03, C-04 | Trishan |
| TM4 Pipeline run (checkout, build, test, artifacts) | Wed 16 | C-05, F-01a, F-01b, F-02, F-03a, F-03b | Trishan, Achintha, Fazreen |
| TM5 Security scan and policy | Thu 17 | F-04b, F-04a, F-05 | Kaveesha |
| TM6 Approval | Thu 17 | F-06, F-07, G-01 | Kaveesha, Fazreen |
| TM7 Environments, deployment and registry | Fri 18 | C-06, C-07, F-08, F-09, F-10a, F-10b, F-11, F-18 | Fazreen, Dulmina |
| TM8 Monitoring and alerts | Sat 19 | F-12, F-13, F-14, F-15 | Achintha |
| TM9 Audit and release | Sun 20 | F-16, F-17 | Fazreen, Trishan |

These dates are targets, not a forecast.

## 3. First work per person

Rebalanced 11 Dec: M1 was the critical path. F-02 moved to Achintha (he holds the #174 branch it absorbs), F-03a/F-03b to Fazreen, S-04 to Dulmina (Trishan changes the ruleset; it needs admin).

| Person | Now | Next |
|---|---|---|
| Trishan (M1) | S-05; ruleset change for S-04 (W-01 is done) | C-03, C-04, F-01a, F-01b |
| Dulmina (M2) | S-03, S-04; C-07 once S-01 and S-02 land | F-08, F-09, F-10a, F-10b, F-11 |
| Achintha (M3) | C-05 once S-01 lands; F-12 or F-14 once S-02 lands (#392, #398 and #399 are merged) | F-02 once F-01b lands (from the #174 branch), F-13, F-15 |
| Kaveesha (M4) | F-06 and F-07, or F-04b, on seed data once S-02 lands | F-04a once the sandbox is ready; check the /setup design |
| Fazreen (M5) | S-01, then S-02 | C-02, C-01, C-06, F-03a, F-03b, G-01, F-16 |

## 4. Load

| Person | Estimated member-days |
|---|---|
| Dulmina | 7.3 |
| Achintha | 6.6 |
| Kaveesha | 4.9 |
| Trishan | 4.7 |
| Fazreen | 3.8 |

Total 27.3 member-days of ticket work against 50 nominal (5 people, 10 days). Method: old sizes of the issues each ticket absorbs (S 0.2, M 0.4, L 0.8 day, ÷ 0.85), the ticket's own size otherwise. Leaves out review, testing and gate time (add about 15 %); Trishan also carries lead reviews. Tickets that absorb several issues (F-04a, F-07, F-11, F-12, F-17) will likely need more than one PR: use `Refs` until all acceptance is met.

## 5. Risks

- **Nobody may be able to approve in a real run.** Adding members is after the demo, so the creator is the only project member. If their GitHub push email matches their account, self-approval (off by default) refuses them. G-01 fixes this. Confirm the behaviour in a test early.
- **M1 is still the critical path.** TM3, the start of TM4 and the sandbox for TM5 wait on Trishan, who also reviews. If C-03 is not started by Sunday 13, move one of Trishan's tickets to someone else.
- **M4 depends on M1 and M3.** F-04a needs the real sandbox and the run detail screen (C-05).
- **TM4 to TM8 fall in five days.** Re-plan at the Tuesday 15 checkpoint.

## 6. Cut order if late

1. F-18 Sepolia  2. F-16 audit screen  3. F-03b artifacts screen  4. F-14 rule form (seed the rule)  5. the events screen in F-13 (keep indexing)  6. C-02 (blocks the TM1 sign-out check, so cut only if the team agrees)  7. policy as its own screen in F-05.

Never cut: permission and tenancy checks, artifact fingerprint, policy and approval gate, audit writes, idempotency, security review, required CI. Anything cut is named in the demo.

## 7. Decisions needed from the lead

- [x] Adopt this plan and freeze new old-style tickets (11 Dec).
- [x] Add G-01 to the demo (11 Dec).
- [x] Defer the manual run (#176) (11 Dec).
- [x] Backup migration reviewer: Dulmina (12 Dec).
- [x] `/setup` design: no new Figma frame. Build it in C-03 from the existing UI components; Kaveesha checks it (12 Dec).
- [x] Update the GitHub issues from the register (12 Dec; every open demo ticket has an assignee). Do not run `create-github-issues.mjs`: it works from the old 4 Dec plan.
