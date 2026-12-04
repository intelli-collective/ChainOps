---
name: chainops-stop-and-ask
description: How to stop and ask when a ChainOps ticket needs a contract, shared-table, enum, ADR or cross-module decision. Use whenever AGENTS.md section 8 (stop-and-ask) applies.
---
# Stop and ask

Stop coding. Write one comment for the ticket (human posts it) with:
- **What** is blocked (file/ticket/AC).
- **Why** (quote the rule or doc line, with path).
- **Options** (2–3), and your recommended one marked `ASSUMPTION:`.
- **Who decides:** lead for ADR/Rule-0 conflicts; provider + consumers for contracts; module owner for module internals (lead if the owner is unreachable).
Then list what you can still do without the answer. Do not make the change "temporarily".
