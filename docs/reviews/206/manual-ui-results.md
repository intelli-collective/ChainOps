# #206 owner-run manual UI checks

- Date: 2026-12-15.
- Tester: developer / ticket owner (@achinthailusha), reporting browser observations in the working session. This is not non-author acceptance or independent review.
- Branch: `206-create-alert-rules`.
- Tested branch HEAD: `67b879f8d7050c68b2eba24f9f1ffde49a1af7d1`.
- Implementation revision: `3e78cec00dbbbd92fd8371209d0f91f7f8da48a3`.
- Environment: local Docker project `chainops-manual206`, real API and PostgreSQL with demo seed data, browser at `http://localhost:3000`. No fixture-intercepted browser requests were used for these checks.

| Check | Result | Evidence / limit |
| --- | --- | --- |
| Rules list and Create rule navigation | PASS | Tester confirmed the list/button and create form sections are visible. |
| Create disabled without a selected contract/event | PASS | Tester confirmed no selectable contract and the disabled submit button. This does not prove a successful empty-target response. |
| Error presentation and Retry request | PASS | Tester observed “Contracts could not be loaded” and Retry; Retry issued a `targets` request. |
| Recovery after Retry | BLOCKED | The request still returns 500 from the unimplemented production M2 provider, not a recovered connection. |
| Persisted demo rule after refresh | PASS | Tester confirmed the same rule/name and Disabled state after F5. This is seed persistence, not a newly created rule. |
| Rules list at 390px | PASS | Tester reported no clipped controls/text or horizontal scrolling. |
| Create form mobile layout | PASS | Tester reported the form fields/buttons fit when scrolling vertically in the same mobile viewport. |
| Successful create, validation submission, enable and audit | NOT VERIFIED | No contract can be selected with the current production provider. Await #244 and repeat using real Registry evidence. |

## Confirmed integration blocker

`GET /api/v1/projects/019ae000-0000-7000-8000-000000000301/alert-rules/targets` returned `PLATFORM_INTERNAL_ERROR` (500), correlation ID `01a27a30-1f5e-7bad-bfd4-197185d41128`.

The matching API log states: `TEMP-STAND-IN: M2 RegistryReadService.listLatestReleases is not implemented yet`. The stack points to the M2 stand-in and `AlertRulesService.targets`. Retry correctly makes another request; the provider failure persists. Do not report the full create flow or error recovery as passed.

## Setup observations

- Default Docker address pools were exhausted by existing test networks. A local override outside Git assigns three non-overlapping #206 subnets and preserves the base network isolation settings.
- The worktree environment file was confirmed zero bytes using file metadata only. The empty file was preserved outside Git, and the official initialization script generated the missing local configuration without displaying credentials.
- A local launcher outside Git invokes the existing demo seed with the same project/network override and hidden password input.
- Existing project databases were not reset. No credentials or environment-file contents are included here.

## Remaining acceptance

Complete the real Registry create/enable flow after #244, resolve the all-active contract selector limitation recorded in the handoff, and obtain mandatory independent review and non-author acceptance. #230/F-13 remains a final F-14 dependency. These owner-run UI checks do not make PR #477 ready for final acceptance.
