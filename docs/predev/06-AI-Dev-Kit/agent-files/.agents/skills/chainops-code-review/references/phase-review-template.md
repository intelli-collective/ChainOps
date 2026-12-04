# Claude phase review template

**File:** `docs/reviews/<issue>/review.md`. Claude writes it; the developer commits it with the phase PR. Claude never commits.

**History is append-only.** Round 1 uses sections 1-9. Each later round adds a `## Review round N` section at the end. Earlier rounds are never edited or deleted.

**Finding IDs:** `R<issue>-NN`, for example `R123-01`. An ID never changes and is never reused.

**Keep it short:** quote at most a few lines of code as evidence, and refer to everything else by `path:line`.

---

```markdown
# Claude Review - #<issue> <ticket title>

## 1. Phase and reviewed revision
- Handoff: docs/reviews/<issue>/handoff.md
- Module / developer / tool: M<n> / <name> / <tool>
- Review range: <base-sha>...<reviewed-sha> (branch <name>, PR <url | none>)
- Revision check: <handoff matches the code | mismatches, see finding R<issue>-NN>
- Reviewer: Claude (<model>), <YYYY-MM-DD>
- Skills applied: code-review [+ security-deployment-review] [+ documentation-consistency]

## 2. Overall decision
**<PASS | PASS WITH WARNINGS | FAIL>** - <one-sentence reason>
Blocking items: <finding IDs, or "none">

## 3. Critical findings
### R<issue>-NN <title>
- File: path:line
- Evidence: <short excerpt or observed behaviour>
- Impact: <what breaks, and for whom>
- Recommended fix: <concrete>
- Status: CONFIRMED | POSSIBLE - Open

## 4. High findings
<same format, or "None">

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
Not counted as requirements (proposals or open questions): <list, or "none">

## 7. Security observations
<Surfaces checked (A-K) and invariants checked; findings are referenced by ID. Or "No security surface touched", with the reason.>

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
- Coverage and the quality of the tests: <assessment>
- Missing tests: <list>

## 9. Unverified items
- <claims or rules that couldn't be verified (UNVERIFIED decisions, results not re-run), each with what would verify it>

---

## Review round 2 - <YYYY-MM-DD>
- Previous reviewed SHA: <sha>; new reviewed SHA: <sha>; delta reviewed: <old>..<new> (or a range-diff)
| ID | Previous status | Outcome (Fixed and verified / Partially fixed / Not fixed / Accepted by <owner, date>) | Evidence |
|---|---|---|---|
- New findings: <R<issue>-NN..., or "none">
- Decision: **<PASS | PASS WITH WARNINGS | FAIL>** - <reason>
```
