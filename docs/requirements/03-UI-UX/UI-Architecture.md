# UI architecture

> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).


Organize the frontend (Next.js, current working choice, not finalized) by product capabilities and shared shell; a sidebar group is navigation, not a deployment service. The final PDF leaves frontend framework/libraries open (§12 p22); historical CONTRIBUTING names React/Vite/NestJS but does not override this baseline. (Updated Dec 2026 — RC-14, E-0250; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md))

Required conceptual contexts: public/account → organization → selected project. M5 owns identity, membership, organization/project context, shared notification/profile surfaces, dashboard, audit and release report. M1 supplies repository/pipeline wizard steps and owns environments despite M5-numbered frames. M4 owns findings/policy/run approvals. M2 owns deployment/Registry. M3 owns watchers/events/failures/rules/alerts. A shared shell reads only authorized summaries; backend checks remain authoritative (§3 pp3–4,§9.6 p18).

Observed layout modes and dimensions for every node appear in Hierarchy.csv; structure and text are not rendered appearance. Repeated component instances and detached local frames both remain mapped to their functional owner. Selected page definition sets are separate from99 product frames. Standalone top-level popup instances count separately; ten contribution text annotations are not screens.

No router paths, state library, query client, validation package or UI library are confirmed. PROPOSED boundary: shared account/org/project context, feature-owned data adapters, reusable action/feedback components and adapters for asynchronous evidence. Accepting stale approvals or optimistic deployment success would violate the source contract; recheck privileged actions on the backend.
