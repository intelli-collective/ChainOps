# M4 follow-up audit — 2026-12-26

## Scope and provenance

Verified the clean/pushed `234-edit-release-policy` branch at `434c9d39`, its two
commits, implementation `4accabb2`, PR #558, related PR #557 and issues #208/#234/#253.
Fetched main at `eac8c37a`; this is one commit ahead of #558's base `5d4b71d4`.
The additional commit changes M1/M3 RPC/indexing code, not the policy-editor files.
No claim here is a human approval, manual test or feature/gate sign-off.

## Findings

### A234-01 — High: browser E2E is red

CONFIRMED: [run 51949247518](https://github.com/intelli-collective/ChainOps/actions/runs/51949247518)
failed on both attempts at `apps/web/e2e/flow.e2e.ts:101`, waiting for the
`Cleanup passed` button after the first run's Passed header. The other three
browser tests passed. This happens before policy-editor interaction; that location
alone does not prove whether the new change caused it. Do not call #558 merge-ready.

CONFIRMED source-level polling gap: M1's execute handler finalizes the outcome
before running Cleanup, while `runs.ts:isRunTerminal` treats any finished run as
terminal and `use-runs.ts` uses it to stop detail polling. A read-only diagnostic
with status finished / Cleanup running returns terminal=true. This can leave a
stale cleanup snapshot. It is a plausible explanation, not a proven reconstruction
of this CI failure: the run uploaded zero artifacts, so its referenced trace and
error-context files are unavailable for inspection.

PROPOSED M1 follow-up: reproduce the finished-run/unfinished-cleanup state, retain
detail polling until cleanup settles, and verify the flow's asynchronous reload
boundary covers the stage assertions. Preserve the immutable outcome and all
assertions; do not merely lengthen timeouts or weaken the test. Owner: Trishan/M1.
No M1 source, E2E assertion or timeout was changed in this audit.

### A234-02 — Medium: incorrect dependency wording

CONFIRMED and corrected in the handoff/PR: #234 (P-27) owns policy editing; #253
(P-28) explicitly starts after #234 and owns the re-check prompt and pending-run
reevaluation. #253 is not a prerequisite for #234's own acceptance. The broader
C-014 service remains partial until #253, but that must not create a ticket cycle.
Earlier review rounds are preserved; the review follow-up clarifies their scope.
Sources: live issue bodies and the redesign post-demo ticket allocation.

### A234-03 — Low: catalogue inventory drift predates these PRs

CONFIRMED: the mechanical checker finds 39 contract entries but 38 summary rows;
C-039 exists as a detailed entry but not in the index. The summary also reports
21 queues / 45 audit actions while the current mechanical checks find 22 / 46.
PROPOSED: a lead-reviewed index/count correction, without changing any contract
declaration or approved decision. Owner: lead. Normative docs remain unchanged here.

The checker's `local-hardhat` hit is in a documented conflict and `free-form` is
in an options-considered paragraph. These are not confirmed runtime naming defects.

## Git, PRs and issues

- VERIFIED: #558 has two conventional, lower-case commits with `Refs #234`, human
  author identity and no prohibited attribution. Its 21 implementation/generated/test
  files match the pinned handoff; later changes are review documentation only.
- VERIFIED: initial workspace clean, branch pushed, whitespace checks pass; no shared
  contract/table/enum, lockfile, dependency, secret file or migration changed.
- VERIFIED: #557 and #558 are both open drafts, mergeable but behind current main.
  Their linking text uses `Refs`, keeping #208 and #234 open. No PR was merged.
- VERIFIED: neither PR has a submitted human GitHub review. Owner-reported permission
  is recorded as such; it is not a substitute for the code-owner/lead review.
- CORRECTED: added the existing `lead-review` label to both security-sensitive PRs.
- VERIFIED: #208 is still reopened; #234 and #253 remain open. No issue acceptance
  checkbox, decision history or gate was marked complete by this audit.
- VERIFIED: #234's prerequisites #219 and #414 are closed. #184 and the TM5/TM6
  sign-off gates #420/#421 remain open; their acceptance must not be inferred from
  the policy editor's tests or the owner's permission report.

## Verification snapshot

| Check | Observed result |
| --- | --- |
| #557 CI on `45145c16` | All 14 checks PASS, including browser E2E. |
| #558 CI on `434c9d39` | 13 checks PASS in run 51949247538; browser E2E FAIL as above. |
| Independent #558 review | No blocking implementation defect identified; original manual/Figma/non-author acceptance remains unverified. |
| Contract/permission/evidence alignment | Existing C-014/C-015/C-039 used unchanged; PM/toggle permissions and transactional audit/replay paths traced. |
| Stand-in guard | PASS; the unsupported reevaluation branch remains declared. |
| Ticket validator | 228 legacy tickets; 0 errors / 0 warnings. Current scheduling uses the redesign plan. |
| Consistency checker | Enum/table ownership/queue/audit/permission/error-name checks pass; catalogue inventory mismatch and two contextual-name hits remain reported. |

No new application test run is claimed for these documentation/metadata corrections.
The read-only polling diagnostic is not a replacement for the failed browser flow.
Manual/Figma acceptance remains at the end of the work queue, as requested.

## Message for the M1 agent (not sent)

> Investigate PR #558 browser E2E run 51949247518. Both attempts fail at
> apps/web/e2e/flow.e2e.ts:101, expecting Cleanup passed after the first run's
> Passed header. M1 finalizes the run before Cleanup, but detail polling stops
> for any finished run. Reproduce that transient state with a focused polling
> regression, inspect actual cleanup outcome where available, and fix it in an
> M1-owned ticket/PR. Preserve assertions, outcome immutability and timeouts.
> The CI run uploaded no trace artifacts; do not claim its exact root cause
> is established from the polling observation alone. Record the verified fix
> and rerun the complete core flow before declaring the check resolved.
