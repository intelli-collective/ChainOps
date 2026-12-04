# Navigation specification

The source of truth for observed edges is Route-and-Destination-Matrix.csv. It records every action, exact source and destination IDs, navigation mode, effective visibility and destination resolution. No frontend URL routes have been specified or verified.

Observed project sidebar groups include Dashboard, Build(CI) Pipeline, Build Artifacts, Security Scans, Approvals, Release(CD) Pipelines, Contract Registry, Monitoring, Alerts, Environments, Environment Variables, Team Info, Audit and Settings. Expandable subitems are component booleans, documented in Component-Catalog. Business ownership differs from these groups: audit/report belong M5 and environment configuration belongs M1.

Shared shell opens project, organization, notification and profile overlays through the actual NODE/OVERLAY reactions in the matrix. All Projects and BackToParent generally return to a context screen; do not assume all instances are consistent. Public pages and account flow have separate entries. Popups with missing source reactions retain undefined behaviors; the matrix must not be interpreted as a complete router implementation.

Known corrections include four archived-page frame destinations, wrong run-row identity targets and Back to Approvals leading to a review instead of the list. See Figma-Gap-Analysis for element-level findings. Fixing them is proposed work; no links were changed.
