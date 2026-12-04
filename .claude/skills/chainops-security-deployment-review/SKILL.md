---
name: chainops-security-deployment-review
description: Read-only security review of security-sensitive ChainOps code - auth, permissions, approvals and governance, signer and deployer wallets, transaction submission and reconciliation, artifacts, run sandbox, webhooks, secrets, environment separation. Use within a phase review when those surfaces change, or when asked for a security check. Never signs or deploys.
---

# ChainOps security and deployment review (read-only)

Never run signing, broadcasting, deployment or key generation against any network, and never run commands that print secret values. Never edit code. Never decide a security or governance rule yourself: report any gap as a question for the owner.

## 1. Scope
- **In a phase review:** use the review range and the changed-file list from the handoff (`docs/reviews/<issue>/handoff.md`, sections 4, 9 and 10), already verified by `chainops-code-review` step 3. Check the surfaces the handoff names, plus any surface you find in the changed files that it missed.
- **Otherwise:** get the diff with `git diff origin/main...HEAD` or `gh pr diff <n>`.
- Follow code into other modules only where a changed file calls them or they call it (for example the signer, the permission guard or the approval gate). Don't scan unrelated modules.
- List the surfaces it touches:
  - A auth and sessions
  - B authorization and the permission guard
  - C approvals and governance
  - D signer, wallets and keys
  - E transaction submission, nonces and reconciliation
  - F artifacts, deployment history and the Registry
  - G run sandbox and checkout
  - H webhooks and the GitHub App
  - I environment separation
  - J secrets and logging
  - K retries, timeouts and duplicates
- Open `references/security-invariants.md` and read only the sections for those surfaces.
- If the repo has the original security docs, read the matching page; repo text wins over the reference file. Find them with `git ls-files | grep -iE 'Security-Decisions|Risk-List|ADR-0'`.

## 2. Method
For each touched surface:
1. Trace the path from its entry point (route, job, webhook) to its effect (database write, signer call, broadcast). Mark every trust boundary.
2. Check each invariant in the code itself, not in comments or PR text.
3. Try these attacks:
   - an unauthorized actor, the wrong org or project, an archived project;
   - a replay or duplicate request;
   - a race (two workers, two approvers, approval during a policy save);
   - a crash between steps, a timeout followed by a retry;
   - malicious repository content or ABI;
   - secrets leaking into logs, errors, the run container or the browser.
4. Check that tests cover the denial paths and the races.

To find secret-like strings in the diff, run:
```
git diff origin/main...HEAD | grep -nE 'PRIVATE_KEY|SECRET|TOKEN|PASSWORD|mnemonic|0x[a-fA-F0-9]{64}'
```
Report only the path and line, never the value.

## 3. Report
Every security finding has:
- a severity (Critical, High, Medium, Low);
- the affected files, with `path:line`;
- evidence: a short excerpt or the traced path;
- the invariant ID it breaks (for example D2);
- impact;
- recommended remediation;
- CONFIRMED or POSSIBLE.

In a phase review, put the findings in the review report's Critical/High/Medium-Low sections, using the same `R<issue>-NN` IDs, and summarise the surfaces and invariants checked in its "Security observations" section. Don't write a separate file.

The following are **Critical**:
- any path that lets a run deploy without a valid persisted approval;
- exposure of a deployer key, a root key or a GitHub App secret;
- run code that can reach keys, the Docker socket, platform services or cloud metadata;
- one org or project reading another's data.

End the report with a **Decisions needed** list: code that relies on a rule marked OPEN or CONFLICT, or where the code and the source doc named in the reference file disagree, each with the module owner to ask.
