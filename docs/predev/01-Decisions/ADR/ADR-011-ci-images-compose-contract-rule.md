# ADR-011 — CI, branch protection, images, Compose, contract-change rule

Status: Accepted (owner, 2026-12-03, Gate 1) — routine items accepted with the recommendation [Gate1 routine, IMP-X-050…053]; contract-change rule [Gate1 OQ-40, IMP-C-044]. **Amended by ADR-030 (owner, 2026-12-04): Git workflow, rules 1, 3, 4, 5, 7, 9, 12.** F-5 answered (`intelli-collective/ChainOps`, public); F-1 answered (aarch64). Both are designed around: placeholders `<GITHUB_OWNER>`, `<REPO_NAME>`; images are built for both architectures.

Terms used here:
- **CI** (continuous integration): GitHub Actions jobs that run on every pull request (PR).
- **Required check**: a CI job that must pass before GitHub allows a merge (branch protection).
- **CODEOWNERS**: a GitHub file that names who must review changes to given paths.
- **Multi-arch image**: one image tag that contains builds for `linux/amd64` and `linux/arm64`; Docker picks the right one.
- **GHCR**: GitHub Container Registry (`ghcr.io`), where images are published.
- **Compose overlay**: a second Compose file that changes the base file for one use (dev or hosted).

## Context
- **Git workflow: ADR-030** (owner, 4 Dec 2026) replaces the 2 Dec team decision: `main` only (no `dev`), one ticket branch from `main`, Conventional Commits on every commit, rebase and merge, module owner reviews every PR of their module, no AI co-authors.
- Gate 1: CODEOWNERS routes reviews + a required CI check that both named owners approved contract changes [OQ-40]; Drizzle 0.45 single migration journal → "one migration PR merged at a time; rebase and regenerate before merge" and `drizzle-kit check` in CI [OQ-03]; runner images per Node major 22/24/26, amd64 + arm64 [OQ-14]; hosted DB = Compose `postgres` on the VPS [OQ-04]; separate rootless Docker daemon for runs behind a socket proxy [OQ-11, ADR-015].
- GitHub fact: "When reviews from code owners are required, an approval from any of the owners is sufficient" — so CODEOWNERS alone cannot enforce "both owners".
- SYS-003, NFR-011 (same images local and hosted), FR-M1-005 (smee/ngrok locally), FR-M1-032 (runner preinstalled tools).

## Decision

### CI (IMP-X-050)
1. Workflow `ci.yml` on every PR to `main`: `install` (pnpm, frozen lockfile, cached) then in parallel:
   `lint`, `typecheck`, `test-unit`, `test-integration` (Testcontainers, PostgreSQL 18), `migrations-check` (apply all migrations to an empty PostgreSQL 18, then `drizzle-kit check`), `openapi-drift` (ADR-007), `pr-title` (title format; types and scopes exactly as ADR-030 rule 2.1), `pr-body` (body contains `Closes #<n>`) — both as in ADR-001 rule 11, `commitlint` and `commit-hygiene` (ADR-030 rules 2–3), `build` (build all apps and the images without pushing, amd64 only for speed).
