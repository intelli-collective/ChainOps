# Shared component catalog

FIGMA-OBSERVED: all 179 referenced source definitions were resolved by exact ID and their source structure, text, reactions, property definitions and variant values retrieved. `Component-Inventory.csv` enumerates reuse locations; `../11-Audit-and-Reviews/Evidence/figma-component-sources.json` retains the definition snapshot. The selected page's own three component sets also appear in the full page snapshot.

Important reusable families include buttons (2:72), project sidebar (4309:20876), organization sidebar (4427:57519), topbar (4865:27638), project guided flow (5010:620), deployment progress (4999:434), notification popup (5066:589), deletion popup (5078:589), table search/filter/pagination and dataset-specific headers/rows. Source definitions elsewhere are component dependencies, never substitutes for the active design page.

Observed button properties: Label text; Style Primary/Hover/Secondary. Project-sidebar booleans control Build/Artifacts/Security/Monitoring/Alerts subitems. Guided flow uses Active step1–5. Deployment progress has Artifact,Environment,Parameters,ParametersInvalid,Review,ReviewBlocked,Pending,Confirmed,Failed,Unknown variants. These UI variants are not a new unified backend lifecycle.

Rules category variants include Infrastructure and Policy in addition to Event/Transaction; only Event/Transaction rule types are baseline-confirmed (§7.5 pp13–14). Report tabs and alert status variants use source definitions recorded in the snapshot.

PROPOSED accessibility contract: semantic links/buttons, keyboard focus order, accessible labels for icon-only controls, announced async errors/status, dialog focus trapping/return, table header associations, non-color status meaning and readable logs. No accessibility conformance has been verified in Figma or code. Component customization limits are UNRESOLVED; observed variants do not establish permitted runtime customization.
