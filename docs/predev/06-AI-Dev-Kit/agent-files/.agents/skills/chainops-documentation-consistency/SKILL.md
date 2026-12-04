---
name: chainops-documentation-consistency
description: Check ChainOps code, requirements, ADRs and docs against each other - outdated docs, conflicting decisions, module responsibilities, interface contracts, API/DB/permission/state names, open questions. Use inside a phase review for requirements compliance, or when asked to check consistency or find conflicts. Never changes an approved decision.
---

# ChainOps documentation consistency

## Rules
- Approved decisions (accepted ADRs, owner decisions, business rules, reconciled requirements) are read-only. You may:
  - report a mismatch;
  - draft an amendment or requirement change request, marked PROPOSED, for the owner;
  - when the user asks, update one doc that is clearly outdated against a newer approved source. Report it as a changed file.
- Never edit an ADR's decision text or a requirement. Never settle a conflict by choosing a side.
- Label every claim:
  - DECIDED, with its source and date;
  - PROPOSED;
  - ASSUMPTION;
  - OPEN;
  - CONFLICT (sources disagree).
- Precedence (pre-development master prompt; ADR-029):
  1. owner decisions, newest first;
  2. reconciled requirements;
  3. Figma, for visible UI only;
  4. official tool docs;
  5. engineering judgement.

  A later ADR supersedes an earlier one only if it says so.

## What counts as a requirement
- **Approved, and checked as a requirement:** accepted ADRs, owner decisions with a date, business rules (BR-...), reconciled requirements (FR-..., AC-...), and the ticket's acceptance criteria.
- **Not requirements, and never reported as a breach:** PROPOSED items, recommendations, gate options that were never chosen, open questions (OQ-..., OPEN), suggestions in reviews, and anything marked "optional", "later" or "if time permits". Mention them as observations only when the code contradicts them in a way that matters.
- **Decision status unclear**: report it in "Unverified items" with the owner to ask. Don't use it to fail a phase.

## Phase review mode (called from `chainops-code-review`)
1. Use only the documents listed in the handoff's "Approved references" section, plus any document a changed file clearly depends on.
2. For each acceptance criterion and requirement ID listed, check the changed code. The result is Met, Not met or Not verified, with evidence.
3. Check what the changed files touch against the matching name files: API routes, database tables and owners, permission actions, and state names and transitions.
4. If the phase made a doc outdated (README, module docs, `.env.example`), report it as a Medium or Low finding. Don't edit the doc.
5. Write the results into the review report's "Requirements compliance" section. Don't write a separate file.

## Steps (standalone consistency check, lead use)
1. Fix the scope: one module, one topic (for example approvals) or one diff. Don't scan the whole doc pack unless asked.
2. Run the mechanical checks first:
   ```
   python3 -I docs/predev/08-Review/scripts/consistency.py docs/predev
   python3 -I docs/predev/08-Review/scripts/validate_tickets.py docs/predev/07-Development-Plan/tickets.json
   ```
   Report their failures; don't re-check by hand what they cover. (Don't run `coverage.py`: it rewrites `Coverage.md`.)
3. Sources: `docs/predev/` (ADRs in `01-Decisions/ADR/`, `03-Shared-Data/`, `04-Contracts/`, `05-Security/`, `07-Development-Plan/`) and `docs/requirements/`. Pull the relevant claims into a small table: topic, claim, source path, date, label.
4. Compare:
   - code names, states and transitions against `contracts.d.ts` and `Shared-Enums-and-States`;
   - database tables against `Shared-Tables` ownership (one owning module per table);
   - permission checks against `Permission-Catalogue`;
   - API routes against `02-Platform/API-Conventions.md`;
   - module responsibilities and contract consumers against `Contract-Catalogue`;
   - README, `.env.example` and module `AGENTS.md` files against current decisions (`CONTRIBUTING.md` describing a `dev` branch is outdated: ADR-030).
5. Classify each mismatch: outdated doc, conflicting decisions, code deviates from a decision, missing doc, or open question.

## Report
For each item give:
- the type and the topic;
- the sources, each with its path and a short quote of no more than 15 words;
- which source is newer or authoritative, and why;
- the recommended action;
- the owner who decides.

End with the open questions and the files you changed (if the user asked for edits). Decisions are the lead's.
