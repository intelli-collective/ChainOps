# ChainOps — working plan: the full product, one visible ticket at a time

Status: **DECIDED** (lead, 11 Dec 2026; extended to the full product 12 Dec 2026). Repo rules match it (W-01, #413).

One plan, two checkpoints: the demo `v0.1.0` on Mon 21 Dec (TM0 to TM9) and the full product `v0.2.0` on Thu 31 Dec (TM10 to TM19). The demo is not extra work: it is the first half of the product.

| Part | Modules | Tickets and test steps | Data |
|---|---|---|---|
| 1 | TM0 to TM9 | `ChainOps-Demo-Tickets.md` (36 tickets) | `chainops-demo-tickets.json` |
| 2 | TM10 to TM19 | `ChainOps-Post-Demo-Tickets.md` (66 tickets) | `chainops-post-demo-tickets.json` |

## 1. How we work

The mentor's request: build testable modules (screen and API together), test one, then move to the next.

**The main rule: every ticket ends in something a person can see and test.** A product ticket delivers the screen, the API and the data it needs in one go. There are no backend-only or screen-only tickets. Each ticket names its **visible result** and gives steps that someone else can follow.

The only exception is an **enabler**: work with no product screen, such as CI, the server or a release. It still has a check a person can run. These are all of them: S-01 to S-05, W-01, F-17, P-60 to P-64 and P-66, plus #457 (the real C-013 provider extracted from #209 and F-08, delivered with `Refs #457`; lead verbal approval recorded on #457 on 15 Dec 2026; the issue stays open until #209, F-10a and the signer re-check are accepted). Adding another one needs the lead's approval.

1. A **module** here is a user feature (TM0 to TM19), not a code module (M1 to M5).
2. **Build in parallel.** Owners start later tickets early on seed data.
3. **Sign off in order.** TM3 is not signed off before TM2. A broken earlier module comes first.
4. A **ticket** is done when its screen calls the real API, tests pass in CI, and a non-author has run its test steps.
5. A **module** is signed off when its gate checklist passes on `main` without seeded shortcuts for anything an earlier module provides. Seeded data is not proof.
6. Review: one ticket, one branch, one PR. Approvals follow ADR-030 rule 5; rule 5.6 adds the non-author test run (W-01, merged 12 Dec).
7. **Seed data:** S-02 gives the base (org, role users, a project without GitHub). Each later ticket adds the seed data its own test steps need.
8. **Design source:** only Figma page `6290:39578` ("Complete UI Refine – Part II – 11-25 Finalized"). Write frame IDs in full. If a screen or state has no frame, use the existing UI components and Kaveesha checks it before merge.
9. **Demo tickets first.** If none of your demo tickets can start, help test or review one. If there is none, take your next unblocked ticket from part 2.
10. **Keep PRs small.** Aim for under 600 changed lines. If a ticket needs more, split it by what the user can do, never into backend and screen.

## 2. Module order and targets

**Part 1: the demo, `v0.1.0`**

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

**Part 2: the full product, `v0.2.0`**

| Module | Sign-off (Dec) | Tickets | Who builds |
|---|---|---|---|
| TM10 Members and account | Wed 23 | P-01 to P-08 | Fazreen, Kaveesha |
| TM11 Reliability and recovery | Thu 24 | P-09 to P-15 | Trishan, Dulmina |
| TM12 Pipeline controls and settings | Sat 26 | P-16 to P-22 | Kaveesha, Achintha, Trishan |
| TM13 Security and policy extras | Sun 27 | P-23 to P-29 | Kaveesha |
| TM14 Monitoring extras | Sun 27 | P-30 to P-39 | Achintha |
| TM15 Deployment extras | Mon 28 | P-40 to P-45 | Dulmina |
| TM16 Archive and delete | Tue 29 | P-46 to P-49 | Fazreen, Achintha, Dulmina |
| TM17 Dashboard and release report | Tue 29 | P-50 to P-52 | Fazreen, Kaveesha, Dulmina |
| TM18 Settings, search and public pages | Wed 30 | P-53 to P-59 | Trishan, Kaveesha, Fazreen |
| TM19 Hosting and release | Thu 31 | P-60 to P-66 | Trishan, Dulmina, Fazreen |

These dates are targets, not a forecast. Re-plan part 2 at the demo retro on Mon 21 Dec.

The order follows what each module needs. Archive (TM16) comes after run cancel (TM12) and watcher pause (TM14), because it uses both.

## 3. First work per person

Rebalanced 11 Dec: M1 was the critical path. F-02 moved to Achintha (he holds the #174 branch it absorbs), F-03a/F-03b to Fazreen, S-04 to Dulmina (Trishan changes the ruleset; it needs admin).

| Person | Now | Next |
|---|---|---|
| Trishan (M1) | S-05; ruleset change for S-04 (W-01 is done) | C-03, C-04, F-01a, F-01b |
| Dulmina (M2) | S-03, S-04; C-07 once S-01 and S-02 land | F-08, F-09, F-10a, F-10b, F-11 |
| Achintha (M3) | C-05 once S-01 lands; F-12 or F-14 once S-02 lands (#392, #398 and #399 are merged) | F-02 once F-01b lands (from the #174 branch), F-13, F-15 |
| Kaveesha (M4) | F-06 and F-07, or F-04b, on seed data once S-02 lands | F-04a once the sandbox is ready; check the /setup design |
| Fazreen (M5) | S-01, then S-02 | C-02, C-01, C-06, F-03a, F-03b, G-01, F-16 |

First tickets in part 2, when part 1 gives you nothing to do:

| Person | First part 2 tickets |
|---|---|
| Trishan | P-14, P-09, then P-60 |
| Dulmina | P-40, P-44, P-11 |
| Achintha | P-30, P-33, P-19 |
| Kaveesha | P-23, P-27, P-16 |
| Fazreen | P-01, P-04, P-06 |

## 4. Load

| Person | Estimated member-days |
|---|---|
| Dulmina | 7.3 |
| Achintha | 6.6 |
| Kaveesha | 4.9 |
| Trishan | 4.7 |
| Fazreen | 3.8 |

Total 27.3 member-days of ticket work against 50 nominal (5 people, 10 days). Method: old sizes of the issues each ticket absorbs (S 0.2, M 0.4, L 0.8 day, ÷ 0.85), the ticket's own size otherwise. Leaves out review, testing and gate time (add about 15 %); Trishan also carries lead reviews. Tickets that absorb several issues (F-04a, F-07, F-11, F-12, F-17) will likely need more than one PR: use `Refs` until all acceptance is met.

**Part 2** (same method, 22 to 31 Dec):

| Person | Must | Should | Could | Total |
|---|---|---|---|---|
| Trishan | 5.9 | 0.7 | 0.5 | 7.1 |
| Dulmina | 4.2 | 3.8 | 0.5 | 8.5 |
| Achintha | 4.7 | 2.1 | 1.9 | 8.7 |
| Kaveesha | 4.0 | 3.1 | 0.9 | 8.0 (plus 0.2 blocked: P-59) |
| Fazreen | 7.1 | 0.9 | 0.0 | 8.0 |
| **Total** | **25.9** | **10.6** | **3.8** | **40.3** |

Total 40.3 member-days against 50 nominal, or about 46 with review and testing added. It fits because all ten days are worked (24 and 25 Dec included), but only if the demo leaves nothing behind. The must tickets alone are about 30 with review, which fits even with 24 and 25 Dec off.

Cross-module reviews in part 2: seven M1 tickets are built by others (P-16 to P-20, P-40, P-41), so Trishan reviews them. Eight M5 tickets are built by others (P-47 to P-49, P-52 to P-56), so Fazreen reviews them. P-08 needs both M4 and M5 approval.

## 5. Risks

- **Nobody may be able to approve in a real run.** Adding members is after the demo, so the creator is the only project member. If their GitHub push email matches their account, self-approval (off by default) refuses them. G-01 fixes this. Confirm the behaviour in a test early.
- **M1 is still the critical path.** TM3, the start of TM4 and the sandbox for TM5 wait on Trishan, who also reviews. If C-03 is not started by Sunday 13, move one of Trishan's tickets to someone else.
- **M4 depends on M1 and M3.** F-04a needs the real sandbox and the run detail screen (C-05).
- **TM4 to TM8 fall in five days.** Re-plan at the Tuesday 15 checkpoint.
- **Part 2 has little slack.** Cut by priority (§6), not by squeezing tests.
- **The server is late in the plan.** P-60 can start once S-05 is done; start it early if Trishan has a free day, because server problems are hard to predict.
- **Fazreen has the most must work in part 2** (7.1 days). If P-04 is not accepted by Wed 23 Dec, move P-07 to someone else.

## 6. Cut order if late

**Part 1 (demo)**

1. F-18 Sepolia  2. F-16 audit screen  3. F-03b artifact summary and project list (the Artifacts tab in F-03a stays)  4. F-14 rule form (seed the rule)  5. the events screen in F-13 (keep indexing)  6. C-02 (blocks the TM1 sign-out check, so cut only if the team agrees)  7. policy as its own screen in F-05.

**Part 2 (full product):** every ticket has a priority. Cut **could** first, then **should**. **Must** tickets are the `v0.2.0` promise. A sign-off line marked Optional is skipped when its ticket was cut, so a cut never blocks the next module. P-59 (light theme) is **blocked** until Figma has an approved light mode, and is not part of `v0.2.0` before that.

Never cut: permission and tenancy checks, artifact fingerprint, policy and approval gate, audit writes, idempotency, security review, required CI. Anything cut is hidden from the menus and named in the demo or the release notes.

## 7. Decisions needed from the lead

- [x] Adopt this plan and freeze new old-style tickets (11 Dec).
- [x] Add G-01 to the demo (11 Dec).
- [x] Defer the manual run (#176) (11 Dec).
- [x] Backup migration reviewer: Dulmina (12 Dec).
- [x] `/setup` design: no new Figma frame. Build it in C-03 from the existing UI components; Kaveesha checks it (12 Dec).
- [x] Update the GitHub issues from the register (12 Dec; every open demo ticket has an assignee). Do not run `create-github-issues.mjs`: it works from the old 4 Dec plan.
- [x] Extend the plan to the full product, with a visible result in every ticket (12 Dec).
- [x] 24 and 25 Dec are working days (12 Dec).
- [ ] Choose the hosted address. Deferred by the lead (12 Dec); needed only by P-63.