2. (Removed 2026-12-04, ADR-030 rule 5.5: no `owners.yml`.)
3. Workflow `e2e.yml`: Playwright against the Compose stack; on every PR into `main` and nightly on `main`; required once S-04 (#297) lands (ADR-030 rule 7.3, amended 12 Dec 2026).
4. Workflow `images.yml` on push to `main` and on `v*` tags: build and push multi-arch images (rules 10–12).
5. **Required checks** on `main`: `lint`, `typecheck`, `test-unit`, `test-integration`, `migrations-check`, `openapi-drift`, `commitlint`, `commit-hygiene`, `pr-title`, `pr-body`, `build`; plus smoke `e2e` once S-04 (#297) lands (ADR-030 rule 7.5).
6. CI never runs on a self-hosted runner on the VPS (PR code would run next to production). Workflows that read PR data use `pull_request` / `pull_request_review` events with `permissions: contents: read, pull-requests: read`; no workflow checks out PR code under `pull_request_target`.

### Branch protection (IMP-X-051)
7. `main` (ruleset, no bypass): require a PR; 1 approval; require review from Code Owners; dismiss stale approvals when new commits are pushed; require conversation resolution; required checks of rule 5; require the branch to be up to date before merging (this also enforces the Drizzle "one migration PR at a time" rule, ADR-004); **rebase and merge only**, require linear history; no force pushes; no deletion. The PR author merges once approved and green (ADR-030 rule 6). Repository setting: "Automatically delete head branches" on.

### Contract-change rule (IMP-C-044)
8. `packages/contracts/src/<provider-module>/<contract>.ts`; each file begins with a header comment:
   `// @provider m2` and `// @consumers m1, m3`. `.github/module-owners.yml` maps `m1`…`m5` to GitHub usernames (placeholders `<GITHUB_USER_M1>` … `<GITHUB_USER_M5>` until the repository exists). `CODEOWNERS` routes `packages/contracts/src/<mX>/**` to the provider's owner (ADR-001 rule 12); consumer owners are added as reviewers by the PR template rule.
9. (amended 2026-12-04: replaced by ADR-030 rule 5 — lead Code Owner review on `/packages/contracts/`; provider + consumer owners tagged as a habit) ~~The required check `module-owner-approved` (it also enforces ADR-030 rule 5.2) runs on `pull_request` and `pull_request_review`. For each changed file under `packages/contracts/`, it reads the header and passes only if **every** named module owner has an `APPROVED` review on the current head commit. The PR author counts as approval for their own module. Files without a valid header fail the check. If no contract file changed, the check passes immediately. Additive changes need these approvals; a breaking change also needs a new function name or one sprint of deprecation.~~
   - Spike item: confirm that a check triggered by `pull_request_review` updates the required status on the head commit.
- CODEOWNERS for other paths (`apps/api/src/modules/mX/**` → module owner; `apps/api/src/platform/**` and migrations → team lead + touching module owner) is defined with the repository layout (IMP-X-007, accepted in ADR-001); this ADR adds only the CI enforcement for contracts.
- ASSUMPTION: the repository is public (F-5). CODEOWNERS works on public repositories on GitHub Free; for a private repository it needs a paid plan. If private: rule 9 alone still enforces "both owners"; review routing becomes manual.

### Images and architectures (IMP-X-052)
10. Images (names fixed, independent of the repository name): `ghcr.io/<GITHUB_OWNER>/chainops-app` (one image for `api`, `worker` and `migrate`; different commands), `ghcr.io/<GITHUB_OWNER>/chainops-web`, `ghcr.io/<GITHUB_OWNER>/chainops-runner` (tags `-node22`, `-node24`, `-node26`, ADR-015).
11. Every image is built for `linux/amd64` **and** `linux/arm64` with Docker Buildx. arm64 is built natively on GitHub's hosted arm64 runners (no QEMU emulation), then the two builds are joined into one manifest. Reason: F-1 (`uname -m` of the VPS) is unknown; an Ampere A1 VPS is arm64.
12. Tags: `main-<shortsha>` and `main` on `main`; a release tag `vX.Y.Z` from a `v*` git tag (`v0.1.0` = core flow, ADR-030 rule 7.6). The hosted Compose file pins images **by digest**.
13. If F-2 shows the 1 GB AMD micro shape, the hosted plan is re-planned (it cannot run the stack).

### Compose files (IMP-X-053)
14. `infra/compose/compose.yaml` (base): `web`, `api`, `worker`, `postgres` (`postgres:18-alpine`), `hardhat-node`, one-shot `migrate`. Only these talk on the internal Compose network.
15. `infra/compose/compose.dev.yaml`: source bind mounts and hot reload; ports bound to `127.0.0.1` only (web 3000, api 3001, postgres 5432); profile `tunnel` adds the smee client (or the ngrok agent).
16. `infra/compose/compose.hosted.yaml`: images by digest; `caddy` (the only service publishing ports 80/443); `restart: unless-stopped`; no source mounts; the run-daemon socket proxy and rootless-daemon wiring from ADR-015; no published ports for `postgres`, `worker`, `hardhat-node`.
17. `hardhat-node` is reachable only inside the Compose network at `http://hardhat-node:8545` (Confirmed invariant); port 8545 is never published on a public interface.
18. `stop_grace_period: 45s` for `api` and `worker` (ADR-008).

Accepts: IMP-X-050, IMP-X-051, IMP-X-052, IMP-X-053, IMP-C-044

## Options considered
- Minimal CI (lint + test): agents get vague feedback; migrations and contract drift slip through.
- Self-hosted runner on the VPS: exposes the hosted instance to PR code.
- CODEOWNERS alone: any one owner's approval is enough (GitHub docs), so "both owners" is not enforced.
- Team rule only (PR template checkbox): depends on discipline.
- Wait for `uname -m` and build one architecture: blocks; amd64 only fails on Ampere.
- One Compose file with switches: dev settings leak into hosting.

## Consequences
- Positive: specific, fast feedback for five AI agents; contract changes cannot merge without both owners; images run on either VPS architecture.
- Negative: multi-arch builds roughly double image build time; "branch up to date" means more rebases (accepted, it protects the migration journal).
- Follow-ups (Phase 4): exact workflow files, `CODEOWNERS`, `module-owners.yml`, PR template, GitHub setup checklist; F-5 fills `<GITHUB_OWNER>`/`<REPO_NAME>`.

## Security notes
- No secrets in PR workflows. Image pushes use the workflow's `GITHUB_TOKEN` with `packages: write` only in `images.yml` on `main` and `v*` tags.
- Third-party actions are pinned by commit SHA.
- The contracts check reads reviews only; it never runs PR code with write permissions.

## Verification
- On the first day: open a test PR without `Closes #n` or `Refs #n` (amended 14 Dec 2026, #469) → `pr-body` fails; a contract change without the lead's approval cannot merge (ADR-030 r5.3).
- `images.yml` produces a manifest with `linux/amd64` and `linux/arm64` (`docker buildx imagetools inspect`).
- Week-1 spike: build and run the runner image on arm64, compiling a Hardhat 2 and a Hardhat 3 sample (ADR-015).

## Sources
- GitHub CODEOWNERS ("When reviews from code owners are required, an approval from any of the owners is sufficient"; availability by plan) — https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners (checked 2026-12-02).
- GitHub arm64 hosted runners GA for public repositories (changelog 2025-08-07) — https://github.blog/changelog/2025-08-07-arm64-hosted-runners-for-public-repositories-are-now-generally-available/ (title seen in search 2026-12-02, not fully read; runner label to confirm when writing the workflow).
- Multi-arch base images: `node` (amd64 + arm64 v8), `postgres:18-alpine`, `caddy:2-alpine` — Docker Hub tag pages (checked 2026-12-02).
- Hardhat 3.24 native arm64 solc (official ≥ 0.8.31, mirror for 0.5.0–0.8.30) — Hardhat 3.24.0 package source (checked 2026-12-02).
- Master prompt §1.3 (Git workflow, DECIDED 2 Dec 2026).
- Discovery: `P1-Platform-and-Data.md` IMP-X-007, IMP-X-050…053; `P1-Contracts.md` IMP-C-044.
