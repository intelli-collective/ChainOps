# Contributing to ChainOps

The Git workflow is [ADR-030](docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md).
AI coding agents also follow [AGENTS.md](AGENTS.md).

If you're new to ChainOps, browse the
[good first issues](https://github.com/intelli-collective/ChainOps/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).
Choose an unassigned issue and tell the team there before you start so a maintainer can assign it.

## Workflow

1. `main` is the only long-lived branch. Never push to it directly.
2. One ticket = one branch = one pull request. Create the branch from the latest `main`, named
   `<issue-no>-<short-slug>`, for example `123-verify-webhook-signatures`.
3. Commit with [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):
   `<type>(<scope>): <description>`, imperative, lower case, no full stop, at most 72 characters,
   with the footer `Refs #<issue>`.
   - Types: `feat fix refactor test docs chore ci build perf style revert`
   - Scopes: `m1 m2 m3 m4 m5 platform contracts web db infra docs deps`
4. `pnpm lint` and `pnpm typecheck` must pass. Do not skip hooks.
5. Open a draft pull request to `main` early. Its body contains `Closes #<issue>` (or `Refs #<issue>` for an approved partial delivery).
6. The module owner approves every pull request that changes their module; the lead approves lead
   paths.
7. Merge with **Rebase and merge** once the pull request is approved and green.

You are the only author of your commits: no AI co-author trailers, "Generated with" lines or
session links.

A ticket is finished when it meets the
[Definition of Done](docs/predev/06-AI-Dev-Kit/Definition-of-Done.md).

## Licence

Contributions are accepted under the Apache License 2.0 (section 5: inbound = outbound). There is
no contributor licence agreement.
