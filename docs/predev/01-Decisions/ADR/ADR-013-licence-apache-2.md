# ADR-013 — Licence: Apache-2.0

Status: Accepted (owner, 2026-12-03, Gate 1) [Gate1 OQ-07]. Closes DEC-SYS-001.

Terms used here:
- **Permissive licence**: lets anyone use, change and redistribute the code, including in closed products, with few conditions.
- **Copyleft licence** (for example AGPL-3.0): requires people who distribute (or, for AGPL, offer over a network) a modified version to publish their source under the same licence.
- **Patent grant**: a promise from contributors not to sue users over patents that cover their contributions.
- **NOTICE file**: a text file of attributions that Apache-2.0 asks redistributors to keep.

## Context
- DEC-SYS-001 (S-REQ): open-source licence not chosen; it names all five owners.
- Master prompt §3.1: present MIT, Apache-2.0 and AGPL-3.0 so the repository has its licence from the first commit.
- The team runs a public hosted instance; the project also serves as a portfolio for students.
- Slither (`slither-analyzer`) is AGPL-3.0; it runs as a separate program inside the runner container, not linked into ChainOps.

## Decision
1. ChainOps is licensed under **Apache License 2.0**.
2. The **first commit** contains `LICENSE` (the unmodified Apache-2.0 text from apache.org) and `NOTICE`.
3. `NOTICE` content: `ChainOps` / `Copyright 2026 The ChainOps authors (IntelliCoders, University of Moratuwa)` / a short "Third-party software" section listing tools shipped inside our images under other licences (rule 6).
4. Every `package.json` in the monorepo has `"license": "Apache-2.0"`. No per-file licence headers are required (the Apache appendix suggests them; we keep the repository-level files only, to avoid noise for AI agents).
5. Contributions: "inbound = outbound" under Apache-2.0 section 5 (contributions submitted for inclusion are under the same licence). No CLA. `CONTRIBUTING.md` says so in one line.
6. **Runner image licences** (ASSUMPTION — not legal advice): the published `chainops-runner` images contain Slither (AGPL-3.0) and Solidity compilers (GPL-3.0, to be verified). Publishing the image is distribution of that software. The runner Dockerfile records the exact versions and the images' labels link to each tool's source; `NOTICE` lists them. ChainOps code is not linked to them, so it stays Apache-2.0.
7. New dependencies must have a licence compatible with Apache-2.0 redistribution (MIT, BSD, ISC, Apache-2.0). Copyleft dependencies linked into `apps/*` or `packages/*` need a lead decision. A CI licence check is "later, if needed" — trigger: the first such dependency appears.

Accepts: IMP-X-058

## Options considered
- **MIT**: short and permissive, but no explicit patent grant.
- **AGPL-3.0**: stops someone from running a modified ChainOps as a closed hosted service, but discourages company and university reuse and requires every contributor to accept copyleft. The owner chose reuse over this protection.

## Consequences
- Positive: maximum reuse; patent protection for users and contributors; compatible with almost all our dependencies (pg-boss is MIT, viem is MIT).
- Negative: anyone may build a closed hosted fork. Modified files in redistributions must carry change notices (Apache-2.0 section 4(b)).
- Follow-ups: Phase 4 scaffold spec includes `LICENSE`, `NOTICE`, the `license` fields and the CONTRIBUTING line.

## Security notes
- None specific. Licence choice does not affect secrets or the sandbox.

## Verification
- The first commit's tree contains `LICENSE` (byte-identical to the apache.org text) and `NOTICE`; GitHub shows "Apache-2.0" on the repository page.

## Sources
- Apache License 2.0 text (section 4(d) NOTICE; section 5 Submission of Contributions; appendix "How to apply") — https://www.apache.org/licenses/LICENSE-2.0 (checked 2026-12-03).
- Licence summaries — https://choosealicense.com/licenses/ (checked 2026-12-02).
- slither-analyzer 0.11.6, AGPL-3.0 — https://pypi.org/project/slither-analyzer/ (checked 2026-12-02).
- viem 2.58.8 licence MIT — npm (checked 2026-12-03); pg-boss MIT — README (checked 2026-12-02).
- Discovery: `P1-Platform-and-Data.md` IMP-X-058.
